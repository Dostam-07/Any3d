// Parametric components for fast local generation. Positions are in object space.
export const colors = {
  black: '#202330',
  charcoal: '#303544',
  gray: '#9499a8',
  grey: '#9499a8',
  silver: '#b9c5d3',
  white: '#f1f4fb',
  ivory: '#fff1d5',
  cream: '#ffeace',
  red: '#e93832',
  crimson: '#ae1239',
  orange: '#ff7216',
  yellow: '#ffc225',
  gold: '#e6a835',
  blue: '#267cf7',
  navy: '#202d61',
  cyan: '#12dfff',
  teal: '#0a9994',
  turquoise: '#1bdacb',
  green: '#35b76b',
  lime: '#aff735',
  purple: '#8459f5',
  violet: '#a06bff',
  pink: '#ff76b2',
  brown: '#985334',
  wooden: '#b47646', brass:'#d8a04a',bronze:'#b2733c',copper:'#b96947',steel:'#aabac7',metal:'#8896a6',glass:'#a2d1f2',beige:'#e4d3b2',tan:'#c69f73',maroon:'#812339',magenta:'#d444d5',lavender:'#b79ae3',
};
export function colorIn(text) {
  return (
    text.toLowerCase().match(/#[a-f0-9]{6}\b/)?.[0] ||
    text
      .toLowerCase()
      .split(/[^a-z]+/)
      .map((c) => (Object.hasOwn(colors, c) ? colors[c] : null))
      .find(Boolean)
  );
}

export function objectParts(kind, text = '') {
  const parts = [];
  const add = (...args) => parts.push(args);
  const box = (n, c, ...p) => add(n, 'roundbox', c, ...p);
  const ball = (n, c, ...p) => add(n, 'sphere', c, ...p);
  const cyl = (n, c, ...p) => add(n, 'cylinder', c, ...p);
  const ring = (n, c, ...p) => add(n, 'torus', c, ...p);
  const sides = [-1, 1];
  const ink = '#1c2029',
    steel = '#7d8796',
    black = '#090d16',
    white = '#f1f4fa',
    blue = '#65dcff';
  const paint = colorIn(text);
  const shade = (name, fallback) =>
    colorIn(
      text.match(new RegExp('(?:#[a-f0-9]{6}|[a-z]+) (?:glowing |glossy )?(?:' + name + ')\\b', 'i'))?.[0] ||
        '',
    ) || fallback;

  if (kind === 'robot') {
    const shell = shade('shell|body|robot|droid|bot', paint || white);
    const trim = shade('headphones|accents|ears|trim', '#ff6709');
    const led = shade('eyes', '#00dafa');
    const metal = '#434954';
    // Helmet, inset screen and softly lit eyes
    box('helmet', shell, 0, 3.62, 0, 3.38, 2.32, 2.34, 0, 0, 0, 0.79);
    box('visor seal', metal, 0, 3.61, 0.926, 2.98, 1.9, 0.58, 0, 0, 0, 0.29);
    box('visor', black, 0, 3.61, 0.988, 2.91, 1.83, 0.61, 0, 0, 0, 0.305, 'glass');
    for (const s of sides) {
      const x = s * 0.63;
      box('eye bezel', '#073e52', x, 3.62, 1.293, 0.307, 0.659, 0.074, 0, 0, 0, 0.035);
      box('eye', led, x, 3.63, 1.313, 0.234, 0.573, 0.082, 0, 0, 0, 0.04, 'glow');
      for (const [offset, r, length, c] of [
        [1.58, 1.41, 0.32, metal],
        [1.75, 1.28, 0.32, trim],
        [1.92, 1.08, 0.08, trim],
        [1.975, 0.76, 0.05, ink],
        [2.012, 0.57, 0.06, metal],
        [2.05, 0.31, 0.02, trim],
      ])
        cyl('headphone', c, s * offset, 3.57, -0.05, r, length, r, 0, 0, 90);
      for (let j = -1; j <= 1; j++) box('vent', metal, s * 1.675, 4.14, j * 0.14 - 0.15, 0.048, 0.19, 0.064);
      // Upper and lower limbs with articulated cuffs and fingers
      ball('shoulder', ink, s * 1.02, 2.01, 0, 0.67, 0.7, 0.7);
      box('arm', shell, s * 1.285, 1.69, 0, 0.69, 0.99, 0.79, 0, 0, s * 18, 0.32);
      cyl('arm stripe', trim, s * 1.39, 1.39, 0, 0.69, 0.19, 0.78, 0, 0, s * 18);
      cyl('wrist', metal, s * 1.45, 1.18, 0, 0.47, 0.34, 0.47, 0, 0, s * 18);
      ball('palm', ink, s * 1.48, 0.995, 0, 0.59, 0.49, 0.63);
      for (let j = -1; j <= 1; j++)
        box('finger', metal, s * 1.51, 0.823, j * 0.185, 0.32, 0.33, 0.16, 0, 0, s * -15);
      ball('thumb', metal, s * 1.26, 0.976, 0.21, 0.24, 0.32, 0.28);
      cyl('hip', metal, s * 0.535, 0.824, 0, 0.63, 0.54, 0.64);
      cyl('knee', trim, s * 0.535, 0.69, 0, 0.69, 0.14, 0.72);
      box('sole', ink, s * 0.565, 0.15, 0.14, 1.01, 0.284, 1.38, 0, 0, 0, 0.137);
      box('boot', shell, s * 0.565, 0.398, 0.15, 1.041, 0.566, 1.41, 0, 0, 0, 0.27);
      box('boot trim', trim, s * 0.565, 0.32, 0.857, 0.43, 0.081, 0.022);
    }
    cyl('antenna socket', metal, 0, 4.81, -0.22, 0.45, 0.145, 0.45);
    cyl('antenna', steel, 0, 5.177, -0.22, 0.11, 0.76, 0.11);
    ball('beacon', trim, 0, 5.59, -0.22, 0.43, 0.43, 0.43, 0, 0, 0, 0, 'glass');
    cyl('neck', ink, 0, 2.46, 0, 1.17, 0.48, 1.17);
    box('body', shell, 0, 1.716, 0, 2.119, 1.487, 1.55, 0, 0, 0, 0.52);
    box('underbody', metal, 0, 1.072, 0, 1.61, 0.337, 1.205);
    box('chest panel', ink, 0, 1.807, 0.776, 1.155, 0.644, 0.117, 0, 0, 0, 0.058);
    for (let j = -1; j <= 1; j++)
      box('charge', j === 1 ? trim : led, j * 0.258, 1.807, 0.842, 0.173, 0.294, 0.027, 0, 0, 0, 0, 'glow');
    for (let j = -1; j <= 1; j++) box('speaker', steel, j * 0.13, 1.292, 0.763, 0.064, 0.134, 0.034);
    box('battery', metal, 0, 1.804, -0.865, 1.26, 1.075, 0.456);
    if (/\bwings?\b/.test(text))
      for (const s of sides) box('wing', trim, s * 1.89, 2, -0.97, 3, 0.75, 0.27, 0, 0, s * 28);
  } else if (kind === 'camera') {
    const c = paint || '#ffb433';
    box('case', c, 0, 1.45, 0, 4.6, 2.85, 1.6, 0, 0, 0, 0.32);
    box('top', white, 0, 2.54, 0, 4.62, 0.68, 1.62);
    box('viewfinder', ink, 0.94, 2.57, 0.83, 0.84, 0.41, 0.12);
    box('flash', white, -1.56, 2.51, 0.83, 0.92, 0.36, 0.15);
    cyl('shutter', '#ec4a33', -1.53, 2.96, 0, 0.59, 0.23, 0.59);
    for (const [i, r] of [2.34, 2.08, 1.84, 1.53, 1.32, 0.97, 0.74].entries())
      cyl(
        'lens',
        [steel, ink, black, steel, ink, '#25415d', black][i],
        0.24,
        1.29,
        0.85 + 0.17 * i,
        r,
        0.21,
        r,
        90,
        0,
        0,
        0,
        'glass',
      );
    ball('reflection', blue, 0.04, 1.53, 1.991, 0.22, 0.22, 0.035);
    for (let i = 0; i < 4; i++) box('grip', ink, -1.72, 0.65 + i * 0.27, 0.82, 0.48, 0.09, 0.06);
  } else if (kind === 'rocket') {
    const c = paint || '#fb5039';
    ball('hull', white, 0, 2.77, 0, 2.56, 4.81, 2.56);
    add('nose', 'cone', c, 0, 5.03, 0, 1.94, 1.58, 1.94);
    cyl('band', c, 0, 4.25, 0, 2.01, 0.18, 2.01);
    for (const s of sides) ball('fin', c, s * 1.21, 1.23, 0, 0.892, 2.44, 0.59, 0, 0, s * 23);
    cyl('engine', ink, 0, 0.506, 0, 1.48, 0.67, 1.48);
    cyl('exhaust', steel, 0, 0.252, 0, 1.68, 0.32, 1.68);
    cyl('porthole', ink, 0, 3.07, 1.211, 1.21, 0.24, 1.21, 90);
    cyl('window', blue, 0, 3.07, 1.347, 0.94, 0.19, 0.94, 90, 0, 0, 0, 'glass');
    ring('rim', white, 0, 3.07, 1.45, 1.08, 1.08, 0.133);
  } else if (kind === 'house') {
    const c = paint || '#db5f38';
    box('foundation', '#69a971', 0, 0.21, 0, 5.4, 0.42, 4.24);
    box('cottage', '#ffe1ad', 0, 1.66, 0, 3.51, 2.51, 2.92);
    for (const s of sides) {
      box('roof', c, s * 1.016, 3.29, 0, 2.66, 0.277, 3.68, 0, 0, -s * 32);
      box('frame', '#885238', s * 1.088, 1.73, 1.486, 0.84, 0.99, 0.12);
      box('window', blue, s * 1.088, 1.73, 1.565, 0.655, 0.82, 0.1);
      box('mullion', white, s * 1.088, 1.73, 1.63, 0.073, 0.82, 0.1);

      ball('bush', '#238256', s * 1.77, 0.693, 1.52, 1.15, 0.99, 0.86);
    }
    box('beam', '#b1714a', 0, 2.88, 0, 3.71, 0.28, 3.15);
    for (let i = 0; i < 8; i++) box('gable', '#ffe1ad', 0, 2.97 + i * 0.108, 0, 3.06 - i * 0.37, 0.128, 2.92);
    box('door', '#814835', 0, 1.301, 1.49, 0.845, 1.81, 0.124);
    ball('knob', '#ffba34', 0.24, 1.27, 1.58, 0.13, 0.13, 0.13);
    box('chimney', '#844232', 1.214, 3.71, -0.58, 0.577, 1.35, 0.598);
  } else if (kind === 'car' || kind === 'van') {
    const c = paint || '#f69923',
      van = kind === 'van';
    box('body', c, 0, 1.139, 0, 5.52, 1.29, 2.53, 0, 0, 0, 0.45);
    box(
      'cabin',
      van ? white : c,
      -0.176,
      van ? 2.11 : 1.89,
      0,
      van ? 5.13 : 3.11,
      van ? 1.69 : 1.22,
      2.28,
      0,
      0,
      0,
      0.484,
    );
    for (const s of sides) {
      for (const t of sides) {
        cyl('tyre', ink, s * 1.68, 0.666, t * 1.11, 1.33, 0.523, 1.33, 90);
        cyl('hub', white, s * 1.68, 0.666, t * 1.4, 0.818, 0.084, 0.818, 90);
        cyl('axle', steel, s * 1.68, 0.666, t * 1.46, 0.432, 0.124, 0.432, 90);
        box(
          'window',
          '#294159',
          s * (van ? 1.176 : 0.658) - 0.166,
          van ? 2.2 : 2,
          t * 1.11,
          van ? 2.14 : 1.141,
          van ? 0.891 : 0.611,
          0.101,
        );
      }
      box(
        'windshield',
        '#294159',
        s * (van ? 2.533 : 1.54) - 0.176,
        van ? 2.2 : 2,
        0,
        0.1,
        van ? 0.854 : 0.568,
        1.74,
      );
      cyl('headlamp', '#fff7b1', 2.735, 1.238, s * 0.72, 0.428, 0.127, 0.428, 0, 90);
      box('bumper', steel, s * 2.719, 0.79, 0, 0.225, 0.263, 2.44);
    }
    box('grille', ink, 2.76, 1.192, 0, 0.08, 0.31, 0.671);
  } else if (kind === 'plant' || kind === 'cactus') {
    const c = paint || '#39ad74';
    cyl('pot', '#dd7146', 0, 0.812, 0, 2.25, 1.61, 2.25);
    cyl('rim', '#ff9d69', 0, 1.543, 0, 2.578, 0.345, 2.578);
    cyl('soil', '#562f24', 0, 1.733, 0, 2.125, 0.092, 2.125);
    if (kind === 'cactus') {
      box('stem', c, 0, 3.018, 0, 1.11, 3.18, 1.11, 0, 0, 0, 0.55);
      for (const s of sides) {
        box('arm', c, s * 0.884, 2.916 + s * 0.37, 0, 1.465, 0.682, 0.708);
        box('tip', c, s * 1.327, 3.251 + s * 0.37, 0, 0.689, 1.325, 0.691, 0, 0, 0, 0.34);
      }
      for (let i = 0; i < 7; i++)
        ball('petal', '#ff4c86', 0.3 + 0.33 * Math.cos(i), 4.62, 0.24 + 0.33 * Math.sin(i), 0.37, 0.47, 0.37);
      ball('pollen', '#ffb729', 0.3, 4.763, 0.24, 0.41, 0.43, 0.41);
    } else
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4,
          r = i / 13;
        ball(
          'leaf',
          i % 2 ? c : '#2d8859',
          Math.cos(a) * r * 1.32,
          3.05 - r,
          Math.sin(a) * r * 1.32,
          0.87,
          3 - r,
          0.55,
          0,
          (-a * 180) / Math.PI,
          -r * 68,
        );
      }
  } else if (['chair', 'table', 'stool', 'desk', 'bench'].includes(kind)) {
    const c = paint || '#b17140',
      w = kind === 'chair' || kind === 'stool' ? 2.56 : 4.68;
    box('top', c, 0, 2.2, 0, w, 0.34, 2.52);
    for (const x of sides)
      for (const z of sides) box('leg', c, x * (w / 2 - 0.19), 1.032, z * 1.056, 0.274, 2.074, 0.274);
    if (kind === 'chair' || kind === 'bench') {
      for (const s of sides) box('post', c, s * (w / 2 - 0.19), 3.326, -1.056, 0.271, 2.42, 0.281);
      for (let i = 0; i < 3; i++) box('slat', c, 0, 3.205 + i * 0.488, -1.056, w, 0.337, 0.248);
    }
  } else if (kind === 'mug') {
    const c = paint || '#f16d4c';
    cyl('cup', c, 0, 1.423, 0, 2.79, 2.83, 2.79);
    cyl('coffee', '#512f24', 0, 2.847, 0, 2.48, 0.02, 2.48);
    ring('handle', c, 1.538, 1.537, 0, 1.661, 1.87, 0.326);
  } else if (kind === 'lamp') {
    const c = paint || '#feb735';
    cyl('base', ink, 0, 0.13, 0, 2.22, 0.26, 2.22);
    cyl('stem', steel, 0, 1.729, 0, 0.191, 3.32, 0.191);
    ball('bulb', '#ffefaf', 0, 3.251, 0, 0.876, 1, 0.876);
    add('shade', 'cone', c, 0, 3.895, 0, 3.19, 1.528, 3.19);
  } else if (kind === 'headphones') {
    const c = paint || '#a078fe';
    for (let i = 0; i <= 22; i++) {
      const a = (i * Math.PI) / 22;
      box(
        'band',
        c,
        1.94 * Math.cos(a),
        2.219 + 1.94 * Math.sin(a),
        0,
        0.385,
        0.412,
        0.77,
        0,
        0,
        (i * 180) / 22,
      );
    }
    for (const s of sides) {
      box('pad', ink, s * 1.45, 1.326, 0, 0.787, 2.37, 1.817, 0, 0, 0, 0.359);
      box('earcup', c, s * 1.922, 1.334, 0, 0.629, 2.272, 1.723, 0, 0, 0, 0.31);
      cyl('cap', steel, s * 2.241, 1.361, 0, 1.23, 0.113, 1.23, 0, 0, 90);
    }
  } else {
    const shape =
      { cube: 'box', ball: 'sphere', ring: 'torus', donut: 'torus', pyramid: 'cone' }[kind] || kind;
    add(kind, shape, paint || '#8071f7', 0, 1.5, 0, 3, 3, shape === 'torus' ? 0.54 : 3);
  }
  return parts;
}
