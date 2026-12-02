import { inspectFrontGeometry, measureFacialLandmarks, validLandmarks } from "./geometry.mjs";
import { findHairline } from "./hairline.mjs";

let detectorPromise;
const asset = (path) => new URL(`../assets/${path}`, import.meta.url).href;

export class PhotoError extends Error {}

async function loadDetector() {
  const { FaceLandmarker, FilesetResolver } = await import(asset("vision_bundle.mjs"));
  const files = await FilesetResolver.forVisionTasks(asset("wasm"));
  return FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: asset("face_landmarker.task"), delegate: "CPU" },
    runningMode: "IMAGE",
    numFaces: 2,
    outputFacialTransformationMatrixes: true,
  });
}

export function getDetector() {
  detectorPromise ??= loadDetector().catch((error) => {
    detectorPromise = undefined;
    throw error;
  });
  return detectorPromise;
}

function workingCanvas(image) {
  // Bound memory and inference time regardless of the original camera resolution.
  const factor = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * factor));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * factor));
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function scanPhoto(detector, image) {
  const canvas = workingCanvas(image);
  const { faceLandmarks, facialTransformationMatrixes } = detector.detect(canvas);
  if (faceLandmarks.length !== 1) {
    throw new PhotoError(faceLandmarks.length ? "Choose a photo with just one face." :
      "No face detected. Try a straight-on photo in brighter light.");
  }
  const geometry = inspectFrontGeometry(faceLandmarks[0], image.naturalWidth, image.naturalHeight);
  const scaleX = canvas.width / image.naturalWidth;
  const scaleY = canvas.height / image.naturalHeight;
  if (!geometry || geometry.eyeSpan * scaleX < 16 ||
      geometry.bounds.left >= geometry.bounds.right || geometry.bounds.top >= geometry.bounds.bottom ||
      !validLandmarks(geometry.points, measureFacialLandmarks(geometry.points))) {
    throw new PhotoError("The face is too small or unclear to measure. Try a sharper photo with the full face visible.");
  }

  const matrix = facialTransformationMatrixes?.[0]?.data;
  // The cosine of the camera-to-face angle from the rotation's forward axis.
  const forward = matrix && Math.hypot(matrix[2], matrix[6], matrix[10]);
  const angle = forward ? Math.acos(Math.min(1, Math.abs(matrix[10]) / forward)) * 180 / Math.PI : 0;
  if (angle > 40) {
    throw new PhotoError("Turn toward the camera so the scanner can see both eyes clearly.");
  }

  const bounds = {
    left: geometry.bounds.left * scaleX,
    top: geometry.bounds.top * scaleY,
    right: geometry.bounds.right * scaleX,
    bottom: geometry.bounds.bottom * scaleY,
  };
  const light = measureLight(canvas, bounds);
  const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
  const hairline = findHairline(geometry, (point) => {
    const x = Math.round(point.x * scaleX), y = Math.round(point.y * scaleY);
    if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) return null;
    const i = (y * canvas.width + x) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  });
  const points = {
    ...geometry.points,
    hairline: hairline ?? {
      x: Math.max(0, Math.min(image.naturalWidth, geometry.points.hairline.x)),
      y: Math.max(0, Math.min(image.naturalHeight, geometry.points.hairline.y)),
    },
  };
  const issues = [];
  if (geometry.eyeSpan * scaleX < 38) issues.push("small face");
  if (angle > 18) issues.push("angled face");
  if (light.mean < 75 || light.mean > 213) issues.push("uneven exposure");
  if (light.contrast < 22 || light.detail < 3) issues.push("low detail");
  if (bounds.left < 2 || bounds.top < 2 ||
      bounds.right > canvas.width - 2 || bounds.bottom > canvas.height - 2) {
    issues.push("tight crop");
  }

  return { points, issues, hairlineDetected: Boolean(hairline) };
}

function measureLight(canvas, { left, top, right, bottom }) {
  const sample = document.createElement("canvas");
  const side = 48;
  sample.width = sample.height = side;
  const context = sample.getContext("2d");
  context.drawImage(canvas, left, top, right - left, bottom - top, 0, 0, side, side);
  const { data } = context.getImageData(0, 0, side, side);
  const light = [];
  let total = 0;
  let squares = 0;
  let edges = 0;
  for (let pixel = 0; pixel < side * side; pixel++) {
    const index = pixel * 4;
    const luma = 0.21 * data[index] + 0.72 * data[index + 1] + 0.07 * data[index + 2];
    if (pixel % side > 0) edges += Math.abs(luma - light[pixel - 1]);
    if (pixel >= side) edges += Math.abs(luma - light[pixel - side]);
    light.push(luma);
    total += luma;
    squares += luma ** 2;
  }
  const mean = total / light.length;
  return {
    mean,
    contrast: Math.sqrt(Math.max(0, squares / light.length - mean ** 2)),
    detail: edges / (2 * side * (side - 1)),
  };
}

function cropPortrait(canvas, { left, top, right, bottom }) {
  const portrait = document.createElement("canvas");
  portrait.width = portrait.height = 384;
  const side = Math.min(canvas.width, canvas.height, Math.max(right - left, bottom - top) * 1.24);
  const x = Math.max(0, Math.min(canvas.width - side, (left + right - side) / 2));
  const y = Math.max(0, Math.min(canvas.height - side, (top + bottom - side) / 2));
  portrait.getContext("2d").drawImage(canvas, x, y, side, side, 0, 0, 384, 384);
  return portrait;
}

export function cropEditablePortrait(image, points) {
  const canvas = workingCanvas(image);
  const sx = canvas.width / image.naturalWidth;
  const sy = canvas.height / image.naturalHeight;
  const { faceL, faceR, hairline, chin } = points;
  const faceSpan = Math.hypot(faceL.x - faceR.x, faceL.y - faceR.y);
  if (faceSpan < 1) {
    return cropPortrait(canvas, { left: 0, top: 0, right: canvas.width, bottom: canvas.height });
  }
  return cropPortrait(canvas, {
    left: Math.min(faceL.x, faceR.x) * sx,
    right: Math.max(faceL.x, faceR.x) * sx,
    top: hairline.y * sy,
    bottom: chin.y * sy,
  });
}
