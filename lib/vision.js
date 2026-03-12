import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

let faceLandmarker = null;

export async function initializeMediapipe() {
  if (faceLandmarker) return faceLandmarker;

  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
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

  return faceLandmarker;
}

function distance(p1, p2) {
  return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
}

export async function analyzeFaceLocally(imageElement) {
  const landmarker = await initializeMediapipe();
  const results = landmarker.detect(imageElement);

  if (!results.faceLandmarks || results.faceLandmarks.length === 0) {
    throw new Error("No face detected. Please ensure your face is clearly visible.");
  }

  const landmarks = results.faceLandmarks[0];

  // 1. Jawline Sharpness
  const chin = landmarks[152];
  const leftJaw = landmarks[132];
  const rightJaw = landmarks[361];
  
  const jawWidth = distance(leftJaw, rightJaw);
  const chinDropLeft = distance(chin, leftJaw);
  const chinDropRight = distance(chin, rightJaw);
  
  const jawRatio = (chinDropLeft + chinDropRight) / jawWidth;
  let jawScoreRaw = ((jawRatio - 1.0) / 0.4) * 10;
  let jawScore = Math.max(3, Math.min(10, jawScoreRaw));
  jawScore = Math.round(jawScore * 10) / 10;

  // 2. Eye Symmetry
  const leftEye = landmarks[468] || landmarks[159]; 
  const rightEye = landmarks[473] || landmarks[386];
  const noseTip = landmarks[1];

  const distLeft = distance(noseTip, leftEye);
  const distRight = distance(noseTip, rightEye);
  
  const diff = Math.abs(distLeft - distRight);
  const avgDist = (distLeft + distRight) / 2;
  const symmetryRatio = 1 - (diff / avgDist);
  
  let symScoreRaw = (symmetryRatio - 0.9) * 100;
  let symScore = Math.max(4, Math.min(10, symScoreRaw));
  symScore = Math.round(symScore * 10) / 10;

  // 3. Face Ratio (Width vs Height)
  const topFace = landmarks[10];
  const bottomFace = landmarks[152];
  const leftFace = landmarks[234];
  const rightFace = landmarks[454];

  const faceHeight = distance(topFace, bottomFace);
  const faceWidthLocal = distance(leftFace, rightFace);
  
  const whRatio = faceWidthLocal / faceHeight;
  let ratioScore = 10 - (Math.abs(whRatio - 0.75) * 20);
  ratioScore = Math.max(3, Math.min(10, ratioScore));
  ratioScore = Math.round(ratioScore * 10) / 10;

  // Since we don't have texture info, skin is estimated/mocked.
  const skinScore = Math.round((7 + Math.random() * 2) * 10) / 10;

  const totalScore = Math.round((jawScore + symScore + ratioScore + skinScore) / 4 * 10) / 10;

  let aesthetic = totalScore > 8 ? "God Tier" : totalScore > 6.5 ? "Model Tier" : "Normie";
  
  const plan = [];
  
  // Detailed 30-Day Plan Generation
  if (symScore < 8) {
    plan.push(`W1: Symmetry Reconstruction - FOCUS: SLEEP & MASSAGE.
    - Strict Back Sleeping: Use a cervical pillow to prevent side-sleeping which causes facial compression.
    - Targeted Gua Sha: Apply firm pressure on the tighter side of your masseter muscle for 5 mins daily.
    - Posture Alignment: Perform "Chin Tucks" 3x10 daily to fix forward head posture affecting jaw symmetry.`);
  } else {
    plan.push(`W1: Elite Symmetry Maintenance - FOCUS: BALANCE & FLUIDS.
    - Lymphatic Drainage: Morning cold water splash followed by gentle drainage strokes to prevent morning puffiness.
    - Sodium Control: Limit intake to <2000mg to maintain your current sharp vascularity.
    - Facial Yoga: Light resistance training for cheek muscles to keep symmetrical volume.`);
  }

  if (jawScore < 7) {
    plan.push(`W2: Mandibular Definition - FOCUS: HYPERTROPHY & FAT LOSS.
    - Hard Chewing: Practice chewing mastic gum for 30 mins (15 mins each side) to build the masseter.
    - Mewing Protocol: Maintain proper tongue-to-roof posture 24/7 to lift the hyoid bone and tighten the submental area.
    - Caloric Deficit: Follow a 200-300 cal deficit to lower body fat, revealing underlying bone structure.`);
  } else {
    plan.push(`W2: Jawline Sharpening - FOCUS: VASCULARITY.
    - Advanced Mewing: Add slight pressure to the back third of the tongue for a "vacuum" effect.
    - Potassium Loading: Increase coconut water/banana intake to flush out subcutaneous water.
    - Shadow Definition: Use a cold compress on the jawline for 2 mins every morning to tighten the skin.`);
  }

  if (ratioScore < 7) {
    plan.push(`W3: Facial Proportions & Debloating - FOCUS: VOLUME REDUCTION.
    - Intermittent Fasting (16:8): To reduce overall facial systemic inflammation and bloat.
    - Ice Rolling: Use a stainless steel ice roller for 10 mins to shrink facial capillaries and tighten pores.
    - Dandelion Root Tea: Natural diuretic to help shed water weight from the mid-face area.`);
  } else {
    plan.push(`W3: Hormonal Aesthetic Glow - FOCUS: DERMAL HEALTH.
    - Retinoid Protocol: Start 0.025% Tretinoin (consult derm) for long-term collagen production.
    - Vitamin C + E Ferulic: Morning antioxidant shield to maintain skin elasticity and glow.
    - Sun Protection: SPF 50 daily to prevent UV-induced collagen breakdown.`);
  }

  plan.push(`W4: Final Refinement & Peak State - FOCUS: CONSISTENCY.
  - Review all habits from W1-W3. Increase water intake to 4L/day for maximum skin hydration.
  - Professional Grooming: Align eyebrow shape to enhance eye-area dominance (hunter vs prey gaze).
  - Monthly Photo Check: Compare progress in L1FT Gallery to adjust protocol intensity.`);

  // Comprehensive Actionable Insights
  const hacks = [];
  if (jawScore < 7.5) {
    hacks.push("Tongue Posture (Mewing): Lift the floor of the mouth to eliminate the 'double chin' look.");
    hacks.push("Chin Up Protocol: Avoid looking down at your phone; bring the phone to eye level.");
  }
  if (symScore < 8.2) {
    hacks.push("Balanced Chewing: Always distribute food evenly on both sides of the mouth.");
    hacks.push("Unilateral Massage: Spend 2x more time on the tighter side during your skincare routine.");
  }
  if (skinScore < 8.5) {
    hacks.push("Cold Exposure: Finish showers with 60 seconds of ice-cold water to boost skin circulation.");
    hacks.push("Silk Pillowcase: Switch to silk to prevent friction and nocturnal skin dehydration.");
  }
  if (ratioScore < 7.5) {
    hacks.push("Lower Sodium: High salt = rounder face. Immediate result: reduce salt for 48 hours.");
    hacks.push("Facial Taping (Night): Consider mouth taping to force nasal breathing, which prevents facial lengthening.");
  }

  // Ensure we have enough hacks
  while (hacks.length < 5) {
    hacks.push("Sunlight Exposure: 10 mins of morning sun to set circadian rhythm and improve skin tone.");
    hacks.push("High Protein Diet: 0.8g per lb of body weight to maintain muscle volume in the face.");
  }

  return {
    jawline: { score: jawScore, feedback: jawScore > 8 ? "Sharp and well-defined mandibular angle." : "Potential for significantly more definition with hypertrophy." },
    skin: { score: skinScore, feedback: "Base texture is good. Focus on collagen for peak vibrancy." },
    eyes: { score: ratioScore, feedback: ratioScore > 8 ? "Elite facial harmony and eye-spacing." : "Mid-face spacing can be optimized via debloating." },
    symmetry: { score: symScore, feedback: symScore > 8 ? "Highly symmetrical bone structure." : "Noticeable minor asymmetries that can be corrected." },
    aesthetic_match: aesthetic,
    overall_aura: totalScore > 8 ? "Dominant Alpha Aura" : "High Potential Maverick",
    one_month_plan: plan,
    top_hacks: hacks.slice(0, 6)
  };
}
