import { colorIn } from '../../core/objects.js';

// Authored in world units. A stroke is solved once at its contact pose, then
// the two racket centres become the end points of each flight.
export function buildCourt(W, options) {
  const { box, group, ball, cylinder, THREE: T } = W;
  const { tennis, teams, court, outdoor, doubles } = options;
  const white = '#f6fbf6',
    ink = '#172439',
    trim = '#85ead2';
  const base = group();
  base.name = 'Court';
  box(12.4, 0.34, 7.65, ink, 0, -0.26, 0, base);
  box(12.36, 0.06, 7.61, trim, 0, -0.09, 0, base);
  box(12.33, 0.12, 7.58, '#215363', 0, -0.06, 0, base);
  box(10.8, 0.026, 5.7, court, 0, 0.008, 0, base);
  for (const sign of [-1, 1]) {
    for (const z of [2.84, 2.39]) box(10.82, 0.012, 0.052, white, 0, 0.028, z * sign, base);
    for (const x of [5.39, tennis ? 3.2 : 1.62, ...(tennis ? [] : [4.78])])
      box(0.052, 0.012, 5.72, white, x * sign, 0.028, 0, base);
    box(tennis ? 3.2 : 3.78, 0.012, 0.045, white, (tennis ? 1.6 : 3.51) * sign, 0.028, 0, base);
    // Benches, water bottles and a folded towel sit outside the playing area.
    const bench = group(sign * 3, 0, -3.33);
    for (const x of [-0.84, 0.84]) box(0.1, 0.4, 0.45, ink, x, 0.2, 0, bench);
    for (const z of [-0.2, 0, 0.2]) box(2.3, 0.085, 0.17, '#de9562', 0, 0.44, z, bench);
    box(0.64, 0.085, 0.49, teams[sign > 0 ? 1 : 0], -0.26, 0.52, 0, bench);
    for (const x of [0.57, 0.75]) {
      cylinder(0.064, 0.25, '#a1dfff', x, 0.605, 0, bench);
      cylinder(0.04, 0.055, white, x, 0.757, 0, bench);
    }
    if (outdoor) W.tree(5.46 * sign, -3.24, 0.86, sign + 3);
  }
  const net = group();
  net.name = 'Net';
  const high = tennis ? 1.01 : 1.62,
    low = tennis ? 0.09 : 0.77;
  for (const z of [-3, 3]) {
    box(0.36, 0.14, 0.4, ink, 0, 0.08, z, net);
    cylinder(0.052, high, ink, 0, high / 2, z, net);
    cylinder(0.062, 0.12, '#ffad32', 0, high, z, net);
  }
  for (let i = 0; i <= 48; i++) box(0.014, high - low, 0.014, ink, 0, (high + low) / 2, -3 + i / 8, net);
  for (let j = 0; j <= 7; j++) box(0.014, 0.014, 6, ink, 0, low + ((high - low) * j) / 7, 0, net);
  box(0.05, 0.07, 6.1, white, 0, high, 0, net);
  const players = [];
  for (let i = 0; i < (doubles ? 4 : 2); i++) {
    const facing = i % 2 ? -1 : 1;
    const x = -facing * (doubles && i >= 2 ? 4.04 : 3.18);
    const z = facing * (doubles ? (i < 2 ? 1.26 : -1.26) : 0.68);
    const shirt = teams[i % 2];
    const actor = W.person(x, z, shirt, ink, 1.22, i % 2 ? '#9c5d3b' : '#e3a074');
    actor.root.name = 'Player ' + (i + 1);
    actor.root.rotation.y = (facing * Math.PI) / 2;
    actor.root.position.y = 0.028;
    cylinder(0.143, 0.05, white, 0, 0.052, -0.008, actor.head, 16);
    box(0.332, 0.08, 0.254, white, 0, 0.12, 0, actor.chest);
    for (const foot of [actor.leftFoot, actor.rightFoot])
      box(0.145, 0.055, 0.23, shirt, 0, -0.015, 0.05, foot);
    const racket = group();
    racket.name = 'Racket ' + (i + 1);
    cylinder(0.032, 0.24, ink, 0, 0.06, 0, racket, 10);
    cylinder(0.016, 0.36, white, 0, 0.3, 0, racket, 8);
    const rim = W.ring(0.22, shirt, 0, 0.73, 0, racket, 0.033);
    rim.rotation.set(0, Math.PI / 2, 0);
    rim.scale.y = 1.26;
    for (let n = -3; n <= 3; n++) {
      const span = Math.sqrt(1 - (n * 0.25) ** 2);
      box(0.012, 0.54 * span, 0.009, white, 0, 0.73, n * 0.055, racket);
      box(0.012, 0.009, 0.43 * span, white, 0, 0.73 + n * 0.067, racket);
    }
    players.push({ actor, racket, x, z, facing });
  }
  function pose(player, phase) {
    const { actor, racket, x, z, facing } = player;
    const strike = Math.exp(-phase * phase * 17);
    const sweep = Math.sin(phase * 6) * Math.exp(-phase * phase * 5);
    W.plant(actor, { crouch: 0.17 - 0.105 * strike, lean: 0.18, twist: -0.34 * sweep });
    actor.head.rotation.y = 0.26 * player.facing + 0.2 * sweep;
    W.reach(actor, -1, [x + facing * 0.32, 1.33, z + facing * 0.49]);
    const grip = W.reach(actor, 1, [
      x + facing * (0.43 + 0.32 * strike),
      1.42 + 0.34 * strike,
      z - facing * (0.53 - 0.23 * sweep),
    ]);
    racket.position.fromArray(grip);
    racket.rotation.set(-facing * 0.16, 0, -facing * (0.48 * (1 - strike) + 1.15 * sweep));
    return new T.Vector3(0, 0.73, 0).applyQuaternion(racket.quaternion).add(racket.position);
  }
  const contacts = players.map((p) => pose(p, 0));
  const shuttle = group();
  shuttle.name = tennis ? 'Tennis ball' : 'Shuttlecock';
  ball(tennis ? 0.114 : 0.081, '#e7ff49', 0, 0, 0, shuttle);
  if (!tennis) {
    cylinder(0.139, 0.055, 0.206, white, 0, 0.133, 0, shuttle, 10);
    cylinder(0.142, 0.034, '#ffe143', 0, 0.238, 0, shuttle, 10);
  }
  const up = new T.Vector3(0, 1, 0),
    direction = new T.Vector3();
  function play(t) {
    const beat = t / options.interval,
      count = players.length;
    const shot = Math.floor(beat) % count,
      u = beat % 1;
    const start = contacts[shot],
      end = contacts[(shot + 1) % count];
    players.forEach((p, i) => pose(p, ((beat - i + count * 1.5) % count) - count * 0.5));
    const lift = tennis ? 0.52 : 1.33;
    shuttle.position.lerpVectors(start, end, u);
    shuttle.position.y += 4 * lift * u * (1 - u);
    direction.subVectors(start, end);
    direction.y -= 4 * lift * (1 - 2 * u);
    shuttle.quaternion.setFromUnitVectors(up, direction.normalize());
  }
  play(0);
  return { players, net, shuttle, contacts, play };
}

