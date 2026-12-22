// PWA-ikonok generálása (a nyuszi a papírfigurák közül), a gépen lévő Chromiummal.
// Használat: npm run icons   (Playwright kell hozzá; a cloud-környezetben előre telepítve van)
// A kimenet commitolva van, CI-ban nem generálunk.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  playwright = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
}

// A nyuszi ugyanabból a leírásból készül, mint a játékban.
const { outputFiles } = await build({
  stdin: {
    contents:
      "export { ANIMALS } from './src/app/art/figures'; export { SHADOWS } from './src/app/art/figure'; export { PALETTE, css } from './src/app/art/palette';",
    resolveDir: fileURLToPath(new URL('..', import.meta.url)),
  },
  bundle: true,
  format: 'esm',
  write: false,
});
const { ANIMALS, SHADOWS, PALETTE, css } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);

const paint = (l, own) =>
  `d="${l.d}" fill="${l.fill === undefined ? 'none' : own(l.fill)}"` +
  (l.stroke ? ` stroke="${own(l.stroke.color)}" stroke-width="${l.stroke.width}"` : '');
const layer = (l) =>
  (l.cast ? SHADOWS : [])
    .map(
      (s) =>
        `<path ${paint(l, () => '#000')} opacity="${s.alpha}" transform="translate(${s.dx} ${s.dy})"/>`,
    )
    .join('') + `<path ${paint(l, css)} stroke-linecap="round" stroke-linejoin="round"/>`;
const bunny = [...ANIMALS.bunny.body, ...ANIMALS.bunny.awake].map(layer).join('');

/** A maszkolható ikonnál a figura a középső biztonsági körön belül marad. */
const html = (size, maskable) => {
  const k = maskable ? 0.62 : 0.86;
  return `<!DOCTYPE html><body style="margin:0"><svg id="icon" style="display:block" width="${size}" height="${size}" viewBox="-150 -150 300 300">
<rect x="-150" y="-150" width="300" height="300" fill="${css(PALETTE.sky)}"/>
<path d="M-150 ${maskable ? 50 : 70} Q-60 20 0 50 T150 40 V150 H-150 Z" fill="${css(PALETTE.hillMid)}"/>
<g transform="translate(0 ${maskable ? 78 : 112}) scale(${k})">${bunny}</g></svg>`;
};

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
    .locator('#icon')
    .screenshot({ path: new URL(`../public/icons/${name}`, import.meta.url).pathname });
}
await browser.close();
console.log('icons ok');
