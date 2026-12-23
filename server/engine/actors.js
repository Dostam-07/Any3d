import { colorIn } from '../../core/objects.js';

// A prompt can describe a group, an action, props and a location independently.
// This path uses the articulated rig instead of asking for a bag of limbs.
export function actorPlan(text) {
  if (
    !/\b(person|people|man|men|woman|women|boy|girl|kid|child|children|runner|dancer|jogger|friends?|human)s?\b/i.test(
      text,
    )
  )
    return;
  const actions = [
    ...text
      .toLowerCase()
      .matchAll(
        /\b(walk|jog|run|jump|dance|danc|wav|clap|stand|throw|pass|kick|bounce|bounc|dribbl)(?:n|p)?(?:e|ing|s)?\b/g,
      ),
  ].map((m) => m[1]);
  if (/\b(playing|on a|on the|holding|reading|carrying|chasing|together with|inside|around a)\b/i.test(text))
    return;
  if (
    !actions.length ||
    /\b(tennis|badminton|riding|racket|guitar|piano|table|bicycle|bike|car|horse|dog|cat|boat|flying|cooking|skating|skateboard|swimming)\b/i.test(
      text,
    )
  )
    return;
  const ball = /\b(ball|football|basketball|soccer|volleyball)\b/i.test(text);
  if (actions.some((a) => ['throw', 'pass', 'kick', 'bounce', 'bounc', 'dribbl'].includes(a)) && !ball)
    return;
  const count = text.match(/\b(one|two|three|four|five|six|[1-6])\b/i)?.[0].toLowerCase();
  const n = Number(count) || ['', 'one', 'two', 'three', 'four', 'five', 'six'].indexOf(count);
  if (ball && n === 1 && actions.includes('kick')) return;
  return {
    count:
      n > 0
        ? n
        : /\b(people|friends|men|women|boys|girls|kids|children|runners|dancers|pair|group)\b/i.test(text)
          ? 2
          : 1,
    moving: actions.some((a) => ['walk', 'jog', 'run'].includes(a)),
    run: actions.some((a) => a === 'jog' || a === 'run'),
    dance: actions.includes('danc') || actions.includes('dance'),
    jump: actions.includes('jump'),
    wave: actions.includes('wav'),
    clap: actions.includes('clap'),
    ball,
    kick: actions.includes('kick'),
    bounce: actions.some((a) => a.startsWith('bounc') || a === 'dribbl'),
    outdoor: /\b(outdoors?|park|garden|trees?|outside|grass|forest)\b/i.test(text),
    color: colorIn(text),
    period: /\b(slow|slowly)\b/i.test(text) ? 12 : 8,
  };
}