export function rallyOptions(text) {
  const tennis = /\btennis\b/i.test(text);
  const court = colorIn(text.match(/([a-z]+) (?:badminton |tennis )?court\b/i)?.[1] || '');
  const doubles = /\b(doubles|four|4|2\s*(?:v|vs|on)\s*2)\b/i.test(text);
  const interval = /\b(fast|quick|smash)\b/i.test(text) ? 0.83 : /\bslow\b/i.test(text) ? 2 : 1.28;
  const shirts = [...text.matchAll(/\b(red|yellow|green|blue|orange|pink|purple|white|black|cyan)\b/gi)]
    .map((m) => colorIn(m[1]))
    .filter((c) => c !== court);
  return {
    tennis,
    doubles,
    interval,
    teams: [shirts[0] || '#ff5537', shirts[1] || '#387aff'],
    outdoor: /\b(outdoor|outside|park|trees)\b/i.test(text),
    court: court || (tennis ? '#2876c5' : '#118970'),
  };
}

export function racketScene(text, size, format = 'worlds') {
  const options = rallyOptions(text);
  const sport = options.tennis ? 'Tennis' : 'Badminton';
  const title = sport + (options.doubles ? ' doubles' : ' singles');
  if (format !== 'worlds') return projectedCourt(options, title, format, size);
  return `import { defineWorld } from '@any3d/worlds';
export default defineWorld({
  name: '${sport.toLowerCase()}-rally', title: '${title}', description: '${title} rally on a marked court',
  modelView: true, courtView: true, size: ${JSON.stringify(size)}, duration: ${options.interval * (options.doubles ? 4 : 2)}, still: ${options.interval * 0.42},
  bounds: [[-6.2,-.45,-3.83],[6.2,4.08,3.83]],
  build(W) {
    ${buildCourt.toString()}
    return buildCourt(W, ${JSON.stringify(options)});
  },
  tick({ t, parts }) { parts.play(t); }
});`;
}

