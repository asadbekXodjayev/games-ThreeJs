// Convert the bundled JPG key-art into next-gen WebP via headless Chrome's
// canvas encoder (no native deps). Each card is reframed to a consistent 16:10
// crop so the DOM gallery + the 3D cabinet texture read as intentional art —
// never letterboxed noise. Run once; outputs live in public/img/*.webp.
import { createRequire } from 'module';
import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';

const require = createRequire('C:/Users/hp/Desktop/front-end/3Js/threeJs/');
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const ROOT = resolve(process.cwd(), 'public/img');
const FILES = ['game-store', 'type-game', 'imposter', 'chess-bot', 'tv-app'];
const OUT_W = 1280;
const OUT_H = 800; // 16:10

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox'],
});
const page = await browser.newPage();

for (const name of FILES) {
  const b64 = readFileSync(resolve(ROOT, `${name}.jpg`)).toString('base64');
  const webpB64 = await page.evaluate(
    async ({ dataUrl, w, h }) => {
      const img = new Image();
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
        img.src = dataUrl;
      });
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const ctx = cv.getContext('2d');
      // cover-fit crop centred
      const ar = w / h;
      const iar = img.width / img.height;
      let sw, sh, sx, sy;
      if (iar > ar) {
        sh = img.height;
        sw = sh * ar;
        sx = (img.width - sw) / 2;
        sy = 0;
      } else {
        sw = img.width;
        sh = sw / ar;
        sx = 0;
        sy = (img.height - sh) / 2;
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      return cv.toDataURL('image/webp', 0.82).split(',')[1];
    },
    { dataUrl: `data:image/jpeg;base64,${b64}`, w: OUT_W, h: OUT_H }
  );
  writeFileSync(resolve(ROOT, `${name}.webp`), Buffer.from(webpB64, 'base64'));
  const kb = (Buffer.from(webpB64, 'base64').length / 1024).toFixed(1);
  console.log(`  ${name}.webp  ${kb} KB`);
}

await browser.close();
console.log('done');
