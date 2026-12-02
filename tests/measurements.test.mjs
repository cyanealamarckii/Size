import assert from "node:assert/strict";
import test from "node:test";
import { inspectFrontGeometry, measureFacialLandmarks, validLandmarks } from "../src/geometry.mjs";
import { findHairline } from "../src/hairline.mjs";
import { estimateLength } from "../src/estimator.mjs";
import { worldwideReference } from "../src/country-references.mjs";

function faceGeometry() {
  const mesh = [];
  for (const [index, [x, y]] of Object.entries({
    133: [163, 148], 362: [237, 148], 9: [200, 135], 152: [200, 330], 2: [200, 222],
    10: [200, 105], 1: [200, 211],
    64: [168, 219], 294: [232, 219], 98: [163, 214], 327: [237, 214],
    102: [161, 216], 331: [239, 216],
    234: [96, 186], 454: [304, 186], 93: [90, 211], 323: [310, 211],
    127: [74, 120], 356: [326, 120], 132: [98, 237], 361: [302, 237],
  })) mesh[index] = { x: x / 400, y: y / 400 };
  return inspectFrontGeometry(mesh, 400, 400);
}

test("the four measurements use the brow midpoint, nose base, and widest wing and cheek pairs", () => {
  const geometry = faceGeometry();
  const { points } = geometry;
  assert.deepEqual(points.brow, { x: 200, y: 135 });
  assert.equal(points.subnasale.x, 200);
  assert.ok(Math.abs(points.subnasale.y - 222) < 1e-10);
  points.hairline = { x: 200, y: 53 };
  const expected = {
    browToNoseBasePx: 87, faceLengthPx: 277, noseWidthPx: 78, faceWidthPx: 220,
  };
  const measured = measureFacialLandmarks(points);
  assert.deepEqual(Object.keys(measured), Object.keys(expected));
  for (const [key, value] of Object.entries(expected)) assert.ok(Math.abs(measured[key] - value) < 1e-10);
  assert.ok(validLandmarks(points, measureFacialLandmarks(points)));
  const movedBrow = { ...points, brow: { x: 200, y: 130 } };
  assert.ok(Math.abs(measureFacialLandmarks(movedBrow).browToNoseBasePx - 92) < 1e-10);
  const crossed = { ...points, nostrilL: points.nostrilR };
  assert.equal(validLandmarks(crossed, measureFacialLandmarks(crossed)), false);
});

test("hairline follows a coherent skin-to-hair boundary above the forehead guide", () => {
  const geometry = faceGeometry();
  const spot = findHairline(geometry, ({ y }) => y < 35 ? [45, 35, 31] : [184, 125, 99]);
  assert.ok(spot && Math.abs(spot.y - 35) < 6 && spot.y < geometry.points.hairline.y);
  assert.equal(findHairline(geometry, () => [184, 125, 99]), null);
});

test("the corrected scanner model reproduces workbook Object 58 and is invariant to photo scale", () => {
  const inputs = { browToNoseBasePx: 81.74, faceLengthPx: 219.5, noseWidthPx: 38.35, faceWidthPx: 177.14 };
  const estimate = estimateLength(inputs, 174, 11.19);
  assert.ok(Math.abs(estimate.pointCm - 12.324040702528649) < 1e-10);
  const scaled = Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, 4 * v]));
  assert.deepEqual(estimateLength(scaled, 174, 11.19), estimate);
  assert.equal(estimateLength(inputs, 0, 11.19), null);
  assert.equal(estimateLength({ ...inputs, noseWidthPx: 0 }, 174, 11.19), null);
  assert.ok(Math.abs(estimateLength(inputs, 174, worldwideReference.lengthCm).pointCm - 16.30403220043102) < 1e-10);
});
