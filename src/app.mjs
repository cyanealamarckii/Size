import { t, localizePage, initializeLanguageSelector, regionName, number, formatEstimate } from "./i18n.mjs";
import { makeCard } from "./card.mjs";
import { compareMeasurement } from "./comparison.mjs";
import { countryReferences, worldwideReference, countryReferenceSource } from "./country-references.mjs";
import { estimateLength } from "./estimator.mjs";
import { facialMeasurements, measureFacialLandmarks, validLandmarks } from "./geometry.mjs";
import { createLandmarkEditor } from "./landmark-editor.mjs";
import { cropEditablePortrait, getDetector, PhotoError, scanPhoto } from "./photo.mjs";

localizePage(document);

const byId = id => document.getElementById(id);
initializeLanguageSelector(byId("languageSelect"));
byId("languageRow").hidden = false;
const fileInput = byId("fileInput"), ageButton = byId("ageBtn");
const setup = byId("scanSetup"), dropzone = byId("dropzone");
const group = byId("landmarkGroup"), overlay = byId("landmarkOverlay"), photoImage = byId("resultImg");
const confirmButton = byId("applyLandmarks"), landmarkStatus = byId("landmarkStatus");
const predictionSetup = byId("predictionSetup"), predictButton = byId("scanBtn");
const countryInput = byId("countryInput"), heightInput = byId("heightInput");
const resultCard = byId("resultCard"), statusLine = byId("statusLine");
const unitButtons = Array.from(byId("estimateUnits").querySelectorAll("button"));
const estimatedLength = byId("estimatedLength");
const uploadStatus = byId("uploadStatus"), predictionStatus = byId("predictionStatus");
const comparisonForm = byId("comparisonForm"), actualLength = byId("actualLength");
const comparisonFeedback = byId("comparisonFeedback");
const researchFeedback = byId("researchFeedback"), researchEmail = byId("researchEmail");
const researchRecipient = "thesizematch@gmail.com";
const shareButton = byId("shareCard");
const squareCardName = "the-size-matter-without-face.png";
const items = Object.entries(facialMeasurements);
const countryByCode = new Map([worldwideReference, ...countryReferences].map(country => [country.code, country]));
const instructions = {
  "brow-to-nose": "Start at the center between the eyebrows. End at the base of the nose, where it meets the skin above the upper lip.",
  face: "Start at the center of the hairline. End at the bottom of the chin.",
  "nose-width": "Place both points on the outermost edges of the nostril wings.",
  "face-width": "Place both points on the widest points of the cheekbones.",
};

let estimateUnit = "cm";
let allowed = false;
let busy = false;
let result;
let photo;

for (const country of countryReferences) {
  const option = document.createElement("option");
  option.value = country.code;
  option.textContent = regionName(country);
  countryInput.append(option);
}
const cells = items.map(([, [label]]) => {
  const row = byId("measurementRows").insertRow();
  const heading = document.createElement("th");
  heading.scope = "row";
  heading.textContent = t(label);
  row.append(heading);
  return row.insertCell();
});

const editor = createLandmarkEditor(overlay, (points, moved) => {
  result.confirmed = false;
  result.hairlineNeedsReview = moved ? result.hairlineNeedsReview && moved !== "hairline" : !result.hairlineDetected;
  updateMeasurements(points);
});

function hideEstimate() {
  if (result) {
    result.estimate = undefined;
    result.squareFile = undefined;
  }
  comparisonForm.reset();
  comparisonFeedback.hidden = true;
  researchFeedback.hidden = true;
  shareButton.disabled = true;
  resultCard.classList.remove("show");
  predictionStatus.textContent = "";
  statusLine.textContent = "";
}

function refreshControls() {
  fileInput.disabled = !allowed || busy;
  confirmButton.disabled = !result?.valid || busy;
  predictionSetup.hidden = !result?.confirmed;
  predictButton.disabled = !result?.confirmed || !countryByCode.has(countryInput.value) ||
    !heightInput.validity.valid || busy;
}

function clearScan() {
  result = undefined;
  if (photo) URL.revokeObjectURL(photo.url);
  photo = undefined;
  fileInput.value = "";
  heightInput.value = "";
  countryInput.value = "";
  photoImage.removeAttribute("src");
  byId("previewImg").removeAttribute("src");
  byId("previewRow").classList.remove("show");
  setup.hidden = true;
  uploadStatus.textContent = "";
  hideEstimate();
  editor.clear();
  refreshControls();
}

function setGroup(key) {
  group.value = key;
  editor.setGroup(key);
  byId("landmarkDescription").textContent = t(instructions[key]);
}

