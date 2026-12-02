export function compareMeasurement(measuredCm, estimatedCm) {
  const differenceCm = Math.round(Math.abs(measuredCm - estimatedCm) * 100) / 100;
  if (differenceCm === 0) return { differenceCm, verdict: "Exact match" };
  if (differenceCm <= 1) return { differenceCm, verdict: "Very close" };
  if (differenceCm <= 2) return { differenceCm, verdict: "Close" };
  if (differenceCm <= 3) return { differenceCm, verdict: "Somewhat close" };
  return { differenceCm, verdict: "Off by more than 3 cm" };
}

