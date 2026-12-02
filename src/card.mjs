import { t, formatEstimate } from "./i18n.mjs";
export async function makeCard({ pointCm, unit, portrait }) {
  if (!Number.isFinite(pointCm) || pointCm <= 0) throw new Error("An estimate is required");
  await document.fonts.load("800 40px Archivo").catch(() => {});

  const canvas = document.createElement("canvas");
  const width = canvas.width = 1080;
  const height = canvas.height = portrait ? 1060 : 1080;
  const ctx = canvas.getContext("2d");
  const ink = "#16130c";
  const center = width / 2;

  ctx.fillStyle = "#ffd02e";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 12;
  ctx.strokeRect(25, 25, width - 50, height - 50);
  ctx.textAlign = "center";

  function text(copy, y, font) {
    ctx.font = font;
    ctx.fillStyle = ink;
    ctx.fillText(copy, center, y, width - 148);
  }

  const brandBaseline = portrait ? 132 : 250;
  const portraitCenter = 354;
  const portraitRadius = 149;
  text("THE SIZE MATTER", brandBaseline, "800 52px Archivo, sans-serif");
  if (portrait) {
    const y = portraitCenter;
    const radius = portraitRadius;
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, y, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(portrait, center - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(center, y, radius, 0, Math.PI * 2);
    ctx.lineWidth = 9;
    ctx.stroke();
  }

  const top = portrait ? 575 : 350;
  const panelHeight = portrait ? 280 : 430;
  ctx.fillStyle = "#fffaf0";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(84, top, width - 168, panelHeight, 28);
  ctx.fill();
  ctx.stroke();
  text(t("Estimated bone-pressed erect length"), top + (portrait ? 76 : 128), "700 38px Archivo, sans-serif");
  text(formatEstimate(pointCm, unit), top + (portrait ? 208 : 315), portrait ? "800 126px Archivo, sans-serif" : "800 186px Archivo, sans-serif");

  // The portrait sits directly above the panel on the face card.
  const gap = top - (portrait ? portraitCenter + portraitRadius : brandBaseline);
  ctx.textBaseline = "top";
  text("thesizeimage.com", top + panelHeight + gap, "800 42px Archivo, sans-serif");

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error("PNG export failed"));
    }, "image/png");
  });
}