function updateMeasurements(points) {
  hideEstimate();
  result.points = points;
  result.measurements = measureFacialLandmarks(points);
  result.valid = validLandmarks(points, result.measurements);
  items.forEach(([key], i) => {
    const value = result.measurements[key];
    cells[i].textContent = value ? `${number(value, 1)} px` : "—";
  });
  overlay.classList.toggle("hairline-review", result.hairlineNeedsReview);
  landmarkStatus.textContent = t(result.confirmed ? "Landmarks confirmed." :
    !result.valid ? "Check that the nose points are inside the face and the length measurements run from top to bottom." :
    result.hairlineNeedsReview ? "Hairline needs review. Move the upper point to the visible hairline." : "Check all four measurements, then confirm.");
  refreshControls();
}

function prepareEditor(scan, width, height, url) {
  result = { ...scan, confirmed: false, hairlineNeedsReview: !scan.hairlineDetected };
  photoImage.src = url;
  byId("resultPhotoStage").style.setProperty("--photo-ratio", String(width / height));
  setup.hidden = false;
  setGroup(scan.hairlineDetected ? "brow-to-nose" : "face");
  editor.set(scan.points, width, height);
  updateMeasurements(scan.points);
}

const nextPaint = () => new Promise(resolve => {
  requestAnimationFrame(() => requestAnimationFrame(resolve));
});

async function choosePhoto(file) {
  if (!allowed || busy || !file) return;
  clearScan();
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 20 * 1024 ** 2) {
    uploadStatus.textContent = t("Choose a JPG, PNG or WebP image under 20 MB.");
    return;
  }
  busy = true;
  refreshControls();
  uploadStatus.textContent = t("Detecting facial landmarks…");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const detector = await getDetector().catch(() => {
      throw new PhotoError("The face scanner could not load. Reload the page and try again.");
    });
    await nextPaint();
    const scan = scanPhoto(detector, image);
    photo = { image, url };
    byId("previewImg").src = url;
    byId("previewName").textContent = file.name;
    byId("previewRow").classList.add("show");
    prepareEditor(scan, image.naturalWidth, image.naturalHeight, url);
    uploadStatus.textContent = scan.issues.length ? t("Photo quality: {issues}", { issues: scan.issues.map(issue => t(issue)).join(", ") }) : "";
    setup.scrollIntoView({ block: "nearest" });
  } catch (error) {
    if (photo?.url !== url) URL.revokeObjectURL(url);
    clearScan();
    uploadStatus.textContent = t(error instanceof PhotoError ? error.message : "This photo could not be opened or measured. Try another photo.");
  } finally {
    busy = false;
    refreshControls();
  }
}

ageButton.addEventListener("click", () => {
  allowed = true;
  byId("gateCard").classList.add("unlocked");
  byId("measureGuide").hidden = false;
  byId("uploadCard").hidden = false;
  refreshControls();
  byId("measureTitle").focus();
});
fileInput.addEventListener("change", () => choosePhoto(fileInput.files[0]));
for (const name of ["dragenter", "dragover"]) {
  dropzone.addEventListener(name, (event) => {
    event.preventDefault();
    if (!fileInput.disabled) dropzone.classList.add("dragover");
  });
}
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.classList.remove("dragover");
  if (event.dataTransfer.files.length === 1) choosePhoto(event.dataTransfer.files[0]);
  else if (!fileInput.disabled) uploadStatus.textContent = t("Choose one photo at a time.");
});

group.addEventListener("change", () => setGroup(group.value));
byId("resetLandmarks").addEventListener("click", () => editor.reset());
confirmButton.addEventListener("click", () => {
  if (confirmButton.disabled) return;
  result.confirmed = true;
  result.hairlineNeedsReview = false;
  updateMeasurements(result.points);
  countryInput.focus();
});
for (const input of [countryInput, heightInput]) {
  input.addEventListener("input", () => {
    hideEstimate();
    refreshControls();
  });
}

predictButton.addEventListener("click", () => {
  if (predictButton.disabled) return;
  const country = countryByCode.get(countryInput.value);
  const estimate = estimateLength(result.measurements, heightInput.valueAsNumber, country.lengthCm);
  if (!estimate) {
    predictionStatus.textContent = t("These inputs are outside the range this model can estimate. Review the landmarks and height.");
    return;
  }
  result.estimate = estimate;
  renderEstimate(estimate);
  byId("countryComparison").hidden = country.code === "unknown";
  if (country.code !== "unknown") {
    const referenceLabel = country.code === "PR" ? "U.S. reference used for Puerto Rico: {value} cm" : "Reference for {region}: {value} cm";
    byId("countryReferenceNote").textContent = t(referenceLabel, { region: regionName(country), value: number(country.lengthCm, 2) });
    byId("countryReferenceLink").textContent = countryReferenceSource.label;
    byId("countryReferenceLink").href = countryReferenceSource.url;
  }
  resultCard.classList.add("show");
  byId("predictionResultHeading").focus({ preventScroll: true });
  resultCard.scrollIntoView({ block: "start" });
});

