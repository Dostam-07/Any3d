import { compileParts } from '../server/engine/parts.js';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import fs from 'node:fs';
fs.mkdirSync('.tmp', { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 760, height: 580 } });
const errors = [];
page.on('response', async (res) => {
  if (res.status() >= 400)
    console.log(res.status(), res.url().slice(0, 80), (await res.text().catch(() => '')).slice(0, 190));
});
page.on('pageerror', (e) => {
  errors.push(e.message);
  console.log('Error', e.message.slice(0, 180));
});
const snap = (name) => page.screenshot({ path: '.tmp/' + name + '.png' });
const click = (name) => page.getByRole('button', { name, exact: true }).first().click();
const ready = async () => {
  await page.waitForFunction(() => document.querySelector('iframe')?.contentWindow?.__world?.content);
  await page.waitForTimeout(500);
};
const checkLayout = async () => {
  for (const selector of [
    '.project-head',
    '.project-body',
    '.dialogue',
    '.artboard',
    'iframe',
    '.chat-compose',
  ]) {
    const rect = await page.locator(selector).boundingBox();
    const { width, height } = page.viewportSize();
    assert.ok(
      rect &&
        rect.x >= 0 &&
        rect.y >= 0 &&
        rect.x + rect.width <= width + 1 &&
        rect.y + rect.height <= height + 1,
      selector + JSON.stringify(rect),
    );
  }
};
const prompt =
  'A detailed modular isometric scene depicting People playing badminton, with layered structural elements, featuring directional rim lighting and tactile material contrast, and a synchronized continuous motion loop in tick().';
try {
  await page.goto(process.argv[2] || 'http://localhost:5173/');
  for (const [index, subject] of [
    prompt,
    'A rocket leaving the space station for the orbit',
    'A rocket, firing up to the orbit',
  ].entries()) {
    await page.locator('#describe').fill(subject);
    await page.locator('.generate').click();
    await ready();
    await checkLayout();
    const labels = await page
      .frames()
      .at(-1)
      .evaluate(() => {
        const labels = [];
        window.__world.content.traverse((o) => labels.push(o.name));
        return labels;
      });
    assert.ok(labels.includes(['Shuttlecock', 'Space station', 'Launch pad'][index]));
    await snap(['court', 'orbit', 'pad'][index]);
    await click('Back to home');
  }
  await page.reload();
  await click('History');
  await snap('history');
  assert.equal(await page.locator('.history-entry').count(), 3);
  await page.getByRole('searchbox').fill('badminton');
  await page.locator('.history-entry button').first().click();
  await ready();
  await page.setViewportSize({ width: 639, height: 488 });
  await checkLayout();
  await snap('compact');
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.waitForTimeout(700);
  await snap('court-full');
  await click('Regenerate');
  await page.waitForFunction(() => document.querySelectorAll('.checkpoint').length === 2);
  await page.locator('.chat-tabs button').last().click();
  await page.getByRole('button', { name: 'Restore', exact: true, disabled: false }).first().click();
  await snap('versions');
  assert.ok((await page.locator('.revision[data-current=true]').innerText()).includes('Version 1'));
  await page.locator('.chat-tabs button').first().click();
  for (const label of ['SVG', 'Pixel', 'Worlds 3D']) {
    await click('Switch engine to ' + label);
    await page.waitForFunction(
      (f) =>
        JSON.parse(localStorage.any3d_saved_sessions).find((s) => location.hash.endsWith(s.id))?.format === f,
      label === 'Worlds 3D' ? 'worlds' : label.toLowerCase(),
    );
    await page.waitForFunction(() =>
      document.querySelector('iframe')?.contentDocument?.querySelector('svg,canvas'),
    );
    await page.waitForTimeout(550);
    await snap('court-' + label);
  }
  await ready();
  await page.setViewportSize({ width: 390, height: 780 });
  await page.waitForTimeout(600);
  await checkLayout();
  await snap('court-mobile');
  // Simulate a pre-upgrade project with a mismatched first version in this
  // disposable Playwright profile. Regeneration must preserve the old code.
  const subject = 'A rocket leaving the space station for the orbit';
  const code = compileParts([['table', 'box', '#aabbcc', 0, 0, 0, 2, 1, 2]], subject, 'worlds', 'card');
  const legacy = {
    id: 'sess-old',
    title: subject,
    format: 'worlds',
    messages: [
      { role: 'user', id: 'u1', content: subject, timestamp: 1 },
      { role: 'assistant', id: 'a1', content: 'Created', timestamp: 2, version: 1, codeSnapshot: code },
    ],
    code,
    updatedAt: 2,
  };
  await page.evaluate((row) => {
    localStorage.any3d_saved_sessions = JSON.stringify([
      ...JSON.parse(localStorage.any3d_saved_sessions),
      row,
    ]);
  }, legacy);
  await page.goto((process.argv[2] || 'http://localhost:5173/') + '#/project/sess-old');
  await page.reload();
  await page.locator('.scene-warning').waitFor();
  await click('Regenerate');
  await page.waitForFunction(() => document.querySelectorAll('.checkpoint').length === 2);
  await ready();
  const repaired = await page.evaluate(() =>
    JSON.parse(localStorage.any3d_saved_sessions).find((s) => s.id === 'sess-old'),
  );
  assert.ok(repaired.code.includes('Space station'));
  assert.equal(repaired.messages[1].codeSnapshot, code);
  assert.deepEqual(errors, []);
  console.log('Rally, station, pad, layout, history, search and regeneration checks passed.');
} catch (e) {
  console.log(e);
  await snap('project-error');
  console.log((await page.locator('body').innerText()).slice(0, 700));
  process.exitCode = 1;
} finally {
  await browser.close();
}
