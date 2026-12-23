import { motionPlan, animate, launchSite } from './motion.js';
import { assemble } from './assembly.js';
import { buildModel } from '../../core/model.js';
import { objectParts, colorIn } from '../../core/objects.js';

const aliases = {
  bot: 'robot',
  droid: 'robot',
  android: 'robot',
  camper: 'van',
  campervan: 'van',
  automobile: 'car',
  cottage: 'house',
  cup: 'mug',
  headset: 'headphones',
  sphere: 'sphere',
  cuboid: 'box',
  block: 'box',
  brick: 'box',
};
const nouns =
  /\b(robot|bot|android|droid|headphones|headset|camera|campervan|camper|van|automobile|car|rocket|cottage|house|cactus|plant|stool|bench|chair|desk|table|mug|cup|lamp|sphere|ball|block|brick|cube|cuboid|box|cone|cylinder|torus|ring|donut)s?\b/gi;
const counts = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};
const round = (n) => Math.round(n * 1000) / 1000;

// Compose objects independently so counts, local colours and relative positions
// are scoped to the correct noun, including "a red cube on a blue table".
export function localParts(text) {
  const p = text
    .toLowerCase()
    .replace(/\b(?:camper van|camper-van)\b/g, 'campervan')
    .replace(/\b(?:desk|table) lamp\b/g, 'lamp');
  const under = p.split(/\s+(?:under|below|beneath)\s+/);
  if (under.length > 1) return localParts(under.join(' supporting '));
  const stackOrder = p.split(/\s+(?:on top of|on|atop|above|over)\s+/);
  if (stackOrder.length > 1) return localParts(stackOrder.reverse().join(' supporting '));
  const matches = [...p.matchAll(nouns)];
  if (!matches.length || matches.length > 12) return null;
  const parts = [];
  let end = 0,
    right = 0,
    top = 0,
    lastX = 0,
    lastZ = 0,
    depth = 0;
  for (const [i, m] of matches.entries()) {
    const kind = aliases[m[1]] || m[1];
    const before = p.slice(end, m.index);
    end = m.index + m[0].length;
    if (
      i &&
      kind === 'headphones' &&
      /robot|bot|android|droid/.test(matches[0][1]) &&
      !/and|beside|next to/.test(before)
    )
      continue;
    const phrase = i === 0 && kind === 'robot' ? p : before + m[0];
    const quant = before
      .match(/\b(one|two|three|four|five|six|seven|eight|nine|ten|\d+)\b(?!\s*[x×])/g)
      ?.at(-1);
    const count = /\d\s*x\s*\d/.test(before) ? 1 : Math.min(10, Number(quant) || counts[quant] || 1);
    const scale = /\b(tiny|miniature)\b/.test(before)
      ? 0.35
      : /\b(small|little)\b/.test(before)
        ? 0.65
        : /\b(big|huge|large|giant)\b/.test(before)
          ? 1.55
          : 1;
    const dimensions = before.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/);
    const group = objectParts(kind, phrase);
    for (const part of group) part[0] = kind + ' ' + part[0];
    if (dimensions && group.length === 1) {
      const [w, h, d] = dimensions.slice(1).map((n) => Math.max(0.05, Math.min(100, +n)));
      group[0].splice(4, 5, h / 2, 0, w, h, d);
    }
    const width = Math.max(...group.map((a) => Math.abs(a[3]) * 2 + a[6])) * scale;
    const height = Math.max(...group.map((a) => a[4] + a[7] / 2)) * scale;
    const length = Math.max(...group.map((a) => Math.abs(a[5]) * 2 + a[8])) * scale;
    const stack = i && /\bsupporting\b/.test(before);
    const back = i && /behind|in front/.test(before);

    for (let j = 0; j < count; j++) {
      const x =
        stack || back
          ? lastX + (count > 1 ? (j === 0 ? -(count - 1) / 2 : 1) * width : 0)
          : parts.length
            ? right + width * 0.59
            : 0;
      const z = back ? lastZ + (/behind/.test(before) ? 1 : -1) * (depth + length) * 0.56 : 0;
      const y = stack ? top : 0;
      for (const part of group) {
        const a = part.slice();
        for (let k = 3; k <= 8; k++) a[k] = round(a[k] * scale + ([x, y, z][k - 3] || 0));
        if (a[12]) a[12] *= scale;
        parts.push(a);
      }
      right = Math.max(right, x + width / 2);
      lastX = x;
      lastZ = z;
      depth = length;
      if (parts.length > 480) return null;
    }
    top = stack ? top + height : height;
  }
  return parts;
}

