const median = (values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
const colorDistance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])) / Math.sqrt(3);

export function findHairline(geometry, sampleColor) {
  const { brow, browToChin, halfWidth, axes: { horizontal, vertical } } = geometry;
  const columns = [-0.39, -0.26, -0.13, 0, 0.13, 0.26, 0.39];
  const pointAt = (rise, column) => ({
    x: brow.x + column * halfWidth * horizontal.x - rise * browToChin * vertical.x,
    y: brow.y + column * halfWidth * horizontal.y - rise * browToChin * vertical.y,
  });
  const at = (rise, column) => sampleColor(pointAt(rise, column));
  const skin = columns.map(column => {
    const values = [0.12, 0.16, 0.20, 0.24].map(rise => at(rise, column)).filter(Boolean);
    return values.length === 4 ? [0, 1, 2].map(i => median(values.map(c => c[i]))) : null;
  });

  let best;
  for (let rise = 0.29; rise <= 0.71; rise += 0.012) {
    const strengths = columns.map((column, i) => {
      const inside = at(rise - 0.025, column), outside = at(rise + 0.025, column);
      const above = at(rise + 0.055, column);
      if (!skin[i] || !inside || !outside || !above) return 0;
      const skinDistance = colorDistance(inside, skin[i]);
      const contrast = Math.min(colorDistance(outside, skin[i]), colorDistance(above, skin[i]));
      const edge = colorDistance(outside, inside);
      return skinDistance <= 30 && contrast >= 25 && edge >= 18 ? contrast - skinDistance + edge * 0.35 : 0;
    });
    const agreement = strengths.filter(value => value > 0).length;
    if (agreement < 4 || !strengths.slice(2, 5).some(value => value > 0)) continue;
    const score = median(strengths) + agreement * 4 - 36 * Math.abs(rise - 0.49);
    if (!best || score > best.score) best = { score, point: pointAt(rise, 0) };
  }
  return best?.point ?? null;
}
