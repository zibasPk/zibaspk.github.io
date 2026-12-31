import { preview } from 'astro';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const server = await preview({ server: { host: '127.0.0.1', port: 4329 } });
const browser = await chromium.launch({
  channel: process.env.BROWSER || 'msedge',
});
try {
  let page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (err) => {
    errors.push(err.message);
    console.error(err);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.url());
  });
  await page.goto('http://127.0.0.1:4329/');
  await page.waitForSelector('canvas', { timeout: 5000 });
  await page.waitForTimeout(500);
  if (process.env.SHOTS) await page.screenshot({ path: 'dist/desktop.png' });
  await page.keyboard.down('ArrowLeft');
  await page.waitForSelector('.near', { timeout: 4000 });
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('e');
  await page.waitForURL('**/blog/');
  await page.locator('.post[href="/ecs/"]').click();
  await page.waitForURL('**/ecs/');
  assert(
    await page
      .locator('main img')
      .evaluateAll(
        (imgs) => imgs.length && imgs.every((img) => img.naturalWidth),
      ),
  );
  await page.close();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('http://127.0.0.1:4329/');
  await page.waitForSelector('canvas');
  await page.waitForTimeout(400);
  if (process.env.SHOTS) await page.screenshot({ path: 'dist/mobile.png' });
  const box = await page.locator('canvas').boundingBox();
  await page.touchscreen.tap(box.width * 0.765, box.y + box.height * 0.73);
  await page.waitForURL('**/curriculum/', { timeout: 3000 });
  assert.deepEqual(errors, []);
  console.log('Navigation and article images passed');
} finally {
  await browser.close();
  await server.stop();
}
