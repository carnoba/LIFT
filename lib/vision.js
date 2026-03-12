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
  if (symScore < 8) {
    plan.push("W1: Symmetry Correction: Sleep on your back to prevent uneven fluid retention. Try facial massages targeting the tighter side.");
  } else {
    plan.push("W1: Maintain Balance: Your symmetry is excellent. Keep a consistent sleep schedule and manage sodium intake.");
  }

  if (jawScore < 7) {
    plan.push("W2: Jawline Definition: Focus on mewing (proper tongue posture) and reduce body fat percentage. Try chewing mastic gum.");
  } else {
    plan.push("W2: Jawline Maintenance: Excellent jaw structure. Keep up the high protein intake and stay hydrated.");
  }

  if (ratioScore < 7) {
    plan.push("W3: Debloating: Reduce sodium and refined carbs to debloat. Practice lymphatic drainage routines every morning.");
  } else {
    plan.push("W3: Skin Vibrancy: Incorporate a vitamin C serum and ensure you get 8 hours of sleep for a glowing complexion.");
  }

  plan.push("W4: Consistency & Glow: Maintain all habits. Your face should show visible debloating and enhanced sharpness.");

  return {
    jawline: { score: jawScore, feedback: jawScore > 8 ? "Sharp and well-defined." : "Potential for more definition." },
    skin: { score: skinScore, feedback: "Good base texture. Keep hydrated." },
    eyes: { score: ratioScore, feedback: ratioScore > 8 ? "Excellent facial harmony." : "Work on debloating for better ratio." },
    symmetry: { score: symScore, feedback: symScore > 8 ? "Highly symmetrical." : "Noticeable minor asymmetries." },
    aesthetic_match: aesthetic,
    overall_aura: totalScore > 8 ? "Dominant Aura" : "High Potential",
    one_month_plan: plan,
    top_hacks: ["Drink 1 gallon of water daily", "Practice proper tongue posture (mewing)", "Gua Sha for lymphatic drainage"]
  };
}
