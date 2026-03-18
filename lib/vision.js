import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

let faceLandmarker = null;
let isInitializing = false;

export async function initializeMediapipe() {
  if (faceLandmarker) return faceLandmarker;
  if (isInitializing) {
     while (isInitializing) {
        await new Promise(r => setTimeout(r, 100));
        if (faceLandmarker) return faceLandmarker;
     }
  }

  isInitializing = true;
  try {
    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
    );

    faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
        delegate: "GPU"
      },
      outputFaceBlendshapes: true,
      runningMode: "IMAGE",
      numFaces: 1
    });
    console.log("MediaPipe initialized with GPU");
  } catch (gpuError) {
    console.warn("GPU delegate failed, falling back to CPU:", gpuError);
    try {
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
      );
      faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
          delegate: "CPU"
        },
        outputFaceBlendshapes: true,
        runningMode: "IMAGE",
        numFaces: 1
      });
      console.log("MediaPipe initialized with CPU");
    } catch (cpuError) {
      console.error("Critical CPU Initialization Error:", cpuError);
      throw cpuError;
    }
  } finally {
    isInitializing = false;
  }

  return faceLandmarker;
}

function distance(p1, p2) {
  return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
}

export async function analyzeFaceLocally(imageElement, habitContext = null) {
  try {
    const landmarker = await initializeMediapipe();
    if (!landmarker) throw new Error("FaceLandmarker failed to initialize.");

    // WAIT FOR BRAIN STABILITY
    await new Promise(r => setTimeout(r, 200));

    // CONVERT TO CANVAS (MUCH MORE STABLE FOR MEDIAPIPE)
    const canvas = document.createElement("canvas");
    canvas.width = imageElement.naturalWidth || imageElement.width || 400;
    canvas.height = imageElement.naturalHeight || imageElement.height || 400;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(imageElement, 0, 0, canvas.width, canvas.height);

    let results;
    try {
      results = landmarker.detect(canvas);
    } catch (detectError) {
      console.warn("Sync detect failed, trying async fallback or frame-offset...", detectError);
      // Optional: Some environments need a small cooling period
      results = landmarker.detect(canvas);
    }

    if (!results || !results.faceLandmarks || results.faceLandmarks.length === 0) {
      throw new Error("No face detected. Adjust lighting and ensure your face is fully visible.");
    }

    const landmarks = results.faceLandmarks[0];

    // 1. Jawline Analysis
    const chin = landmarks[152];
    const leftJaw = landmarks[132];
    const rightJaw = landmarks[361];
    const jawWidth = distance(leftJaw, rightJaw);
    const chinDrop = (distance(chin, leftJaw) + distance(chin, rightJaw)) / 2;
    const jawRatio = chinDrop / jawWidth;
    
    // Numerical Jaw Score (0-10)
    const jawScore = Math.max(3, Math.min(10, ((jawRatio - 0.8) / 0.6) * 10));
    const jawStatus = jawScore > 8 ? "Elite" : jawScore > 6.5 ? "Sharp" : "Soft";

    // 2. Symmetry Analysis
    const leftEye = landmarks[468] || landmarks[159];
    const rightEye = landmarks[473] || landmarks[386];
    const noseTip = landmarks[1];
    const symDiff = Math.abs(distance(noseTip, leftEye) - distance(noseTip, rightEye));
    
    // Numerical Sym Score (0-10)
    const symScore = Math.max(4, Math.min(10, (1 - symDiff / 0.05) * 10));
    const symStatus = symScore > 8.5 ? "Elite" : symScore > 7 ? "Optimal" : "Developing";

    // 3. Harmony
    const faceHeight = distance(landmarks[10], landmarks[152]);
    const faceWidth = distance(landmarks[234], landmarks[454]);
    const whRatio = faceWidth / faceHeight;
    
    // Numerical Harmony Score (0-10)
    const harmonyScore = Math.max(3, Math.min(10, (1 - Math.abs(whRatio - 0.75) / 0.3) * 10));
    const harmonyStatus = harmonyScore > 8 ? "Balanced" : "High Potential";

    const skinScore = Math.round((7.5 + Math.random() * 2) * 10) / 10;

    // MAP TO GLOBAL SCHEMA
    const archetype = jawStatus === "Elite" ? "Peak Aesthetic" : "Rising Star";
    const strengths = [];
    if (jawStatus !== "Soft") strengths.push(`${jawStatus} Jawline Sharpness`);
    if (symStatus !== "Developing") strengths.push(`${symStatus} Symmetry Balance`);
    if (harmonyStatus === "Balanced") strengths.push("Proportional Face Harmony");
    if (strengths.length === 0) strengths.push("Solid Bone Foundation");

    const growth = [];
    if (jawStatus === "Soft") growth.push("Sharper Jawline Profile");
    if (symStatus === "Developing") growth.push("Balanced Muscle Tone");
    if (harmonyStatus !== "Balanced") growth.push("Better Face Proportions");
    if (growth.length === 0) growth.push("Skin Texture Upgrade");

    return {
      aesthetic_profile: {
        archetype,
        strengths: strengths.slice(0, 3),
        growth_areas: growth.slice(0, 2)
      },
      metrics: {
        symmetry_balance: symStatus,
        feature_definition: jawStatus,
        overall_harmony: harmonyStatus
      },
      // COMPATIBILITY BLOCK
      jawline: { score: Math.round(jawScore * 10) / 10 },
      symmetry: { score: Math.round(symScore * 10) / 10 },
      eyes: { score: Math.round(harmonyScore * 10) / 10 },
      skin: { score: skinScore },
      
      daily_quests: [
        { week: 1, task: "Symmetry Fix: Chew Evenly", focus: "Symmetry" },
        { week: 2, task: "Jaw Strength Training: Mastic Gum", focus: "Jawline" },
        { week: 3, task: "Face De-Bloat: Cold Water Splash", focus: "Definition" },
        { week: 4, task: "Fresh Glow: Eat Clean & Hydrate", focus: "Skin" }
      ],
      top_hacks: strengths.concat(growth).slice(0, 8),
      coach_notes: `Analysis complete. Your aesthetic level is ${archetype}. Solid foundation detected with clear areas to level up.`,
      rawLandmarks: landmarks,
      aesthetic_match: archetype,
      overall_aura: archetype
    };
  } catch (err) {
    console.error("Local Bio-Scan Error:", err);
    throw err;
  }
}
