import { copyFile, cp, mkdir, rm } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
await Promise.all([mkdir("dist/assets", { recursive: true }), mkdir("dist/src", { recursive: true })]);
const appModules = ["app.mjs", "i18n.mjs", "messages.mjs", "measure-page.mjs", "card.mjs", "comparison.mjs", "country-references.mjs", "estimator.mjs", "geometry.mjs", "hairline.mjs", "landmark-editor.mjs", "photo.mjs"];
await Promise.all([
  copyFile("index.html", "dist/index.html"),
  copyFile("measure.html", "dist/measure.html"),
  ...appModules.map((file) => copyFile(`src/${file}`, `dist/src/${file}`)),
  copyFile("assets/face_landmarker.task", "dist/assets/face_landmarker.task"),
  copyFile("assets/mushroom-ruler.webp", "dist/assets/mushroom-ruler.webp"),
  copyFile("node_modules/@mediapipe/tasks-vision/vision_bundle.mjs", "dist/assets/vision_bundle.mjs"),
  cp("node_modules/@mediapipe/tasks-vision/wasm", "dist/assets/wasm", { recursive: true }),
  copyFile("node_modules/@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2", "dist/assets/archivo.woff2"),
  copyFile("node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2", "dist/assets/bricolage.woff2"),
  copyFile("node_modules/@fontsource-variable/archivo/LICENSE", "dist/assets/archivo-license.txt"),
  copyFile("node_modules/@fontsource-variable/bricolage-grotesque/LICENSE", "dist/assets/bricolage-license.txt"),
]);
