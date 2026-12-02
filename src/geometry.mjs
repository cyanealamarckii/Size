const eyeCorners = [133, 362];
const noseWingPairs = [[98, 327], [102, 331], [64, 294]];
const cheekPairs = [[234, 454], [127, 356], [93, 323], [132, 361]];

const diff = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const isPoint = (point) => Number.isFinite(point?.x) && Number.isFinite(point?.y);

export const facialMeasurements = {
  browToNoseBasePx: ["Brow to base of nose", "brow", "subnasale"],
  faceLengthPx: ["Face length", "hairline", "chin"],
  noseWidthPx: ["Nose width", "nostrilL", "nostrilR"],
  faceWidthPx: ["Face width", "faceL", "faceR"],
};

function widestPair(candidates, read, horizontal, vertical, origin, from, to, maxVerticalDifference) {
  let best;
  let span = 0;
  for (const [first, second] of candidates) {
    const a = read(first), b = read(second);
    if (!a || !b) continue;
    const difference = diff(b, a);
    const width = Math.abs(dot(difference, horizontal));
    const level = dot(diff(midpoint(a, b), origin), vertical);
    if (width <= span || level < from || level > to ||
        Math.abs(dot(difference, vertical)) > maxVerticalDifference) continue;
    best = dot(difference, horizontal) > 0 ? [a, b] : [b, a];
    span = width;
  }
  return best;
}

export function inspectFrontGeometry(landmarks, width, height) {
  const read = (index) => {
    const p = landmarks?.[index];
    const point = { x: p?.x * width, y: p?.y * height };
    return isPoint(point) ? point : null;
  };
  const eyes = eyeCorners.map(read).sort((a, b) => (a?.x ?? 0) - (b?.x ?? 0));
  const [eyeL, eyeR] = eyes;
  const chin = read(152), subnasale = read(2), brow = read(9);
  if (!eyeL || !eyeR || !chin || !subnasale || !brow) return null;

  const eyeSpan = distance(eyeL, eyeR);
  if (eyeSpan < 1) return null;
  const horizontal = { x: (eyeR.x - eyeL.x) / eyeSpan, y: (eyeR.y - eyeL.y) / eyeSpan };
  const vertical = { x: -horizontal.y, y: horizontal.x };
  const bridge = midpoint(eyeL, eyeR);
  const span = dot(diff(chin, bridge), vertical);
  const browToChin = dot(diff(chin, brow), vertical);
  if (span < 1 || browToChin < 1) return null;

  const noseLevel = dot(diff(subnasale, bridge), vertical);
  const wings = widestPair(noseWingPairs, read, horizontal, vertical, bridge,
    noseLevel - span * 0.24, noseLevel + span * 0.08, span * 0.14);
  const cheeks = widestPair(cheekPairs, read, horizontal, vertical, bridge,
    -span * 0.06, span * 0.61, span * 0.19);
  if (!wings || !cheeks) return null;

  const halfWidth = Math.abs(dot(diff(cheeks[1], cheeks[0]), horizontal)) / 2;
  const meshForehead = read(10);
  const meshRise = meshForehead ? dot(diff(brow, meshForehead), vertical) : 0;
  // The face mesh lacks a hair landmark. A guide is used when the image cannot locate an edge.
  const guideRise = Math.max(browToChin * 0.44, Math.min(meshRise, browToChin * 0.62));
  const points = {
    brow, subnasale, chin,
    nostrilL: wings[0], nostrilR: wings[1], faceL: cheeks[0], faceR: cheeks[1],
    hairline: { x: brow.x - vertical.x * guideRise, y: brow.y - vertical.y * guideRise },
  };
  const photo = [...Object.values(points), eyeL, eyeR];
  return {
    points, eyeSpan, axes: { horizontal, vertical }, brow, browToChin, halfWidth,
    bounds: {
      left: Math.min(...photo.map(p => p.x)), right: Math.max(...photo.map(p => p.x)),
      top: Math.min(...photo.map(p => p.y)), bottom: Math.max(...photo.map(p => p.y)),
    },
  };
}

export function measureFacialLandmarks(points) {
  return Object.fromEntries(Object.entries(facialMeasurements).map(([key, [, from, to]]) => {
    const first = points[from], second = points[to];
    const span = isPoint(first) && isPoint(second) ? distance(first, second) : 0;
    return [key, span > 0 ? span : null];
  }));
}

export function validLandmarks(points, measurements) {
  if (!Object.values(measurements).every(value => Number.isFinite(value) && value > 0) ||
      measurements.noseWidthPx >= measurements.faceWidthPx ||
      measurements.browToNoseBasePx >= measurements.faceLengthPx) return false;
  const axis = diff(points.chin, points.hairline);
  const cross = { x: axis.y, y: -axis.x };
  return dot(diff(points.brow, points.hairline), axis) > 0 &&
    dot(diff(points.subnasale, points.brow), axis) > 0 &&
    dot(diff(points.chin, points.subnasale), axis) > 0 &&
    dot(diff(points.nostrilL, points.faceL), cross) > 0 &&
    dot(diff(points.nostrilR, points.nostrilL), cross) > 0 &&
    dot(diff(points.faceR, points.nostrilR), cross) > 0;
}
