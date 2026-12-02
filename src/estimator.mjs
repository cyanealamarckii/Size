const positive = (value) => Number.isFinite(value) && value > 0;

export function estimateLength(measurements, heightCm, countryCm) {
  const { browToNoseBasePx, faceLengthPx, noseWidthPx, faceWidthPx } = measurements;
  if (![browToNoseBasePx, faceLengthPx, noseWidthPx, faceWidthPx, heightCm, countryCm].every(positive) ||
      noseWidthPx >= faceWidthPx || browToNoseBasePx >= faceLengthPx) return null;

  const browRatio = browToNoseBasePx / faceLengthPx;
  const widthRatio = noseWidthPx / faceWidthPx;
  const logScore = Math.log(browRatio / 0.35) - Math.log(widthRatio / 0.25) - 2 * Math.log(heightCm / 175);
  const countryDifference = Math.max(-1, Math.min(1, countryCm - 13.5));
  // The refit limits the country adjustment to ±2 cm around the 13.5 cm reference.
  const pointCm = 17.49944204186394 - 5.713726322644076 * logScore + 2 * countryDifference;
  if (!positive(pointCm)) return null;
  return { pointCm };
}
