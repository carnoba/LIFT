// Copies MediaPipe WASM from node_modules and downloads the face landmark model
// into public/ for fully offline use. These assets are git-ignored.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const wasmSrc = path.join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const wasmDest = path.join(root, "public", "mediapipe", "wasm");
const modelDir = path.join(root, "public", "models");
const modelDest = path.join(modelDir, "face_landmarker.task");
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

fs.mkdirSync(wasmDest, { recursive: true });
fs.mkdirSync(modelDir, { recursive: true });

for (const file of fs.readdirSync(wasmSrc)) {
  fs.copyFileSync(path.join(wasmSrc, file), path.join(wasmDest, file));
  console.log("copied wasm:", file);
}

if (!fs.existsSync(modelDest)) {
  console.log("downloading face landmarker model...");
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`Model download failed: ${res.status}`);
  fs.writeFileSync(modelDest, Buffer.from(await res.arrayBuffer()));
  console.log("saved model:", modelDest);
} else {
  console.log("model already present");
}
console.log("done. Local vision assets are ready (git-ignored).");