// The vector and pixel engines share a smaller set of primitives.
function projectedCourt(options, title, format, size) {
  const pixel = format === 'pixel';
  return `${pixel ? 'Pixel.scene' : 'Any3d.figure'}({
  name:'${options.tennis ? 'tennis' : 'badminton'}-rally',size:${JSON.stringify(size)},means:'${title}',title:'${title}',
  duration:${options.interval * (options.doubles ? 4 : 2)},still:.48,
  ${pixel ? "width:320,height:240,fps:24,camera:{az:24,el:29,height:1.4},ground:{rx:3.2,rz:2,zone(){return 'paving'}},build(D){" : "theme:'soft',build({D,pal}){ D.slab(8.6,5.2,pal.ground,0,0,0,null,{h:.25,r:.35,side:pal.base});"}
    const options=${JSON.stringify(options)};
    const court=D.group(0,.03,0), white=${pixel ? "'#ffffff'" : 'pal.paper'};
    court.scale.x=court.scale.y=court.scale.z=${pixel ? 0.49 : 0.76};
    D.box(10.7,.08,6.08,options.court,0,0,0,court);
    for(const sign of [-1,1]){
      for(const edge of [2.36,2.83])D.box(10,.02,.055,white,0,.051,sign*edge,court);
      for(const x of [1.62,5])D.box(.055,.02,5.68,white,x*sign,.051,0,court);
      D.box(3.38,.02,.05,white,3.31*sign,.051,0,court);
      D.cyl(.055,.055,1.31,'#182436',0,.69,sign*2.9,court);
    }
    for(let i=0;i<6;i++)D.box(.03,.025,5.8,'#182436',0,.61+i*.124,0,court);
    D.box(.055,.075,5.8,white,0,1.33,0,court);
    const players=[],hot=[];
    for(let i=0;i<(options.doubles?4:2);i++){
      const sign=i%2?-1:1, shirt=options.teams[i%2];
      const player=D.group(-sign*(i<2?3:4),.08,sign*(i<2?1:-1),court);
      player.name='Player '+(i+1);hot.push(player);
      ${pixel ? 'D.person(0,0,player,{shirt,yaw:sign*1.57,h:1.7});' : 'const body=D.props.person(0,0,player,{shirt,hat:white});body.scale.x=body.scale.y=body.scale.z=1.8;'}
      const racket=D.group(.41*sign,.96,0,player);
      D.box(.45,.1,.1,shirt,-.2*sign,0,0,racket);
      D.cyl(.031,.031,.45,white,0,.23,0,racket);
      D.cyl(.22,.22,.045,shirt,0,.67,0,racket).rotation.z=1.57;
      D.cyl(.176,.176,.061,white,0,.67,0,racket).rotation.z=1.57;
      players.push({player,racket,sign});
    }
    const shuttle=D.ball(.13,'#ffeb4c',0,2,0,court);
    shuttle.name=options.tennis?'Tennis ball':'Shuttlecock';
    return {hot,players,shuttle};
  },
  tick({parts,t}){
    const beat=t/${options.interval}, u=beat%1, players=parts.players;
    const shot=Math.floor(beat)%players.length;
    const start=players[shot],end=players[(shot+1)%players.length];
    const p=parts.shuttle.position;
    p.x=(start.player.position.x+.41*start.sign)*(1-u)+(end.player.position.x+.41*end.sign)*u;
    p.z=start.player.position.z*(1-u)+end.player.position.z*u;
    p.y=1.71+4.1*u*(1-u);
    players.forEach(({racket,sign},i)=>{racket.rotation.z=i===shot?-.8*sign*Math.sin(6.283*u):0});
  }
});`;
}
