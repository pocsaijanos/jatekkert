// PWA-ikonok generálása (egy virág a játék palettájával), a gépen lévő Chromiummal.
// Használat: npm run icons   (Playwright kell hozzá; a cloud-környezetben előre telepítve van)
// A kimenet commitolva van, CI-ban nem generálunk.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  playwright = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
}

const html = (
  size,
  maskable,
) => `<!DOCTYPE html><body style="margin:0"><canvas id=icon width=${size} height=${size}></canvas><script>{
const c = document.getElementById("icon").getContext('2d'), s = ${size};
c.fillStyle = '#cfe3c4'; c.fillRect(0, 0, s, s);
const pad = ${maskable ? 0.22 : 0.1} * s, k = (s - 2 * pad) / 120;
c.translate(s / 2, s / 2); c.scale(k, k); c.translate(-60, -60);
c.fillStyle = '#7fa56b'; c.beginPath(); c.roundRect(56, 60, 8, 52, 4); c.fill();
c.fillStyle = '#f2b8c6';
for (let i = 0; i < 5; i++) { c.save(); c.translate(60, 52); c.rotate(i * Math.PI * 2 / 5); c.beginPath(); c.ellipse(0, -22, 14, 22, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
c.fillStyle = '#f6d77a'; c.beginPath(); c.arc(60, 52, 14, 0, Math.PI * 2); c.fill();
}</script>`;

const browser = await playwright.chromium.launch();
const page = await browser.newPage();
page.on('pageerror', (e) => {
  throw e;
});
for (const [name, size, maskable] of [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, false],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(html(size, maskable));
  await page
    .locator('canvas')
    .screenshot({ path: new URL(`../public/icons/${name}`, import.meta.url).pathname });
}
await browser.close();
console.log('icons ok');
