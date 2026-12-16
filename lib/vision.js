import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

const MEDIAPIPE_VERSION = process.env.NEXT_PUBLIC_MEDIAPIPE_VERSION || "0.10.14";
const WASM_SOURCES = ["/mediapipe/wasm", `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`];
const MODEL_SOURCES = [
  "/models/face_landmarker.task",
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
];

let faceLandmarker = null;
let initPromise = null;

async function createLandmarker() {
  let vision = null;
  for (const wasm of WASM_SOURCES) {
    try {
      vision = await FilesetResolver.forVisionTasks(wasm);
      break;
    } catch (e) {
      console.warn("Vision WASM source failed:", wasm);
    }
  }
  if (!vision) throw new Error("MediaPipe WASM could not be loaded.");

  let lastError = null;
  for (const model of MODEL_SOURCES) {
    for (const delegate of ["GPU", "CPU"]) {
      try {
        return await FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: model, delegate },
          outputFaceBlendshapes: true,
          runningMode: "IMAGE",
          numFaces: 1,
          minFaceDetectionConfidence: 0.35,
          minFacePresenceConfidence: 0.35,
          minTrackingConfidence: 0.35,
        });
      } catch (e) {
        lastError = e;
      }
    }
  }
  throw lastError || new Error("Face landmarker could not be initialized.");
}

