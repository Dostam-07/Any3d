import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
fs.mkdirSync('.tmp', { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
page.on('pageerror', (e) => {
  errors.push(e.message);
  console.log('pageerror', e.message.slice(0, 220));
});
page.on('dialog', async (d) => {
  console.log('dialog', d.message());
  await d.dismiss();
});
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type()) && !m.text().includes('ReadPixels'))
    console.log(m.text().slice(0, 140));
});
const snap = async (name) => page.screenshot({ path: '.tmp/' + name + '.png' });
const ready = async () => {
  await page.waitForFunction(() => document.querySelector('iframe')?.contentWindow?.__world?.content);
  await page.waitForTimeout(550);
};
const data = async () => page.evaluate(() => JSON.parse(localStorage.any3d_saved_sessions)[0]);
try {
  await page.goto(process.argv[2] || 'http://localhost:5173/');
  const prompt = page.locator('#describe');
  await prompt.fill('Two blue chairs beside a wooden table');
  await page.getByText('Live 3D draft', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Wireframe' }).click();
  await page.getByRole('button', { name: 'Solid' }).click();
  await page.locator('.generate').click();
  await ready();
  assert.ok((await data()).code.includes('chair leg'));
  await snap('chairs');
  const stats = () =>
    page
      .frames()
      .at(-1)
      .evaluate(() => window.__world.stats());
  const first = await stats();
  const rect = await page.locator('iframe').boundingBox();
  await page.mouse.move(rect.x + rect.width * 0.5, rect.y + rect.height * 0.5);
  await page.mouse.wheel(0, -135);
  await page.waitForTimeout(500);
  assert.ok((await stats()).camera.dist < first.camera.dist);
  console.log('zoom passed');
  const download = async (selector) => {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }),
      selector.click(),
    ]);
    const path = await download.path();
    console.log(download.suggestedFilename(), fs.statSync(path).size);
    return fs.readFileSync(path);
  };
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const glb = await download(page.locator('.project-glb'));
  assert.equal(glb.toString('ascii', 0, 4), 'glTF');
  const json = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
  console.log('GLB meshes', json.meshes.length);
  assert.ok(json.meshes.length > 10);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const html = await download(page.getByRole('button', { name: 'HTML', exact: true }).first());
  assert.ok(html.toString().includes('chair leg'));
  const chat = page.locator('.project-shell textarea');
  await chat.fill('Paint the chairs purple');
  await chat.press('Enter');
  await page.waitForTimeout(1400);
  assert.ok((await data()).code.includes('#8459f5'));
  await page.reload();
  await ready();
  assert.ok((await data()).code.includes('#8459f5'));
  console.log('recolor and reload passed');
  for (const [name, format] of [
    ['SVG', 'svg'],
    ['Pixel', 'pixel'],
    ['Worlds 3D', 'worlds'],
  ]) {
    await page.getByRole('button', { name: 'Switch engine to ' + name, exact: true }).click();
    await page.waitForFunction((f) => JSON.parse(localStorage.any3d_saved_sessions)[0].format === f, format);
    await page.waitForFunction(() =>
      document.querySelector('iframe')?.contentDocument?.querySelector('svg,canvas'),
    );
    await page.waitForTimeout(1100);
    await snap(format);
    assert.ok((await data()).code.includes('#8459f5'));
    console.log(
      name,
      await page
        .frames()
        .at(-1)
        .evaluate(() => [
          document.body.innerText.slice(0, 120),
          document.querySelectorAll('svg,canvas').length,
        ]),
    );
  }
  await page.goto((process.argv[2] || 'http://localhost:5173/') + '#/');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Clear prompt' }).click();
  await prompt.fill('A brass telescope with an ivory lens');
  await page.getByText('Example · Mini bot').waitFor();
  assert.ok(await page.locator('.workbench').evaluate((el) => el.scrollWidth <= el.clientWidth));
  const action = await page.locator('.generate').boundingBox();
  const ratios = await page.locator('.ratios').boundingBox();
  assert.ok(action.y + action.height <= ratios.y);
  await snap('phone-final');
  assert.equal(errors.length, 0);
  console.log('checks passed');
} catch (error) {
  console.error(error);
  await snap('fail');
  console.log((await page.locator('body').innerText()).slice(-720));
  process.exitCode = 1;
} finally {
  await browser.close();
}
