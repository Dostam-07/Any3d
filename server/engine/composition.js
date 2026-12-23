// Generate unfamiliar objects separately, so that a model cannot omit the
// second subject or attach it to the first like another mechanical component.
const relation =
  /\s+(beside|next to|to the left of|to the right of|behind|in front of|on top of|under|above|below)\s+/i;
export function splitComposition(text) {
  const tokens = text.split(relation);
  if (tokens.length < 3 || tokens.length > 7) return null;
  return tokens
    .filter((_, i) => i % 2 === 0)
    .map((subject, i) => ({
      subject: subject.trim(),
      relation: tokens[2 * i - 1]?.toLowerCase(),
    }));
}

function bounds(group) {
  const min = [Infinity, Infinity, Infinity],
    max = min.map(() => -Infinity);
  for (const part of group) {
    const [a, b, c] = [9, 10, 11].map((i) => ((part[i] || 0) * Math.PI) / 180);
    const [x, y, z] = [a, b, c].map(Math.cos),
      [u, v, w] = [a, b, c].map(Math.sin);
    const matrix = [
      [y * z, -y * w, v],
      [x * w + u * v * z, x * z - u * v * w, -u * y],
      [u * w - x * v * z, u * z + x * v * w, x * y],
    ];
    for (let i = 0; i < 3; i++) {
      const radius = matrix[i].reduce((sum, entry, k) => sum + Math.abs(entry) * part[6 + k] * 0.5, 0);
      min[i] = Math.min(min[i], part[i + 3] - radius);
      max[i] = Math.max(max[i], part[i + 3] + radius);
    }
  }
  return { min, max };
}

export function placeObjects(objects) {
  const scene = [];
  let last;
  for (const { parts, relation, subject } of objects) {
    const { min, max } = bounds(parts);
    const width = max.map((v, i) => v - min[i]);
    const desired = /\b(tiny|miniature)\b/i.test(subject)
      ? 1.25
      : /\b(small|little)\b/i.test(subject)
        ? 2.5
        : /\b(large|huge|giant)\b/i.test(subject)
          ? 8
          : 5;
    const scale = desired / Math.max(...width);
    const offset = min.map((v, i) => -(i === 1 ? v : (max[i] + v) / 2) * scale);
    if (last) {
      const back = relation === 'in front of';
      if (['above', 'on top of'].includes(relation)) {
        // First subject goes on top of the second one.
        const rise = width[1] * scale + (relation === 'above' ? 0.55 : 0);
        for (const part of scene) part[4] += rise;
        for (const i of [0, 2]) offset[i] += (last.min[i] + last.max[i]) / 2;
      } else if (['under', 'below'].includes(relation)) {
        offset[1] += last.max[1];
        for (const i of [0, 2]) offset[i] += (last.min[i] + last.max[i]) / 2;
      } else if (back || relation === 'behind') {
        offset[2] += back
          ? last.min[2] - (width[2] * scale) / 2 - 0.4
          : last.max[2] + (width[2] * scale) / 2 + 0.4;
        offset[0] += (last.min[0] + last.max[0]) / 2;
      } else {
        const left = relation === 'to the right of';
        offset[0] += left
          ? last.min[0] - (width[0] * scale) / 2 - 0.5
          : last.max[0] + (width[0] * scale) / 2 + 0.5;
      }
    }
    const placed = parts.map((row) => {
      const part = row.slice();
      for (let i = 0; i < 6; i++) part[i + 3] = part[i + 3] * scale + (offset[i] || 0);
      if (part[12]) part[12] *= scale;
      return part;
    });
    last = bounds(placed);
    scene.push(...placed);
  }
  if (scene.length > 480) throw Error('Too many parts to combine in one scene.');
  return scene;
}
