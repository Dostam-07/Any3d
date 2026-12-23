import { colorIn } from '../../core/objects.js';
import { localParts } from './parts.js';

// Keep manual code edits outside the declarative array intact. Never evaluate
// a shared or edited program to recover its data.
export function editParts(code, instruction) {
  const section = /const solids = (\[[\s\S]*?\n    \]);/.exec(code);
  if (!section) return null;
  let solids;
  try {
    solids = JSON.parse(section[1]);
  } catch {
    return null;
  }
  if (
    !Array.isArray(solids) ||
    !solids.every(
      (p) =>
        Array.isArray(p) && typeof p[0] === 'string' && p.length >= 9 && p.slice(3, 9).every(Number.isFinite),
    )
  )
    return null;
  const text = instruction.toLowerCase();
  const color = colorIn(text);
  const words = text.split(/[^a-z]+/).map((w) => w.replace(/s$/, ''));
  const targets = solids.filter(([name]) =>
    name
      .toLowerCase()
      .split(/\s+/)
      .some((w) => words.includes(w.replace(/s$/, ''))),
  );
  let summary;
  if (/^(add|insert|place|put|include)\b/.test(text)) {
    const extra = localParts(text);
    if (!extra || !solids.length || extra.length + solids.length > 480) return null;
    const edge = Math.max(...solids.map((a) => a[3] + a[6] / 2));
    const left = Math.min(...extra.map((a) => a[3] - a[6] / 2));
    const bottom = Math.min(...solids.map((a) => a[4] - a[7] / 2));
    for (const a of extra) {
      a[3] += edge - left + 0.35;
      a[4] += bottom;
    }
    solids.push(...extra);
    summary = 'Added ' + text.replace(/^\w+\s+/, '') + '.';
  } else if (/^(remove|delete|hide)\b/.test(text)) {
    if (!targets.length || targets.length === solids.length) return null;
    solids = solids.filter((a) => !targets.includes(a));
    summary = 'Removed ' + targets.length + ' matching parts.';
  } else if (color && /\b(make|color|paint|recolor|change|turn|set)\b/.test(text)) {
    if (!targets.length && !/\b(it|everything|model|whole|all|entire|color)\b/.test(text)) return null;
    const selection = targets.length ? targets : solids;
    for (const part of selection) part[2] = color;
    summary = 'Recolored ' + selection.length + ' parts.';
  } else if (/\b(spin|rotate|turntable|spinning)\b/.test(text)) {
    if(code.includes("function animate("))return null;
    const updated = code.replace(
      /tick\(\{t, parts\}\) \{[^}]*\}/,
      /stop|pause/.test(text)
        ? 'tick({t, parts}) {  }'
        : 'tick({t, parts}) { parts.root.rotation.y = t * Math.PI / 4; }',
    );
    return updated !== code
      ? {
          code: updated,
          changed: true,
          summary: /stop|pause/.test(text) ? 'Stopped rotation.' : 'Started a turntable rotation.',
        }
      : null;
  } else return null;
  const body = solids.map((p) => JSON.stringify(p).replaceAll('<', '\\u003c')).join(',\n      ');
  const updated = code.replace(section[0], () => `const solids = [\n      ${body}\n    ];`);
  return updated !== code ? { code: updated, summary, changed: true } : null;
}