export async function initializeMediapipe() {
  quietMediapipeConsole();
  if (faceLandmarker) return faceLandmarker;
  if (!initPromise) {
    initPromise = createLandmarker()
      .then((lm) => {
        faceLandmarker = lm;
        return lm;
      })
      .finally(() => {
        initPromise = null;
      });
  }
  return initPromise;
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const avg = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const angleDeg = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

// MediaPipe logs an informational XNNPACK line through console.error.
// Filter only that message; everything else still reaches the console.
function quietMediapipeConsole() {
  if (typeof window === "undefined" || window.__l1ftQuietConsole) return;
  window.__l1ftQuietConsole = true;
  const original = console.error;
  console.error = (...args) => {
    const text = args.map((a) => String(a)).join(" ");
    if (/INFO: Created TensorFlow Lite|XNNPACK/i.test(text)) return;
    original.apply(console, args);
  };
}

function normalizeImage(imageElement, maxDim = 1280) {
  const w = imageElement.naturalWidth || imageElement.width || 400;
  const h = imageElement.naturalHeight || imageElement.height || 400;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(imageElement, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function scoreFromDeviation(value, ideal, tolerance) {
  return clamp(1 - Math.abs(value - ideal) / tolerance, 0, 1) * 10;
}

// ---- Pixel helpers: real measurements from the normalized canvas ----
const skinDistance = (a, b) => Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);

function patchStats(ctx, cx, cy, size) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const x = clamp(Math.round(cx - size / 2), 0, Math.max(0, W - 1));
  const y = clamp(Math.round(cy - size / 2), 0, Math.max(0, H - 1));
  const w = Math.max(1, Math.min(size, W - x));
  const h = Math.max(1, Math.min(size, H - y));
  let data;
  try {
    data = ctx.getImageData(x, y, w, h).data;
  } catch {
    return { r: 0, g: 0, b: 0, lum: 0, sd: 0, texture: 0, red: 0, microRatio: 0, n: 0 };
  }
  let r = 0, g = 0, b = 0, n = 0;
  const lums = [];
  for (let i = 0; i < data.length; i += 4) {
    r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
    lums.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
  }
  r /= n; g /= n; b /= n;
  const mean = lums.reduce((a, v) => a + v, 0) / lums.length;
  const sd = Math.sqrt(lums.reduce((a, v) => a + (v - mean) ** 2, 0) / lums.length);
  const micro = lums.filter((v) => v > mean + 1.8 * sd).length;
  return { r, g, b, lum: mean, sd, texture: sd / (mean || 1), red: r - (g + b) / 2, microRatio: micro / lums.length, n };
}

function analyzeHairlinePixels(ctx, topPoint, browY, faceHeightPx, faceWidthPx, baseline, upperThirdPct) {
  const bandW = Math.max(6, Math.round(faceWidthPx * 0.18));
  const rows = 60;
  const maxAbove = faceHeightPx * 0.32;
  let skin = 0, hair = 0, other = 0;
  for (let i = 1; i <= rows; i++) {
    const y = topPoint.y - (i / rows) * maxAbove;
    if (y < 0) break;
    const st = patchStats(ctx, topPoint.x, y, bandW);
    const d = skinDistance(st, baseline);
    if (d < 55 && st.lum > 55) skin++;
    else if (d > 70) hair++;
    else other++;
  }
  const total = skin + hair + other || 1;
  const skinAbove = skin / total;
  const hairAbove = hair / total;

  // Bangs/fringe cover the forehead between the brow and landmark #10.
  const foreheadMid = patchStats(ctx, topPoint.x, (topPoint.y + browY) / 2, bandW);
  const foreheadDist = skinDistance(foreheadMid, baseline);
  const foreheadIsHair = foreheadDist > 70 || foreheadMid.lum < baseline.lum * 0.6;
  const covered = foreheadIsHair && upperThirdPct < 30;
  const receding = !covered && (skinAbove > 0.32 || upperThirdPct > 36);
  return {
    skinAbove: round(skinAbove * 100, 1),
    hairAbove: round(hairAbove * 100, 1),
    upperThirdPct: round(upperThirdPct, 1),
    covered,
    receding,
    label: covered ? "Covered by hair" : receding ? "High / receding" : "Balanced",
  };
}

function analyzeSkinPixels(ctx, lm, faceHeightPx, cheekWidthPx) {
  const patchSize = Math.max(8, Math.round(cheekWidthPx * 0.09));
  const regions = [
    { key: "forehead", name: "Forehead", point: lm[151], kind: "tzone" },
    { key: "leftCheek", name: "Left cheek", point: lm[50], kind: "cheek" },
    { key: "rightCheek", name: "Right cheek", point: lm[280], kind: "cheek" },
    { key: "nose", name: "Nose / T-zone", point: lm[4], kind: "tzone" },
    { key: "chin", name: "Chin", point: lm[175], kind: "tzone" },
    { key: "leftUnderEye", name: "Left under-eye", point: { x: lm[144].x, y: lm[144].y + faceHeightPx * 0.02 }, kind: "underEye" },
    { key: "rightUnderEye", name: "Right under-eye", point: { x: lm[373].x, y: lm[373].y + faceHeightPx * 0.02 }, kind: "underEye" },
  ].map((reg) => ({ ...reg, stats: patchStats(ctx, reg.point.x, reg.point.y, patchSize) }));

  const cheeks = regions.filter((r) => r.kind === "cheek");
  const baseline = {
    red: cheeks.reduce((a, r) => a + r.stats.red, 0) / cheeks.length,
    lum: cheeks.reduce((a, r) => a + r.stats.lum, 0) / cheeks.length,
  };

  const findings = [];
  let acne = 0;
  let congestion = 0;
  let underEye = 0;

  for (const reg of regions) {
    if (reg.kind === "cheek") continue;
    if (reg.kind === "underEye") {
      const delta = (baseline.lum - reg.stats.lum) / (baseline.lum || 1);
      if (delta > 0.1) {
        underEye++;
        findings.push({
          key: `shadow-${reg.key}`,
          label: `Under-eye shadow (${reg.name.replace(" under-eye", "")})`,
          severity: delta > 0.18 ? "moderate" : "mild",
          detail: `${Math.round(delta * 100)}% darker than your cheek baseline.`,
        });
      }
      continue;
    }
    const rednessExcess = reg.stats.red - baseline.red;
    if (rednessExcess > 14) {
      acne++;
      findings.push({
        key: `acne-${reg.key}`,
        label: `Localized ${reg.name.toLowerCase()} redness / blemishes`,
        severity: rednessExcess > 26 ? "moderate" : "mild",
        detail: `Red-channel excess +${Math.round(rednessExcess)} over your baseline skin tone.`,
      });
    }
    if (reg.kind === "tzone" && reg.stats.microRatio > 0.02 && reg.stats.texture > 0.13) {
      congestion++;
      findings.push({
        key: `pores-${reg.key}`,
        label: `Mild ${reg.name.toLowerCase()} congestion / whiteheads`,
        severity: "mild",
        detail: `High-frequency texture ${reg.stats.texture.toFixed(2)} with ${Math.round(reg.stats.microRatio * 100)}% luminance micro-peaks.`,
      });
    }
  }

  const avgTexture = regions.reduce((a, r) => a + r.stats.texture, 0) / regions.length;
  const clarity = round(clamp(10 - acne * 1.3 - congestion * 1.1 - underEye * 0.8 - Math.max(0, avgTexture - 0.12) * 25, 3, 10), 1);

  if (!findings.length) {
    findings.push({
      key: "clear",
      label: "Clear skin texture",
      severity: "none",
      detail: "No localized redness, congestion or under-eye shadow above threshold.",
    });
  }

  return {
    clarity,
    findings,
    baseline: { redness: round(baseline.red, 1), luminance: round(baseline.lum, 1) },
    regions: regions.map((r) => ({
      key: r.key,
      name: r.name,
      redness: round(r.stats.red, 1),
      luminance: round(r.stats.lum, 1),
      texture: round(r.stats.texture, 3),
      microPeaks: round(r.stats.microRatio * 100, 1),
    })),
    caveat: "Surface readings depend on lighting and camera quality; this is not a dermatological assessment.",
  };
}

export async function analyzeFaceLocally(imageElement, habitContext = null) {
  const landmarker = await initializeMediapipe();
  const canvas = normalizeImage(imageElement);

  const detect = (target) => {
    try {
      return landmarker.detect(target);
    } catch {
      return null;
    }
  };

  let results = detect(canvas);
  if (!results) {
    await new Promise((r) => setTimeout(r, 150));
    results = detect(canvas);
  }

  if (!results?.faceLandmarks?.length) {
    const err = new Error("No face landmarks found.");
    err.code = "NO_FACE";
    throw err;
  }

  let workCanvas = canvas;
  let raw = results.faceLandmarks[0];
  let displayRaw = raw;
  let precisionNote = null;

  // ---- Two-stage auto face crop for small faces (wide/outdoor shots) ----
  const xs = raw.map((p) => p.x);
  const ys = raw.map((p) => p.y);
  const bboxW = Math.max(...xs) - Math.min(...xs);
  if (bboxW < 0.18) {
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const bw = maxX - minX;
    const bh = maxY - minY;
    const margin = 0.6;
    const sx = clamp(minX - bw * margin, 0, 1) * canvas.width;
    const sy = clamp(minY - bh * margin, 0, 1) * canvas.height;
    const sw = Math.min(canvas.width - sx, bw * (1 + margin * 2) * canvas.width);
    const sh = Math.min(canvas.height - sy, bh * (1 + margin * 2) * canvas.height);
    const scale = Math.min(4, Math.max(2, 640 / Math.max(sw, sh)));
    const crop = document.createElement("canvas");
    crop.width = Math.max(1, Math.round(sw * scale));
    crop.height = Math.max(1, Math.round(sh * scale));
    crop.getContext("2d").drawImage(canvas, sx, sy, sw, sh, 0, 0, crop.width, crop.height);
    const refined = detect(crop);
    if (refined?.faceLandmarks?.length) {
      raw = refined.faceLandmarks[0];
      workCanvas = crop;
      displayRaw = raw.map((p) => ({ x: (sx + p.x * sw) / canvas.width, y: (sy + p.y * sh) / canvas.height, z: p.z }));
      precisionNote = `High-precision pass: face was ${Math.round(bboxW * 100)}% of frame width, cropped and upscaled ${scale.toFixed(1)}x.`;
    } else {
      precisionNote = `Face is small in frame (${Math.round(bboxW * 100)}% of width). A closer photo improves precision.`;
    }
  }

  // MediaPipe normalizes x by width and y by height. Convert to an isotropic
  // pixel space first, otherwise every distance is distorted on non-square photos.
  const W = workCanvas.width || 1;
  const H = workCanvas.height || 1;
  const rawPx = raw.map((p) => ({ x: p.x * W, y: p.y * H, z: (p.z || 0) * W }));

  // ---- Roll normalization: level the inter-pupillary line ----
  // A 3-5 degree head tilt must not read as facial asymmetry.
  const eyeCenter = (outer, inner, iris) =>
    rawPx[iris] ? { x: rawPx[iris].x, y: rawPx[iris].y } : { x: (rawPx[outer].x + rawPx[inner].x) / 2, y: (rawPx[outer].y + rawPx[inner].y) / 2 };
  const leftPupil = eyeCenter(33, 133, 468);
  const rightPupil = eyeCenter(263, 362, 473);
  const rollRad = Math.atan2(rightPupil.y - leftPupil.y, rightPupil.x - leftPupil.x);
  const headRollDeg = Math.abs((rollRad * 180) / Math.PI);
  const pivot = rawPx[168];
  const cosR = Math.cos(-rollRad);
  const sinR = Math.sin(-rollRad);
  const lm = rawPx.map((p) => {
    const dx = p.x - pivot.x;
    const dy = p.y - pivot.y;
    return { x: pivot.x + dx * cosR - dy * sinR, y: pivot.y + dx * sinR + dy * cosR, z: p.z };
  });
  const ipd = dist(lm[468] || avg(lm[33], lm[133]), lm[473] || avg(lm[263], lm[362]));

  // ---- Core geometry ----
  const faceHeight = dist(lm[10], lm[152]);
  const cheekWidth = dist(lm[234], lm[454]);
  const gonialWidth = dist(lm[172], lm[397]);
  const jawRatio = gonialWidth / cheekWidth;
  const widthHeight = cheekWidth / faceHeight;

  const browY = avg(lm[105], lm[334]).y;
  const noseBaseY = lm[2].y;
  const chinY = lm[152].y;
  const upper = browY - lm[10].y;
  const middle = noseBaseY - browY;
  const lower = chinY - noseBaseY;
  const thirdsTotal = upper + middle + lower;
  const thirds = {
    upper: upper / thirdsTotal,
    middle: middle / thirdsTotal,
    lower: lower / thirdsTotal,
  };
  const thirdsDeviation =
    Math.abs(thirds.upper - 1 / 3) + Math.abs(thirds.middle - 1 / 3) + Math.abs(thirds.lower - 1 / 3);
  const thirdsScore = clamp(1 - thirdsDeviation / 0.24, 0, 1) * 10;

  // ---- Symmetry ----
  const midlineX = (lm[1].x + lm[168].x) / 2;
  const pairs = [[33, 263], [133, 362], [61, 291], [105, 334], [172, 397], [234, 454], [58, 288], [70, 300]];
  let symmetryDev = 0;
  for (const [a, b] of pairs) {
    const m = avg(lm[a], lm[b]);
    // Bilateral distances normalized by inter-pupillary distance.
    symmetryDev += (Math.abs(m.x - midlineX) * 2 + Math.abs(lm[a].y - lm[b].y)) / ipd;
  }
  symmetryDev /= pairs.length;
  // Calibrated to the typical human range (82-97%).
  const symmetryPct = clamp(97 - symmetryDev * 250, 55, 97);
  const symmetryScore = clamp(((symmetryPct - 55) / 42) * 10, 0, 10);

  // ---- Canthal tilt ----
  const leftTilt = Math.atan2(lm[133].y - lm[33].y, Math.abs(lm[33].x - lm[133].x)) * (180 / Math.PI);
  const rightTilt = Math.atan2(lm[362].y - lm[263].y, Math.abs(lm[362].x - lm[263].x)) * (180 / Math.PI);
  const canthalTilt = round((leftTilt + rightTilt) / 2, 1);
  const canthalScore = scoreFromDeviation(canthalTilt, 4, 12);

  // ---- Midface & eye spacing ----
  const intercanthal = dist(lm[133], lm[362]);
  const midfaceLength = Math.abs(avg(lm[133], lm[362]).y - noseBaseY);
  const midfaceRatio = round(ipd / Math.max(midfaceLength, 1e-6), 2);
  const midfaceScore = scoreFromDeviation(midfaceRatio, 1, 0.35);
  const eyeWidth = (dist(lm[33], lm[133]) + dist(lm[263], lm[362])) / 2;
  const eyeSpacing = round(intercanthal / Math.max(eyeWidth, 1e-6), 2);
  const eyeSpacingScore = scoreFromDeviation(eyeSpacing, 1, 0.35);

  // ---- Gonial angle ----
  const angleAt = (vertex, a, b) => {
    const v1 = { x: lm[a].x - lm[vertex].x, y: lm[a].y - lm[vertex].y };
    const v2 = { x: lm[b].x - lm[vertex].x, y: lm[b].y - lm[vertex].y };
    const cos = (v1.x * v2.x + v1.y * v2.y) / (Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y) || 1);
    return (Math.acos(clamp(cos, -1, 1)) * 180) / Math.PI;
  };
  const gonialAngle = round((angleAt(172, 152, 234) + angleAt(397, 152, 454)) / 2, 1);
  const gonialScore = scoreFromDeviation(gonialAngle, 125, 22);

  // ---- Head alignment (from landmarks; not a clinical neck measurement) ----
  const headRoll = round(headRollDeg, 1);
  const headYaw = round(Math.abs((lm[1].x - midlineX) / (cheekWidth / 2)) * 45, 1);
  if (headRollDeg > 8) {
    precisionNote = [precisionNote, `Head tilt ${headRoll}° - normalized, but a level photo is more precise.`].filter(Boolean).join(" ");
  }
  if (Math.max(workCanvas.width, workCanvas.height) < 500) {
    precisionNote = [precisionNote, "Low-resolution image - use a larger photo for finer skin readings."].filter(Boolean).join(" ");
  }
  const alignmentScore = clamp(1 - (headRoll / 12) * 0.6 - (headYaw / 20) * 0.4, 0, 1) * 10;

  const jawScore = clamp(scoreFromDeviation(jawRatio, 0.8, 0.22), 0, 10);

  // ---- Pixel audit: hairline and skin surface ----
  const pixelCtx = workCanvas.getContext("2d", { willReadFrequently: true });
  const cheekBaselineStats = (() => {
    const size = Math.max(8, Math.round(cheekWidth * 0.09));
    const a = patchStats(pixelCtx, rawPx[50].x, rawPx[50].y, size);
    const b = patchStats(pixelCtx, rawPx[280].x, rawPx[280].y, size);
    return { r: (a.r + b.r) / 2, g: (a.g + b.g) / 2, b: (a.b + b.b) / 2, lum: (a.lum + b.lum) / 2 };
  })();
  const hairline = analyzeHairlinePixels(pixelCtx, rawPx[10], rawPx[105].y, faceHeight, cheekWidth, cheekBaselineStats, thirds.upper * 100);
  const skinAudit = analyzeSkinPixels(pixelCtx, rawPx, faceHeight, cheekWidth);
  const hairlineScore = hairline.covered
    ? 7
    : round(clamp(10 - Math.max(0, hairline.upperThirdPct - 33) * 0.35 - (hairline.receding ? 1.5 : 0), 0, 10), 1);
  const hairlineGrowth = hairline.receding
    ? "Receding / High Hairline - scalp care, sun protection, gentle cleansing; see a professional for hair loss"
    : "Keep the scalp clean, protected and untensioned";
  const skinStatus = skinAudit.findings[0]?.severity === "none"
    ? "Clear"
    : skinAudit.findings.some((f) => f.key.startsWith("pores"))
      ? "Congested"
      : skinAudit.findings.some((f) => f.key.startsWith("acne"))
        ? "Redness"
        : "Shadowed";

  const report = [
    {
      key: "symmetry",
      label: "Bilateral symmetry",
      display: `${round(symmetryPct, 1)}%`,
      value: round(symmetryPct, 1),
      score: round(symmetryScore, 1),
      bar: clamp(symmetryPct, 0, 100),
      status: symmetryScore >= 8 ? "Balanced" : symmetryScore >= 6 ? "Minor offset" : "Visible offset",
      strength: "Even left/right landmark alignment",
      growth: "Muscle tone and sleeping side can shift symmetry",
    },
    {
      key: "thirds",
      label: "Facial thirds",
      note: "Upper third = visible forehead (hairline est.) from landmark #10; hair can lower this reading.",
      display: `${Math.round(thirds.upper * 100)} / ${Math.round(thirds.middle * 100)} / ${Math.round(thirds.lower * 100)}`,
      value: thirds,
      score: round(thirdsScore, 1),
      bar: clamp(thirdsScore * 10, 0, 100),
      status: thirdsScore >= 8 ? "Even" : thirdsScore >= 6 ? "Slightly uneven" : "Uneven balance",
      strength: "Vertical proportions are close to an even split",
      growth: "Hairline volume and jaw posture change the thirds balance",
    },
    {
      key: "canthal",
      label: "Canthal tilt",
      display: `${canthalTilt > 0 ? "+" : ""}${canthalTilt}°`,
      value: canthalTilt,
      score: round(canthalScore, 1),
      bar: clamp(canthalScore * 10, 0, 100),
      status: canthalScore >= 8 ? "Upturned" : canthalScore >= 6 ? "Neutral" : "Downward",
      strength: "Eye corners sit in a healthy relative position",
      growth: "Screen strain and sleep affect the eye area quickly",
    },
    {
      key: "jaw",
      label: "Jaw / cheekbone",
      display: round(jawRatio, 2).toFixed(2),
      value: round(jawRatio, 2),
      score: round(jawScore, 1),
      bar: clamp(jawScore * 10, 0, 100),
      status: jawScore >= 8 ? "Defined" : jawScore >= 6 ? "Moderate" : "Narrow",
      strength: "Jaw width is proportionate to the cheekbones",
      growth: "Body fat, sodium and masseter training move this quickly",
    },
    {
      key: "midface",
      label: "Midface ratio",
      display: round(midfaceRatio, 2).toFixed(2),
      value: midfaceRatio,
      score: round(midfaceScore, 1),
      bar: clamp(midfaceScore * 10, 0, 100),
      status: midfaceScore >= 8 ? "Harmonious" : midfaceScore >= 6 ? "Long" : "Short",
      strength: "Midface length is close to interpupillary width",
      growth: "Camera height and head pitch strongly affect this reading",
    },
    {
      key: "eyes",
      label: "Eye spacing",
      display: round(eyeSpacing, 2).toFixed(2),
      value: eyeSpacing,
      score: round(eyeSpacingScore, 1),
      bar: clamp(eyeSpacingScore * 10, 0, 100),
      status: eyeSpacingScore >= 8 ? "Proportionate" : "Off average",
      strength: "Intercanthal spacing sits near one eye width",
      growth: "Camera distance can exaggerate this; use a level, arm-length shot",
    },
    {
      key: "gonial",
      label: "Gonial angle",
      display: `${gonialAngle}°`,
      value: gonialAngle,
      score: round(gonialScore, 1),
      bar: clamp(gonialScore * 10, 0, 100),
      status: gonialScore >= 8 ? "Balanced" : gonialScore >= 6 ? "Average" : "Steep",
      strength: "Jaw angle reads within a typical range",
      growth: "Mewing and chewing habits are slow; posture is faster",
    },
    {
      key: "head",
      label: "Head alignment",
      display: `${headRoll}°`,
      value: headRoll,
      score: round(alignmentScore, 1),
      bar: clamp(alignmentScore * 10, 0, 100),
      status: alignmentScore >= 8 ? "Level" : alignmentScore >= 6 ? "Slight tilt" : "Tilted",
      strength: "Eye line is close to horizontal",
      growth: "Neck posture and camera angle change this immediately",
    },
    {
      key: "hairline",
      label: "Hairline proportion",
      display: hairline.label,
      value: hairline.upperThirdPct,
      score: hairlineScore,
      bar: clamp(hairlineScore * 10, 0, 100),
      status: hairline.covered ? "Covered" : hairline.receding ? "Receding" : "Balanced",
      note: hairline.covered
        ? "Forehead covered by hair — upper third is estimated from visible brow landmarks."
        : "Visible forehead (hairline est.) from landmark #10; scalp pixels sampled above it.",
      strength: "Hairline sits in a balanced proportion",
      growth: hairlineGrowth,
      excluded: hairline.covered,
    },
    {
      key: "skin",
      label: "Skin clarity",
      display: `${skinAudit.clarity}/10`,
      value: skinAudit.clarity,
      score: skinAudit.clarity,
      bar: clamp(skinAudit.clarity * 10, 0, 100),
      status: skinStatus,
      note: skinAudit.caveat,
      strength: "Surface texture measured from your photo",
      growth: "Photo-dependent: even lighting gives the most comparable readings",
    },
  ];

  const weights = { symmetry: 0.2, jaw: 0.12, gonial: 0.1, canthal: 0.1, midface: 0.1, eyes: 0.08, thirds: 0.08, hairline: 0.07, skin: 0.08, head: 0.07 };
  if (hairline.covered) weights.thirds = 0;
  const weightSum = report.reduce((sum, m) => sum + (weights[m.key] || 0), 0) || 1;
  const weighted = report.reduce((sum, m) => sum + m.score * (weights[m.key] || 0), 0) / weightSum;
  // Calibrated to a fair human distribution: healthy proportions land in 6.0-9.4.
  const overallScore = round(clamp(6 + (weighted - 5) * 0.85, 3.5, 9.4), 1);
  const sorted = [...report].sort((a, b) => b.score - a.score);
  const top = sorted.slice(0, 3);
  const low = [...sorted].reverse().slice(0, 2);

  const archetype =
    overallScore >= 8.4 ? "Structural Standout"
      : overallScore >= 7.6 ? "Balanced Architecture"
        : overallScore >= 6.8 ? "Strong Foundation"
          : overallScore >= 6 ? "Clear Structure"
            : "Foundation Phase";

  const metricsStatus = (key) => report.find((m) => m.key === key)?.status || "Measured";

  const routineMap = {
    symmetry: "Chew evenly on both sides; sleep on your back",
    thirds: "Keep the hairline clean and the jaw relaxed",
    canthal: "20-20-20 screen breaks; protect sleep",
    jaw: "Mastic gum 15 min; reduce sodium tonight",
    midface: "Shoot at eye level, arm's length; nasal breathing",
    eyes: "Use a level camera; relax the brow",
    gonial: "Chin tucks x10; neck mobility drill",
    head: "Chin tucks x10; doorway chest stretch",
    hairline: "Gentle scalp care, sun protection, no tight styles",
    skin: "Cleanse morning and night; sunscreen; change pillowcases",
  };
  const suggestedRoutine = low.map((m, i) => ({
    day: i + 1,
    task: routineMap[m.key] || "Keep a consistent daily check-in",
    focus: m.label,
  }));

  const growthAreas = low.map((m) => `${m.label}: ${m.display}`);
  if (hairline.receding && !growthAreas.some((g) => /hairline/i.test(g))) {
    growthAreas.push(`Receding / High Hairline: ${hairline.upperThirdPct}% upper third`);
  }

  return {
    analysis_version: 3,
    overall_score: overallScore,
    aesthetic_profile: {
      archetype,
      strengths: top.map((m) => `${m.label}: ${m.display}`),
      growth_areas: growthAreas.slice(0, 3),
    },
    metrics: {
      symmetry_balance: metricsStatus("symmetry"),
      feature_definition: metricsStatus("jaw"),
      overall_harmony: metricsStatus("thirds"),
    },
    report,
    hairline,
    skin: skinAudit,
    precision_note: precisionNote,
    measurements: {
      symmetry_pct: round(symmetryPct, 1),
      thirds: {
        upper: round(thirds.upper * 100, 1),
        middle: round(thirds.middle * 100, 1),
        lower: round(thirds.lower * 100, 1),
      },
      canthal_tilt_deg: canthalTilt,
      jaw_cheek_ratio: round(jawRatio, 3),
      cheek_width: round(cheekWidth, 4),
      gonial_width: round(gonialWidth, 4),
      face_height: round(faceHeight, 4),
      width_height_ratio: round(widthHeight, 3),
      midface_ratio: midfaceRatio,
      eye_spacing_ratio: eyeSpacing,
      gonial_angle_deg: gonialAngle,
      head_roll_deg: headRoll,
      roll_corrected: true,
      head_yaw_deg: headYaw,
      ipd_px: round(ipd, 2),
      hairline: {
        upper_third_pct: hairline.upperThirdPct,
        skin_above_pct: hairline.skinAbove,
        hair_above_pct: hairline.hairAbove,
        classification: hairline.label,
        covered: hairline.covered,
        receding: hairline.receding,
      },
      skin_clarity: skinAudit.clarity,
    },
    jawline: { score: round(jawScore, 1) },
    symmetry: { score: round(symmetryScore, 1) },
    eyes: { score: round((canthalScore + eyeSpacingScore) / 2, 1) },
    suggested_routine: suggestedRoutine,
    top_hacks: [...low, ...top].slice(0, 5).map((m) => `${m.label}: ${m.growth}`),
    coach_notes:
      `Overall geometry ${overallScore.toFixed(1)}/10 across ${report.length} measurements. ` +
      `Strongest reading: ${top[0].label} at ${top[0].display}. Priority: ${low[0].label} at ${low[0].display}. ` +
      `Hairline: ${hairline.label}; skin clarity ${skinAudit.clarity}/10. ` +
      `Head alignment reads ${headRoll}° roll with ${headYaw}° turn - keep the camera level for comparable scans.`,
    rawLandmarks: displayRaw,
    aesthetic_match: archetype,
    overall_aura: archetype,
  };
}