// Prefer fast local geometry for requests entirely described by the component
// vocabulary. Unknown nouns must reach the model, even beside familiar ones.
function simpleRequest(text) {
  return text
    .toLowerCase()
    .replace(/#[0-9a-f]{6}/g, '')
    .split(/[^a-z]+/)
    .every(
      (word) =>
        !word ||
        /^(?:please|can|you|i|want|me|create|model|render|build|show|design|generate|draw|make|of|in|d|a|an|the|and|with|my|its|to|wearing|at|on|top|above|below|under|over|atop|front|behind|next|beside|side|by|x|one|two|three|four|five|six|seven|eight|nine|ten|big|huge|large|giant|tiny|miniature|small|little|friendly|cute|glossy|shiny|matte|retro|vintage|classic|modern|toy|cartoon|glowing|potted|coffee|sports|spinning|rotating|spin|rotate|turntable|wooden|black|charcoal|gr[ae]y|silver|white|ivory|cream|red|crimson|orange|yellow|gold|blue|navy|cyan|teal|turquoise|green|lime|purple|violet|pink|brown|shell|body|eyes|accents|trim|wings?|robot|bot|android|droid|headphone|headset|camera|campervan|camper|van|automobile|car|rocket|cottage|house|cactus|plant|stool|bench|chair|desk|table|mug|cup|lamp|sphere|ball|block|brick|cube|cuboid|box|cone|cylinder|torus|ring|donut)s?$/.test(
          word,
        ),
    );
}

export function quickModel(text) {
  return simpleRequest(text) ? localParts(text) : null;
}

export function movingModel(text) {
  if (!motionPlan(text)) return null;
  return quickModel(text.replace(/\b(floating|hovering|bobbing|jumping|bouncing|hopping|driving|flying|rolling|moving across|racing|fast|slowly)\b/gi,''));
}

export function parseParts(reply) {
  const raw = JSON.parse(reply.replace(/^```(?:json)?\s*|\s*```$/gi, ''));
  if (!Array.isArray(raw.parts)) throw Error('Expected a list of parts.');
  if (raw.parts.every((p) => p && typeof p === 'object' && !Array.isArray(p))) {
    const rows = raw.parts.map(({ name, shape, color, size, placement, parent }) => {
      if (!Array.isArray(size) || size.length !== 3 || !size.every(Number.isFinite)) return '';
      const word = (v) =>
        String(v || '')
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '_')
          .slice(0, 40);
      const paint = colorIn(String(color)) || word(color);
      return [word(name), word(shape), paint, ...size, word(placement), word(parent) || 'root'].join(' ');
    });
    return assemble(rows);
  }
  if (
    raw.parts.some(
      (row) => typeof row === 'string' && /\b(?:center|top|sides|bottom|corners)\s+\w+$/i.test(row),
    )
  )
    return assemble(raw.parts);
  const parts = [],
    seen = new Set();
  for (const line of raw.parts.slice(0, 64)) {
    if (typeof line !== 'string') continue;
    const match = line
      .trim()
      .match(
        /^(.{1,48}?)\s+(box|cube|roundbox|sphere|ball|cylinder|cone|torus)\s+(#?[0-9a-f]{6}|[a-z]+)\s+(.+)$/i,
      );
    if (!match) continue;
    const [, label, rawShape, paint, coords] = match;
    const shape = rawShape.toLowerCase().replace('cube', 'box').replace('ball', 'sphere');
    const color = colorIn(paint) || (/^[0-9a-f]{6}$/i.test(paint) ? '#' + paint : null);
    const numbers = coords
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (
      !color ||
      numbers.length < 6 ||
      numbers.length > 9 ||
      numbers.some((v) => !Number.isFinite(v) || Math.abs(v) > 1000) ||
      numbers.slice(3, 6).some((v) => v <= 0)
    )
      continue;
    const key = shape + numbers.join('/');
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push([label.replace(/[^a-z0-9 _-]/gi, ''), shape, color, ...numbers]);
  }
  if (!parts.length || parts.length < raw.parts.length * 0.45)
    throw Error('The model returned invalid or repeated shapes.');
  return parts;
}

const literal = (data) => JSON.stringify(data).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e');
export function compileParts(parts, prompt, format, size) {
  const title = prompt.replace(/\s+/g, ' ').replace(/[<>]/g, '').trim().slice(0, 80) || 'Custom model';
  const name =
    'model-' +
    (title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 36) || 'custom');
  const spin = /\b(spin\w*|turntable|rotat\w*)\b/i.test(prompt);
  const motion = motionPlan(prompt);
  const launch = motion?.mode === 'launch';
  const bounds = launch
    ? motion.station
      ? [
          [-8.4, -6.8, -5],
          [8.4, 10.3, 3],
        ]
      : [
          [-5, -4, -5],
          [5.6, 10, 5],
        ]
    : motion?.mode === 'travel'
      ? [
          [-7, -3, -3],
          [7, 3, 3],
        ]
      : motion
        ? [
            [-3, -3, -3],
            [3, 5.5, 3],
          ]
        : [
            [-0.1, -0.1, -0.1],
            [0.1, 0.1, 0.1],
          ];
  const meta = `name: ${literal(name)}, title: ${literal(title)}, size: ${literal(size)}, duration: ${motion?.period || 8}, still: ${motion ? motion.period * 0.61 : 0},`;
  const turn =
    motion && format === 'worlds'
      ? `(${animate.toString()})(parts,t,${literal(motion)});`
      : spin
        ? 'parts.root.rotation.y = t * Math.PI / 4;'
        : '';
  const data = parts.map(literal).join(',\n      ');
  if (format === 'worlds')
    return `import { defineWorld } from '@any3d/worlds';
export default defineWorld({
  ${meta}
  modelView: true, description: ${literal(title)}, bounds: ${literal(bounds)}, spaceView: ${!!motion?.station},
  build(W) {
    const solids = [
      ${data}
    ];
    ${buildModel.toString()}
    const root = W.group();
    const model = buildModel(W.THREE, solids, W.own);
    const bounds = new W.THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new W.THREE.Vector3());
    bounds.getCenter(model.position).negate();
    root.add(model);
    root.scale.setScalar(6 / Math.max(size.x,size.y,size.z));
    ${
      motion
        ? `const subject=W.group();
    subject.add(root);
    let site,flame;
    ${
      launch
        ? `site=(${launchSite.toString()})(W,${motion.station});
    flame=W.group(0,-3,0,subject);
    flame.name='Exhaust';
    W.cylinder(.72,0,2.8,'#ff6b19',0,-1.4,0,flame);
    W.cylinder(.45,0,1.86,'#fff159',0,-.93,.31,flame);
    flame.scale.setScalar(0);`
        : ''
    }
    return {root:subject,site,flame};`
        : 'return { root };'
    }
  },
  tick({t, parts}) { ${turn} }
});`;

  // The vector and pixel kernels share the same group, box, ball and cyl API.
  const pixel = format === 'pixel';
  const lo = [0, 1, 2].map((k) => Math.min(...parts.map((a) => a[k + 3] - a[k + 6] / 2)));
  const hi = [0, 1, 2].map((k) => Math.max(...parts.map((a) => a[k + 3] + a[k + 6] / 2)));
  const s = (launch ? (pixel ? 1.55 : 2.55) : pixel ? 3.6 : 6) / Math.max(...hi.map((v, i) => v - lo[i]));
  const center = [(hi[0] + lo[0]) / 2, lo[1], (hi[2] + lo[2]) / 2];
  const draw = parts
    .map(([label, kind, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0]) => {
      const xyz = [x, y, z].map((v, i) => round((v - center[i]) * s));
      const args = [literal(c), ...xyz, 'root'].join(',');
      const [a, b, f] = [w, h, d].map((n) => round(n * s));
      const call =
        kind === 'sphere'
          ? `D.ball(${a / 2},${args})`
          : ['cylinder', 'cone', 'torus'].includes(kind)
            ? `D.cyl(${kind === 'cone' ? 0 : a / 2},${a / 2},${kind === 'torus' ? f : b},${args})`
            : `D.box(${a},${b},${f},${args})`;
      const rot = [rx + (kind === 'torus' ? 90 : 0), ry, rz].map((deg) => round((deg * Math.PI) / 180));
      const scale =
        kind === 'sphere'
          ? [1, b / a, f / a]
          : kind === 'cylinder' || kind === 'cone'
            ? [1, 1, f / a]
            : [1, 1, 1];
      return (
        `    part = ${call};` +
        rot.map((n, i) => (n ? ` part.rotation.${'xyz'[i]}=${n};` : '')).join('') +
        scale
          .map((n, i) => (n !== 1 && Number.isFinite(n) ? ` part.scale.${'xyz'[i]}=${round(n)};` : ''))
          .join('')
      );
    })
    .join('\n');
  return `${pixel ? 'Pixel.scene' : 'Any3d.figure'}({
  ${meta}
  solids: ${literal(parts)},
  means: ${literal(title)},
  ${
    pixel
      ? `width:320,height:240, fps:24, camera:{az:30,el:22,height:2.6}, ground: {rx:2.8,rz:2.6,zone(){return 'paving';}},
  build(D){`
      : `theme:'soft',
  build({D,pal}){
    D.slab(7,6,pal.ground,0,0,0,null,{h:.2,r:.6,side:pal.base});`
  }
    const root=D.group(0,0,0);
    root.name=${literal(title)};
    let part;
${draw}
    ${
      launch
        ? `const base=D.group(0,0,0);
    base.name=${motion.station ? "'Space station'" : "'Launch pad'"};
    base.scale.x=base.scale.y=base.scale.z=${pixel ? 0.6 : 1};
    D.cyl(.55,.55,.5,'#b4c8d9',0,.26,0,base);
    ${
      motion.station
        ? `D.cyl(.24,.24,3.4,'#dae2ef',0,.27,0,base).rotation.z=Math.PI/2;
    for(const sign of [-1,1]){
      D.cyl(.38,.38,1.4,'#e7eef3',sign,.27,0,base).rotation.x=Math.PI/2;
      for(let i=0;i<5;i++)D.box(.29,.1,1.6,'#3766da',(1.64+i*.32)*sign,.27,0,base);
    }`
        : "D.cyl(1.5,1.55,.25,'#384568',0,.15,0,base);D.box(.35,2.7,.4,'#d24124',-1.25,1.35,-.5,base);"
    }
    const flame=D.cyl(${pixel ? 0.2 : 0.31},0,${pixel ? 0.6 : 1},'#ff9024',0,${pixel ? -0.3 : -0.5},0,root);
    return {root,flame,hot:[root,base]};`
        : 'return {root,hot:[root]};'
    }
  },
  tick({t,parts}) {
    ${turn}
    ${
      motion
        ? `const u=t/${motion.period}%1,scale=${pixel ? 0.6 : 1};
    ${
      launch
        ? `parts.root.position.y=(.51+u*u*2.85)*scale;
    parts.root.position.x=u*u*1.2*scale;
    parts.root.rotation.z=-u*u*.47;
    parts.flame.scale.y=Math.min(1,u*4);`
        : motion.mode === 'travel'
          ? 'parts.root.position.x=scale*Math.sin(u*6.283);'
          : 'parts.root.position.y=scale*u*(1-u)*3;'
    }`
        : ''
    }
  }
});`;
}

// Style switches preserve the edited assembly. Treat project data as untrusted
// and accept only the primitive fields that can be emitted by this compiler.
export function readAssembly(code) {
  const encoded =
    /const solids = (\[[\s\S]*?\n    \]);/.exec(code)?.[1] || /^  solids: (\[.*\]),$/m.exec(code)?.[1];
  if (!encoded) return null;
  let parts;
  try {
    parts = JSON.parse(encoded);
  } catch {
    return null;
  }
  if (!Array.isArray(parts) || parts.length < 1 || parts.length > 480) return null;
  if (
    !parts.every(
      (a) =>
        Array.isArray(a) &&
        a.length >= 9 &&
        a.length <= 14 &&
        typeof a[0] === 'string' &&
        /^[\w -]{1,64}$/.test(a[0]) &&
        ['roundbox', 'box', 'sphere', 'cylinder', 'cone', 'torus'].includes(a[1]) &&
        typeof a[2] === 'string' &&
        /^#[0-9a-f]{6}$/i.test(a[2]) &&
        a.slice(3, 13).every((v) => Number.isFinite(v) && Math.abs(v) <= 10000) &&
        a.slice(6, 9).every((v) => v > 0) &&
        (a.length < 14 || ['glass', 'glow', 'metal'].includes(a[13])),
    )
  )
    return null;
  return parts;
}
