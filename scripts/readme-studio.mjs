// Capture a clean local session with the actual project UI. Start npm run dev first.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = process.argv[2] || 'http://localhost:5173/';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 880 }, locale: 'en-US' });
page.setDefaultTimeout(45000);
const errors = [];
page.on('pageerror', (e) => {
  console.error(e.message);
  errors.push(e.message);
});
page.on('response', (r) => {
  if (r.status() >= 400) console.warn(r.status(), r.url().slice(0, 100));
});
const button = (name) => page.getByRole('button', { name, exact: true });
const click = (name) => button(name).click();
const shot = async (name) => {
  await page.mouse.move(2, 2);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'docs/assets/' + name + '.png', animations: 'disabled' });
  console.log('Captured', name);
};
async function openProject(prompt) {
  await page.locator('#describe').fill(prompt);
  await page.locator('.generate').click();
  await waitFor('worlds');
}
async function waitFor(format) {
  await page.waitForFunction((f) => {
    const win = document.querySelector('iframe')?.contentWindow;
    return !!(f === 'worlds'
      ? win?.__world?.stats().frames
      : f === 'pixel'
        ? win?.__pixel?.runtime
        : win?.__any3d?.camera && !win?.__world);
  }, format);
  await page.locator('.canvas-bottom').waitFor();
}
const angle = () =>
  page.locator('iframe').evaluate((el) => {
    const w = el.contentWindow;
    if (w.__world) {
      const { camera, rotation } = w.__world.stats();
      return { ...camera, rotation };
    }
    return (w.__pixel?.runtime || w.__any3d).camera();
  });
async function verifyView(format) {
  const start = await angle();
  await click('Camera angles');
  await click('Right');
  await page.waitForFunction(() => document.querySelector('[aria-label="Orbit"]')?.value === '90');
  await page.waitForTimeout(250);
  assert.ok(Math.abs((await angle()).az - 90) < 0.1, format + ' camera preset');
  await page.getByRole('slider', { name: 'Tilt' }).press('ArrowUp');
  await page.waitForTimeout(250);
  assert.ok(Math.abs((await angle()).el - 16) < 0.1, format + ' tilt');
  await click('Close camera angles');
  await click('Auto rotate');
  await page.waitForTimeout(840);
  const after = await angle();
  assert.ok(format === 'worlds' ? after.rotation > 0 : Math.abs(after.az - 90) > 1, format + ' turntable');
  await click('Auto rotate');
  await click('Reset camera');
  await page.waitForTimeout(350);
  const reset = await angle();
  assert.ok(Math.abs(reset.az - start.az) < 0.1 && Math.abs(reset.el - start.el) < 0.1, format + ' reset');
  const rect = await page.locator('iframe').boundingBox();
  const x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 82, y - 25, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  assert.ok(Math.abs((await angle()).az - start.az) > 5, format + ' drag');
  await click('Reset camera');
  console.log('Camera and rotation passed in', format);
}
try {
  await page.goto(app);
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('.sample-list img')].every((im) => im.complete && im.naturalWidth > 0) &&
      document.querySelector('.model-view canvas')?.width > 0,
  );
  await page.waitForTimeout(800);
  await shot('home');
  await page.setViewportSize({ width: 412, height: 890 });
  await page.waitForTimeout(450);
  await shot('mobile-home');
  await page.setViewportSize({ width: 1440, height: 880 });
  await openProject('Two blue chairs beside a wooden table');
  const chat = page.getByLabel('Scene prompt');
  await chat.fill('Paint the chairs purple');
  await chat.press('Enter');
  await page.locator('.checkpoint').nth(1).waitFor();
  await waitFor('worlds');
  await page.waitForTimeout(500);
  await shot('project-chat');
  await click('Back to home');
  await openProject('A rocket leaving the space station for the orbit');
  await page.setViewportSize({ width: 412, height: 890 });
  await page.waitForTimeout(450);
  await page.locator('iframe').evaluate((el) => {
    const w = el.contentWindow.__world;
    w.setPaused(true);
    w.seek(4);
  });
  await shot('mobile-project');
  await page.setViewportSize({ width: 1440, height: 880 });
  await click('Back to home');
  await openProject('People playing badminton');
  await click('History');
  await shot('history');
  await click('Close history');
  await click('Camera angles');
  await page.locator('iframe').evaluate((el) => {
    const w = el.contentWindow.__world;
    w.setPaused(true);
    w.seek(0.64);
  });
  await shot('camera-controls');
  await click('Close camera angles');
  await verifyView('worlds');
  for (const [f, label] of [
    ['svg', 'SVG'],
    ['pixel', 'Pixel'],
  ]) {
    await click('Switch engine to ' + label);
    await waitFor(f);
    await verifyView(f);
  }
  await page.setViewportSize({ width: 390, height: 812 });
  const toolbar = await page.locator('.canvas-bottom').boundingBox();
  assert.ok(toolbar.x >= 0 && toolbar.x + toolbar.width <= 390);
  assert.deepEqual(errors, []);
} catch (error) {
  fs.mkdirSync('.tmp', { recursive: true });
  await page.screenshot({ path: '.tmp/capture-error.png' });
  throw error;
} finally {
  await browser.close();
}
