// Render the actual standalone scene at evenly spaced times for seamless GIFs.
// No API server, AI service or stored project data needed for these examples.
import { chromium } from 'playwright';
import gifenc from 'gifenc';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { generateScene } from '../server/llm/service.js';
import { bundleScene } from '../server/engine/bundler.js';

const { GIFEncoder, applyPalette, quantize } = gifenc;
const width = 520,
  height = 368;
const examples = [
  [
    'turntable',
    'A friendly little robot with a glossy white shell, orange headphones and glowing cyan eyes.',
    48,
    80,
  ],
  ['rally', 'People playing badminton', 32, 80],
  ['departure', 'A rocket leaving the space station for the orbit', 60, 100],
];
fs.mkdirSync('.tmp', { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1.5 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const [name, prompt, count, delay] of examples) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue;
    const result = await generateScene({ prompt, format: 'worlds' });
    if (!result.validation.valid) throw Error(JSON.stringify(result.validation.checks.filter((c) => !c.ok)));
    const file = path.resolve('.tmp', 'readme-' + name + '.html');
    fs.writeFileSync(file, await bundleScene(result.code, 'worlds'));
    await page.goto(pathToFileURL(file).href + '?embed&still');
    await page.waitForFunction(() => window.__world?.stats().frames > 0);
    await page.evaluate(
      ({ width, height, name }) => {
        const source = document.querySelector('#stage canvas');
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const w = window.__world;
        w.setCamera({ dist: name === 'turntable' ? 48 : name === 'rally' ? 43 : 42 });
        window.sample = (phase) => {
          if (name === 'turntable') w.setRotation(phase * 360 || 360);
          else w.seek(phase * w.stats().duration);
          ctx.drawImage(source, 0, 0, width, height);
          const bytes = ctx.getImageData(0, 0, width, height).data;
          let binary = '';
          for (let j = 0; j < bytes.length; j += 16384)
            binary += String.fromCharCode(...bytes.subarray(j, j + 16384));
          return btoa(binary);
        };
      },
      { width, height, name },
    );
    const gif = GIFEncoder();
    const frames = new Set();
    for (let i = 0; i < count; i++) {
      const bytes = Uint8Array.from(
        Buffer.from(await page.evaluate((t) => window.sample(t), i / count), 'base64'),
      );
      const palette = quantize(bytes, 256);
      if (palette.length < 8) throw Error('Blank preview in ' + name);
      const image = applyPalette(bytes, palette);
      gif.writeFrame(image, width, height, { palette, delay, repeat: 0 });
      frames.add(image.reduce((total, v) => total + v, 0));
      if (i === Math.floor(count * 0.36))
        await page.locator('#stage canvas').screenshot({ path: '.tmp/' + name + '-frame.png' });
    }
    if (frames.size < count / 2 || errors.length) throw Error('Animation failed ' + errors.join(' '));
    gif.finish();
    const output = 'docs/assets/' + name + '.gif';
    fs.writeFileSync(output, gif.bytes());
    console.log(output, count, 'frames', fs.statSync(output).size, 'bytes');
  }
} finally {
  await browser.close();
}
