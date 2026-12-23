// Motion is independent of the mesh generator. Both generated and local
// geometry can travel relative to an anchored environment.
export function motionPlan(text) {
  const rocket = /\b(rocket|spaceship|space shuttle|spacecraft|starship)\b/i.test(text);
  const station = /\b(space\s*station|orbital station|ISS)\b/i.test(text);
  const launch =
    /\b(launch\w*|blast\w*|lift\s*off|taking off|take off|fir(?:e|ing)|ascend\w*|leav\w*|into space|to (?:the )?orbit)\b/i.test(
      text,
    );
  const mode =
    rocket && (launch || station || /\b(fly\w*|rising|orbit\w*|soar\w*)\b/i.test(text))
      ? 'launch'
      : /\b(jump\w*|bounc\w*|hopping)\b/i.test(text)
        ? 'bounce'
        : /\b(floating|hover\w*|bobbing)\b/i.test(text)
          ? 'float'
          : /\b(driv\w*|flying|rolling|moving across|racing)\b/i.test(text)
            ? 'travel'
            : '';
  if (!mode) return null;
  return {
    mode,
    station,
    period: /\b(fast|quick\w*)\b/i.test(text)
      ? 3
      : /\bslow\w*\b/i.test(text)
        ? 10
        : mode === 'bounce'
          ? 1.6
          : 6,
  };
}

// Shared by all three renderers. The subject is centered and six units across.
export function animate(parts, t, plan) {
  const { root, flame } = parts;
  const phase = (t / plan.period) % 1;
  const angle = phase * 2 * Math.PI;
  if (plan.mode === 'launch') {
    const u = Math.min(1, Math.max(0, (phase - 0.08) / 0.92)),
      lift = u * u;
    root.position.y = lift * 7;
    root.position.x = lift * lift * (plan.station ? 4.4 : 2.8);
    root.rotation.z = -lift * 0.65;
    // Fade the vehicle out at the loop seam and ease back onto the pad.
    const visible = Math.min(1, phase * 24, (1 - phase) * 16);
    root.scale.setScalar(visible);
    const power = Math.min(1, lift * 12);
    if (flame) flame.scale.set(power, power * (0.91 + 0.09 * Math.sin(45 * t)), power);
  } else if (plan.mode === 'travel') {
    root.position.x = 4 * Math.sin(angle);
    root.rotation.y = 0.42 * Math.cos(angle);
  } else if (plan.mode === 'float') {
    root.position.y = 0.6 * Math.sin(angle);
    root.rotation.z = 0.08 * Math.sin(angle);
  } else root.position.y = 10 * phase * (1 - phase);
}

export function launchSite(W, station) {
  const { group, box, ball, cylinder } = W;
  const steel = '#aebed3',
    navy = '#243751',
    ice = '#eff6ff',
    gold = '#ffad39';
  const base = group(0, -3, 0);
  base.name = station ? 'Space station' : 'Launch pad';
  if (station) {
    cylinder(1.05, 0.32, navy, 0, -0.16, 0, base);
    cylinder(0.88, 1.6, ice, 0, -1.09, 0, base);
    cylinder(0.97, 0.22, gold, 0, -0.52, 0, base);
    cylinder(0.97, 0.22, navy, 0, -1.78, 0, base);
    cylinder(0.8, 7.2, steel, 0, -2.12, 0, base).rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) {
      for (const x of [0.98, 2.4, 3.4])
        cylinder(0.86, 0.18, navy, x * s, -2.12, 0, base).rotation.z = Math.PI / 2;
      cylinder(1.05, 3.3, ice, 2 * s, -2.12, 0, base).rotation.x = Math.PI / 2;
      for (const z of [-1.68, 1.68]) {
        cylinder(0.99, 0.16, navy, 2 * s, -2.12, z, base).rotation.x = Math.PI / 2;
        cylinder(0.64, 0.22, '#27ceff', 2 * s, -2.12, z, base).rotation.x = Math.PI / 2;
      }
      box(5, 0.22, 0.25, gold, 5.6 * s, -2.12, 0, base);
      for (const offset of [-1, 1]) {
        const panel = group(5.98 * s, -2.12, offset * 1.6, base);
        panel.rotation.x = 0.45;
        box(4.6, 0.12, 2.96, steel, 0, 0, 0, panel);
        for (let i = 0; i < 8; i++)
          for (let j = 0; j < 5; j++)
            box(
              0.52,
              0.033,
              0.52,
              i % 2 ? '#285acc' : '#3445a6',
              0.56 * (i - 3.5),
              0.078,
              0.57 * (j - 2),
              panel,
            );
      }
    }
    const earth = group(-6, 8, -4);
    earth.name = 'Earth';
    ball(2.25, '#3289ff', 0, 0, 0, earth);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      const cloud = ball(1, i % 3 ? '#44c695' : ice, Math.sin(a) * 1.24, Math.cos(a) * 1.2, 1.79, earth);
      cloud.scale.set(0.84, 0.42, 0.31);
      cloud.rotation.z = a;
    }
    for (let i = 0; i < 48; i++)
      ball(0.025 + (i % 4) * 0.01, ice, ((i * 7.83) % 16) - 8, ((i * 5.42) % 13) - 4, -5);
  } else {
    cylinder(5, 0.52, navy, 0, -0.75, 0, base, 32);
    cylinder(4.9, 0.14, steel, 0, -0.44, 0, base, 32);
    cylinder(2.4, 0.37, navy, 0, -0.185, 0, base);
    W.ring(2.07, gold, 0, 0, 0, base, 0.075);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      cylinder(0.115, 0.12, gold, 3.92 * Math.cos(a), -0.31, 3.92 * Math.sin(a), base);
    }
    const tower = group(-2.9, -0.38, -1.1, base);
    for (const x of [-0.58, 0.58])
      for (const z of [-0.58, 0.58]) box(0.14, 7, 0.14, '#ef5235', x, 3.5, z, tower);
    for (let i = 0; i < 6; i++) {
      box(1.35, 0.14, 1.35, steel, 0, 1.15 * i, 0, tower);
      for (const z of [-0.56, 0.56])
        box(0.1, 1.63, 0.1, ice, 0, 1.15 * i + 0.57, z, tower).rotation.z = i % 2 ? 0.78 : -0.78;
    }
    box(1.55, 0.38, 1.55, navy, 0, 7, 0, tower);
    box(2.2, 0.26, 0.38, gold, 1, 5.7, 0, tower);
  }
  return base;
}