function actors(W, plan) {
  const { count, moving, run, dance, wave, clap, jump, ball, kick, bounce, outdoor, period } = plan;
  const width = moving ? 8 : Math.max(4, count * (ball ? 3 : 1.65) + 1),
    depth = moving ? count * 1.4 + 2.5 : 4;
  W.box(width, 0.24, depth, '#19283b', 0, -0.18, 0);
  W.box(width, 0.065, depth, outdoor ? '#79b969' : '#526380', 0, -0.033, 0);
  if (outdoor) {
    W.tree(-width * 0.4, -depth * 0.4, 0.8, 4);
    W.tree(width * 0.4, -depth * 0.4, 0.65, 12);
  }
  if (moving) {
    W.box(width, 0.028, depth - 1.6, outdoor ? '#e9be93' : '#b97061', 0, 0.01, 0);
    for (let i = 1; i < count; i++) W.box(width, 0.012, 0.04, '#fffcf3', 0, 0.03, (i - count / 2) * 1.4);
  }
  const actors = [];
  for (let i = 0; i < count; i++) {
    const offset = i - (count - 1) / 2;
    const actor = W.person(
      moving ? 0 : offset * (ball ? 3 : 1.65),
      moving ? offset * 1.4 : 0,
      plan.color || ['#fe6238', '#3384fd', '#f5ce40', '#12cea1', '#a55afa', '#f776bf'][i],
      '#222b42',
      1,
      i % 2 ? '#995139' : '#d78b5c',
    );
    actor.root.name = 'Person ' + (i + 1);
    W.box(0.451, 0.075, 0.246, '#fffcef', 0, 0.421, 0, actor.chest);
    actors.push(actor);
  }
  const prop = ball ? W.ball(0.157, kick ? '#fffdf4' : '#ff9531', 0, 1, 0) : null;
  if (prop) prop.name = 'Ball';
  function play(t) {
    const theta = (2 * Math.PI * t) / period;
    const flight = (t * count * 4) / period,
      turn = Math.floor(flight) % count,
      u = flight % 1;
    const targets = [];
    actors.forEach((a, i) => {
      const phase = (run ? 12 : 8) * theta + i * 0.52,
        swing = Math.sin(phase);
      const root = a.root;
      if (moving) {
        root.position.x = 2.7 * Math.sin(theta);
        root.rotation.y = Math.atan2(10 * Math.cos(theta), 1);
        a.body.position.y = 0.91 + 0.055 * Math.abs(swing);
        for (const side of [-1, 1]) {
          const leg = side < 0 ? a.leftLeg : a.rightLeg,
            shin = side < 0 ? a.leftShin : a.rightShin;
          leg.rotation.x = side * swing * (run ? 0.84 : 0.45) - 0.14;
          shin.rotation.x = 0.15 + Math.max(0, side * Math.cos(phase)) * (run ? 1.32 : 0.52);
          (side < 0 ? a.leftArm : a.rightArm).rotation.x = -side * swing * 0.65;
          (side < 0 ? a.leftForearm : a.rightForearm).rotation.x = run ? -1.22 : -0.48;
        }
      } else {
        W.plant(a, { crouch: dance ? 0.12 + 0.08 * swing : 0.03, twist: dance ? 0.35 * swing : 0 });
      }
      if (jump) root.position.y = 0.65 * Math.abs(swing);
      if (dance) {
        a.leftArm.rotation.z = -1.66 + 0.8 * swing;
        a.rightArm.rotation.z = 1.66 + 0.8 * swing;
        a.head.rotation.z = swing * 0.23;
      }
      if (wave) {
        a.rightArm.rotation.z = 1.95;
        a.rightForearm.rotation.z = 1.15 + 0.54 * swing;
      }
      const { x, y, z } = root.position;
      if (clap)
        for (const sign of [-1, 1])
          W.reach(a, sign, [x + sign * (0.04 + 0.36 * Math.abs(swing)), 1.42 + y, z + 0.39]);
      if (prop) {
        const sign = i % 2 ? -1 : 1;
        if (kick) {
          a.rightLeg.rotation.x = -0.89 * (turn === i ? Math.max(0, 1 - u * 4) : 0);
          targets.push([x + 0.15, 0.17 + y, z + 0.52]);
        } else targets.push(W.reach(a, sign, [x + sign * 0.47, 1.3 + y, z + 0.34]));
      }
    });
    if (prop) {
      const start = targets[turn],
        end = targets[(turn + 1) % count];
      prop.position.set(...start.map((v, k) => v + (end[k] - v) * u));
      if (!kick) prop.position.y += 4 * u * (1 - u) * (bounce ? -1.13 : 1.04);
    }
  }
  play(0);
  return { actors, prop, play };
}

export function actorScene(plan, size) {
  return `import { defineWorld } from '@any3d/worlds';
export default defineWorld({
  name:'animated-group',title:'Character animation',description:'Articulated characters in motion',modelView: true,duration:${plan.period},size:${JSON.stringify(size)},still:.4,
  bounds:[[-1,0,-1],[1,2.8,1]],
  build(W){return (${actors.toString()})(W,${JSON.stringify(plan)})},
  tick({parts,t}){parts.play(t)}
});`;
}
