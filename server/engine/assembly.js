import { colorIn } from '../../core/objects.js';

// Small models can specify connections more reliably than absolute coordinates.
// Resolve a bounded assembly tree. Each placement references an earlier solid.
export function assemble(rows) {
  const parts = [],
    parents = new Map();
  for (const line of rows.slice(0, 32)) {
    if (typeof line !== 'string') continue;
    const match = line
      .trim()
      .match(
        /^([\w -]{1,42}?)\s+(sphere|ball|cube|box|roundbox|cylinder|cone|torus)\s+([#\w]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+(center|top|bottom|front|back|left|right|sides|corners)\s+([\w-]+)$/i,
      );
    if (!match) continue;
    let [, name, kind, c, width, height, depth, place, parent] = match.map((x) => x.toLowerCase());
    if (parents.has(name)) continue;
    const color =
      colorIn(c) ||
      { chrome: '#9faabd', dark: '#323747', tan: '#d8ad72', beige: '#f3dfb3', wood: '#aa673f' }[c];
    if (typeof color !== 'string') continue;
    kind = kind.replace('cube', 'box').replace('ball', 'sphere');
    let [w, h, d] = [width, height, depth].map(Number);
    if (![w, h, d].every((x) => x > 0 && x <= 500)) continue;
    // A support is a frame, not a single solid. Lay out its legs after resolving the body.
    if (/^tripod(_?stand)?$/.test(name) && parts.length) {
      const [, , , x, y, z, W, H, D] = parts[0];
      const span = Math.max(W, H, D),
        top = y - (parts[0][9] === 90 ? D : H) / 2;
      const hub = [name, 'cylinder', color, x, top, z, span * 0.24, span * 0.12, span * 0.24];
      parents.set(name, hub);
      parts.push(hub);
      for (let i = 0; i < 3; i++) {
        const angle = (i * 2 * Math.PI) / 3,
          dx = Math.sin(angle),
          dz = Math.cos(angle);
        parts.push([
          'tripod leg',
          'cylinder',
          color,
          x + dx * span * 0.19,
          top - span * 0.425,
          z + dz * span * 0.19,
          span * 0.042,
          span * Math.hypot(0.85, 0.38),
          span * 0.042,
          (-Math.atan2(0.38 * dz, 0.85) * 180) / Math.PI,
          0,
          (Math.asin((0.38 * dx) / Math.hypot(0.85, 0.38)) * 180) / Math.PI,
        ]);
        parts.push([
          'tripod foot',
          'sphere',
          '#262933',
          x + dx * span * 0.38,
          top - span * 0.85,
          z + dz * span * 0.38,
          span * 0.06,
          span * 0.06,
          span * 0.06,
        ]);
      }
      continue;
    }
    if (/^corner_?\d+$/.test(name) && parents.has('tripod')) continue;
    const base = parents.get(parent) || parts[0];
    const [, , , X, Y, Z, W, H, D] = base || [null, null, null, 0, 0, 0, 0, 0, 0];
    const put = (x, y, z) => {
      const part = [name, kind, color, x, y, z, w, h, d];
      if (!parents.has(name)) parents.set(name, part);
      parts.push(part);
    };
    if (!base) {
      // Cylindrical instruments described length-first need the long axis
      // aimed at the front. Cylinders in the renderer point up by default.
      const optical =
        kind === 'cylinder' &&
        rows.some((r) => /lens|eyepiece|objective/i.test(r)) &&
        Math.max(w, h, d) > Math.min(w, h, d) * 2;
      if (optical) {
        h = Math.max(w, h, d);
        d = w = Math.min(width, height, depth);
      }
      put(0, 0, 0);
      if (optical) parts[0].push(90);
      continue;
    }
    if (base[9] === 90 && /lens|objective|eyepiece|rim|cap/.test(name)) {
      const rear = /eyepiece/.test(name),
        radius = rear ? W * 0.45 : W * 0.93;
      const front = Z + (rear ? -1 : 1) * H * 0.5;
      parts.push(['retaining ring', 'torus', '#333949', X, Y, front, radius * 1.21, radius * 1.21, W * 0.18]);
      const glass = [name, 'cylinder', color, X, Y, front, radius, W * 0.12, radius, 90];
      parents.set(name, glass);
      parts.push(glass);
      continue;
    }
    if (place === 'center') {
      if (/foot|feet|leg|wheel|base|support|stand|bottom/.test(name)) place = 'bottom';
      else if (/handle|tail|back/.test(name)) place = 'back';
      else if (/head|lid|cap|roof|hat|top/.test(name)) place = 'top';
      else if (/ear|wing|arm|fin/.test(name)) place = 'sides';
      else place = 'front';
    }
    const dx = (W + w) * 0.47,
      dy = (H + h) * 0.47,
      dz = (D + d) * 0.47;
    if (/^(eyes?|pupils?)$/.test(name)) {
      for (const side of [-1, 1]) put(X + side * W * 0.2, Y + H * 0.1, Z + D * 0.445);
    } else if (/^(ears?|horns?)$/.test(name)) {
      for (const side of [-1, 1]) put(X + side * W * 0.35, Y + H * 0.39, Z);
    } else if (place === 'corners') {
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          put(X + a * Math.max(0, W - w) * 0.43, Y - dy, Z + b * Math.max(0, D - d) * 0.43);
    } else if (place === 'sides') {
      for (const side of [-1, 1]) put(X + side * dx, Y, Z);
    } else {
      put(
        X + (place === 'left' ? -dx : place === 'right' ? dx : 0),
        Y + (place === 'top' ? dy : place === 'bottom' ? -dy : 0),
        Z + (place === 'front' ? dz : place === 'back' ? -dz : 0),
      );
    }
  }
  if (!parts.length || parents.size < rows.length * 0.5) throw Error('Not enough distinct parts');
  // Resolve anatomy and contact points that small models frequently omit.
  const face = parts.find(([n]) => /beak|nose|snout|eyes?$/.test(n));
  const body = parts.find(([n]) => /torso|body|belly|chest/.test(n));
  if (face && body) {
    const [, , color, x, y, z, w, h, d] = body;
    const coat = parts.find(([n]) => /^(wings?|arms?|flippers?)$/.test(n))?.[2] || color;
    const head = parts.find(([n]) => /head|face/.test(n)) || [
      'head',
      'sphere',
      coat,
      x,
      y + h * 0.52,
      z,
      w * 0.76,
      h * 0.65,
      d,
    ];
    if (!parts.includes(head)) parts.push(head);
    const [, , , hx, hy, hz, hw, hh, hd] = head;
    if (!parts.some(([n]) => /eyes?|pupil/.test(n))) {
      for (const sign of [-1, 1]) {
        parts.push([
          'eye',
          'sphere',
          '#fafafa',
          hx + sign * hw * 0.19,
          hy + hh * 0.08,
          hz + hd * 0.445,
          hw * 0.205,
          hw * 0.227,
          hw * 0.133,
        ]);
        parts.push([
          'pupil',
          'sphere',
          '#14161a',
          hx + sign * hw * 0.19,
          hy + hh * 0.08,
          hz + hd * 0.503,
          hw * 0.103,
          hw * 0.125,
          hw * 0.067,
        ]);
      }
    }
    for (const a of parts.filter(([n]) => /beak|nose|snout/.test(n))) {
      a.splice(3, 3, hx, hy - hh * 0.115, hz + hd * 0.48);
      if (/beak/.test(a[0]))
        a.splice(1, 9, 'cone', a[2], a[3], a[4], a[5], hw * 0.34, hd * 0.43, hh * 0.24, 90);
    }
    const foot = parts.find(([n]) => /foot|feet|paws?/.test(n));
    if (foot && parts.filter((a) => a[0] === foot[0]).length === 1) {
      foot.splice(3, 3, x - w * 0.23, y - h * 0.47, z + d * 0.13);
      parts.push([...foot.slice(0, 3), x + w * 0.23, ...foot.slice(4)]);
    }
    if (parts.some(([n]) => /beak/.test(n))) {
      const wings = parts.filter(([n]) => /wing|flipper/.test(n));
      if (wings.length === 2)
        wings.forEach((wing, i) => {
          const sign = i ? 1 : -1;
          wing.splice(
            1,
            wing.length - 1,
            'sphere',
            wing[2],
            x + sign * w * 0.52,
            y,
            z,
            w * 0.25,
            h * 0.72,
            d * 0.57,
            0,
            0,
            sign * 19,
          );
        });
      for (const paw of parts.filter(([n]) => /foot|feet/.test(n))) {
        paw.splice(5, 4, z + d * 0.24, w * 0.35, h * 0.15, d * 0.62);
      }
    }
    if (body[0] === 'belly' && coat !== color) {
      parts.push(['back', 'sphere', coat, x, y, z - d * 0.22, w * 1.1, h * 1.04, d * 1.28]);
    }
  }
  return parts;
}
