const positive = (value) => Number.isFinite(value) && value > 0;

export function estimateLength(measurements, heightCm, countryCm) {
  const { browToNoseBasePx, faceLengthPx, noseWidthPx, faceWidthPx } = measurements;
  if (![browToNoseBasePx, faceLengthPx, noseWidthPx, faceWidthPx, heightCm, countryCm].every(positive) ||
      noseWidthPx >= faceWidthPx || browToNoseBasePx >= faceLengthPx) return null;

  const browRatio = browToNoseBasePx / faceLengthPx;
  const widthRatio = noseWidthPx / faceWidthPx;
  const logScore = Math.log(browRatio / 0.35) - Math.log(widthRatio / 0.25) - 2 * Math.log(heightCm / 175);
  const countryDifference = countryCm - 13.5;
  // Refitted on the 54 adjusted point readings with ridge selected by cross-validation.
  const pointCm = 17.437637551332482
    - 5.828076120428664 * logScore
    + 1.665268409164172 * countryDifference;
  if (!positive(pointCm)) return null;
  return { pointCm };
}