function renderEstimate(estimate) {
  const unit = estimateUnit;
  estimatedLength.textContent = formatEstimate(estimate.pointCm, unit);
  prepareShareCard(estimate, unit);
}

for (const button of unitButtons) {
  button.addEventListener("click", () => {
    if (estimateUnit === button.value) return;
    estimateUnit = button.value;
    for (const option of unitButtons) {
      option.setAttribute("aria-pressed", String(option === button));
    }
    if (result?.estimate) renderEstimate(result.estimate);
  });
}

actualLength.addEventListener("input", () => {
  comparisonFeedback.hidden = true;
  researchFeedback.hidden = true;
});
comparisonForm.addEventListener("submit", event => {
  event.preventDefault();
  if (!result?.estimate || !actualLength.validity.valid) return;
  const measuredCm = actualLength.valueAsNumber;
  const displayedCm = result.estimate.pointCm.toFixed(1);
  const { differenceCm, verdict } = compareMeasurement(measuredCm, Number(displayedCm));
  byId("comparisonVerdict").textContent = t(verdict);
  byId("comparisonDifference").textContent = differenceCm ? t("Difference: {value} cm", { value: number(differenceCm) }) : t("Your measurement matches the estimate.");
  comparisonFeedback.hidden = false;
  const subject = encodeURIComponent(t("The Size Matter research feedback"));
  const facialValues = items.map(([key, [label]]) => `${t(label)}: ${result.measurements[key].toFixed(2)} px`);
  const body = encodeURIComponent([
    ...facialValues,
    `${t("Height")}: ${heightInput.valueAsNumber} cm`,
    `${t("Estimated length")}: ${displayedCm} cm`,
    `${t("Measured length")}: ${measuredCm} cm`,
  ].join("\r\n"));
  researchEmail.href = `mailto:${researchRecipient}?subject=${subject}&body=${body}`;
  researchFeedback.hidden = false;
});

async function prepareShareCard(estimate, unit) {
  shareButton.disabled = true;
  result.squareFile = undefined;
  if (!navigator.share || !navigator.canShare) return;
  try {
    const blob = await makeCard({ pointCm: estimate.pointCm, unit });
    if (result?.estimate !== estimate || estimateUnit !== unit) return;
    const file = new File([blob], squareCardName, { type: "image/png" });
    result.squareFile = file;
    shareButton.disabled = !navigator.canShare({ files: [file] });
  } catch {
    if (result?.estimate === estimate && estimateUnit === unit) statusLine.textContent = t("Share card unavailable. Try downloading the PNG.");
  }
}

shareButton.addEventListener("click", async () => {
  const file = result?.squareFile;
  if (!file) return;
  shareButton.disabled = true;
  statusLine.textContent = "";
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    if (result?.squareFile === file && error.name !== "AbortError") {
      statusLine.textContent = t("Couldn't open sharing. Download the PNG and upload it in the app.");
    }
  } finally {
    if (result?.squareFile === file) shareButton.disabled = false;
  }
});

async function downloadCard(button, includeFace) {
  const estimate = result?.estimate;
  if (!estimate) return;
  const unit = estimateUnit;
  button.disabled = true;
  try {
    const portrait = includeFace ? cropEditablePortrait(photo.image, result.points) : undefined;
    const cachedCard = includeFace ? undefined : result.squareFile;
    const blob = cachedCard ?? await makeCard({ pointCm: estimate.pointCm, unit, portrait });
    if (result?.estimate !== estimate || estimateUnit !== unit) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = includeFace ? "the-size-matter-with-face.png" : squareCardName;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    statusLine.textContent = t("Card downloaded.");
  } catch {
    if (result?.estimate === estimate) statusLine.textContent = t("Couldn't create the PNG. Try again.");
  } finally {
    button.disabled = false;
  }
}
byId("downloadWithFace").addEventListener("click", event => downloadCard(event.currentTarget, true));
byId("downloadWithoutFace").addEventListener("click", event => downloadCard(event.currentTarget, false));
byId("againBtn").addEventListener("click", () => {
  clearScan();
  fileInput.focus();
});

byId("startupHelp").hidden = true;
byId("gateCard").hidden = false;
ageButton.disabled = false;
refreshControls();
