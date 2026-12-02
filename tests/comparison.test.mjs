import assert from "node:assert/strict";
import test from "node:test";
import { compareMeasurement } from "../src/comparison.mjs";

test("measurement comparisons include both sides of each difference threshold", () => {
  for (const [differenceCm, verdict] of [
    [0, "Exact match"], [1, "Very close"], [1.01, "Close"],
    [2, "Close"], [2.01, "Somewhat close"], [3, "Somewhat close"], [3.01, "Off by more than 3 cm"],
  ]) {
    assert.deepEqual(compareMeasurement(14.3 + differenceCm, 14.3), { differenceCm, verdict });
    assert.deepEqual(compareMeasurement(14.3 - differenceCm, 14.3), { differenceCm, verdict });
  }
});
