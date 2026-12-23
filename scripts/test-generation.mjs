import { validateScene } from '../server/engine/validator.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { defineWorld, toolkit } from '../core/kernels/any3d-world.js';
import { generateScene } from '../server/llm/service.js';
import { parseParts, localParts } from '../server/engine/parts.js';
import { editSceneOffline } from '../server/llm/offline-editor.js';
import { bundleScene } from '../server/engine/bundler.js';

// Only execute trusted compiler output from these fixtures.
function inspect(code) {
  const definition = Function(
    'defineWorld',
    code.replace(/^import .*$/m, '').replace('export default', 'return'),
  )(defineWorld);
  const parent = new THREE.Group();
  const W = toolkit(parent);
  const parts = definition.build(W);
  definition.tick({ t: 1, parts, W });
  const bounds = new THREE.Box3().setFromObject(parent);
  assert.ok(!bounds.isEmpty() && bounds.min.toArray().concat(bounds.max.toArray()).every(Number.isFinite));
  const shapes = [];
  parent.traverse((mesh) => {
    if (mesh.isMesh) shapes.push([mesh.name, mesh.material.color.getHexString()]);
  });
  W.dispose();
  return shapes;
}

const originalFetch = globalThis.fetch;
try {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw Error('unexpected network request');
  };
  const prompt = 'Two blue chairs beside a wooden table';
  const result = await generateScene({ prompt });
  assert.equal(validateScene(result.code,'worlds','People playing badminton').valid,false);
  assert.equal(validateScene(result.code,'worlds','A rocket leaving the space station for the orbit').valid,false);
  const meshes = inspect(result.code);
  assert.equal(meshes.filter(([n, c]) => n === 'chair top' && c === '267cf7').length, 2);
  assert.equal(meshes.filter(([n]) => n === 'table leg').length, 4);
  const edited = editSceneOffline(result.code, 'paint the chairs purple', 'worlds');
  assert.ok(edited.changed);
  assert.equal(inspect(edited.code).filter(([n, c]) => n === 'chair top' && c === '8459f5').length, 2);
  let sourceCode = edited.code;
  for (const format of ['svg', 'pixel', 'worlds']) {
    sourceCode = (await generateScene({ prompt, format, sourceCode })).code;
    assert.ok(sourceCode.includes('#8459f5'));
  }
  assert.equal(inspect(sourceCode).length, meshes.length);
  assert.equal(
    inspect(editSceneOffline(result.code, 'add a red cube', 'worlds').code).length,
    meshes.length + 1,
  );
  assert.ok(!localParts('robot with glowing eyes').some(([n]) => n.includes('wing')));
  assert.equal(localParts('red 2x3x4 box').length, 1);
  const [base, top] = localParts('a small blue sphere on a red cube');
  assert.equal(base[4] + base[7] / 2, top[4] - top[7] / 2);
  for (const format of ['worlds', 'svg', 'pixel']) {
    const output = await generateScene({ prompt: 'a red cube and a blue sphere', format });
    assert.ok(output.validation.valid, JSON.stringify(output.validation.checks.filter((c) => !c.ok)));
    assert.ok((await bundleScene(output.code, format)).length > 1000);
  }
  const [front, back] = localParts('red cube in front of a blue sphere');
  assert.ok(front[5] > back[5]);
  const [below, above] = localParts('blue cube under a green sphere');
  assert.ok(below[4] < above[4]);
  for (const [activity, n] of [
    ['Three people running in a park', 3],
    ['a girl waving', 1],
    ['two friends passing a ball', 2],
  ]) {
    const result = await generateScene({ prompt: activity });
    assert.equal(result.model, 'Character animation');
    const { code } = result;
    assert.ok(code.includes('"count":' + n));
    assert.ok(inspect(code).length > 20 * n);
  }
  const enhanced = (text) =>
    'A detailed modular isometric scene depicting ' +
    text +
    ', with layered structural elements, featuring directional rim lighting and tactile material contrast, and a synchronized continuous motion loop in tick().';
  for (const prompt of [
    enhanced('People playing badminton'),
    'Four players playing doubles tennis on a blue court',
    'A rocket leaving the space station for the orbit',
    enhanced('A rocket, firing up to the orbit'),
  ]) {
    const output = await generateScene({ prompt });
    assert.ok(output.validation.valid, JSON.stringify(output.validation.checks));
    const d = Function(
      'defineWorld',
      output.code.replace(/^import .*$/m, '').replace('export default', 'return'),
    )(defineWorld);
    const parent = new THREE.Group(),
      W = toolkit(parent),
      parts = d.build(W);
    W.batch();
    const sample = (t) => {
      d.tick({ t, parts, W });
      W.updateBatches();
      parent.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
    };
    if (parts.players) {
      assert.equal(parts.players.length, prompt.includes('doubles') ? 4 : 2);
      for (const [i, p] of parts.players.entries()) {
        sample((i * d.duration) / parts.players.length);
        const center = p.racket.localToWorld(new THREE.Vector3(0, 0.73, 0));
        assert.ok(parts.shuttle.position.distanceTo(center) < 1e-6);
        assert.equal(Math.sign(p.actor.root.position.x), i % 2 ? 1 : -1);
        sample(((i + 0.5) * d.duration) / parts.players.length);
        assert.ok(parts.shuttle.position.y > 1.62);
      }
    } else {
      assert.equal(parts.site.name, prompt.includes('station') ? 'Space station' : 'Launch pad');
      sample(0.6);
      const start = parts.root.position.clone(),
        site = parts.site.position.clone();
      sample(4.9);
      assert.ok(parts.root.position.y > start.y + 3);
      assert.ok(site.equals(parts.site.position));
      assert.ok(parts.flame.scale.y > 0);
    }
    W.dispose();
    for (const format of ['svg', 'pixel']) {
      const scene = await generateScene({ prompt, format });
      assert.ok((await bundleScene(scene.code, format)).length > 1000);
    }
  }
  assert.equal(calls, 0);
  const custom = 'A brass telescope with an ivory lens';
  await assert.rejects(generateScene({ prompt: custom }), /Start Ollama/);
  const parts = [
    'barrel cylinder gold 4 10 4 center root',
    'lens cylinder ivory 4 1 4 top barrel',
    'grip torus black 3 4 1 sides barrel',
  ];
  globalThis.fetch = async (url, opts) => {
    if (url.endsWith('/api/tags')) return Response.json({ models: [{ name: 'test-model' }] });
    const request = JSON.parse(opts.body);
    assert.equal(request.messages[1].content, custom);
    assert.equal(request.options.seed, 31);
    return Response.json({ message: { content: JSON.stringify({ parts }) } });
  };
  const generated = await generateScene({ prompt: custom, model: 'test-model', seed: 31 });
  assert.equal(generated.model, 'test-model');
  const optics = inspect(generated.code);
  assert.ok(optics.some(([name]) => name === 'retaining ring'));
  assert.equal(optics.filter(([name]) => name === 'grip').length, 2);
  assert.throws(() => parseParts('{"parts":["main sphere #ff0000 Infinity 0 0 1 1 1"]}'));
  assert.throws(() => parseParts('{"parts":["alert(1)"]}'));
  assert.equal(parseParts(JSON.stringify({ parts: ['lens sphere #abcdef 0 1 2 3 4 5 0 0 90'] }))[0][11], 90);
  const composed = await generateScene({
    prompt: custom + ' beside a red cube',
    model: 'test-model',
    seed: 31,
  });
  assert.ok(inspect(composed.code).some(([name]) => name.startsWith('cube')));
  parts.splice(
    0,
    parts.length,
    'base cylinder red 5 2 5 center root',
    'block box blue 1 2 1 sides base',
    'sphere sphere black 1 1 1 top base',
  );
  await assert.rejects(generateScene({ prompt: custom, model: 'test-model', seed: 31 }), /identifying parts/);
  // A weak reply gets one repair turn that names the missing parts.
  const repairParts = [
    'barrel cylinder gold 4 10 4 center root',
    'mount cylinder black 2 4 2 bottom barrel',
    'eyepiece cylinder ivory 1 3 1 top barrel',
  ];
  const prompts = [];
  globalThis.fetch = async (url, opts) => {
    if (url.endsWith('/api/tags')) return Response.json({ models: [{ name: 'test-model' }] });
    prompts.push(JSON.parse(opts.body).messages[1].content);
    const weak = [
      'base cylinder red 5 2 5 center root',
      'block box blue 1 2 1 sides base',
      'sphere sphere black 1 1 1 top base',
    ];
    return Response.json({
      message: { content: JSON.stringify({ parts: prompts.length === 1 ? weak : repairParts }) },
    });
  };
  const repaired = await generateScene({ prompt: custom, model: 'test-model' });
  assert.equal(prompts.length, 2);
  assert.match(prompts[1], /rejected/i);
  assert.match(prompts[1], /optic|lens|eyepiece|mirror/i);
  assert.ok(inspect(repaired.code).some(([name]) => name === 'eyepiece'));
  console.log('Generation, part placement, editing, provider and offline bundle checks passed.');
} finally {
  globalThis.fetch = originalFetch;
}
