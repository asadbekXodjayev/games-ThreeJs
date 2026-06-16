// Headless smoke test: boots the built car showcase, captures console/page
// errors, confirms the WebGL canvas + model loaded, drives the Body colour
// picker, screenshots, and reports approximate FPS.
import { createRequire } from 'module';
import { mkdirSync } from 'fs';

const require = createRequire('C:/Users/hp/Desktop/front-end/3Js/threeJs/');
const puppeteer = require('puppeteer-core');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = process.env.BASE || 'http://localhost:4173';
const OUT = 'qa/shots';
mkdirSync(OUT, { recursive: true });

const errors = [];
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });

page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('requestfailed', (r) => errors.push('REQFAIL: ' + r.url() + ' ' + (r.failure()?.errorText || '')));

await page.goto(BASE + '/', { waitUntil: 'networkidle2', timeout: 30000 });

// the loader overlay only hides inside GLTFLoader's success callback — so this
// proves the Draco model parsed and every material/wheel mapping ran.
let modelLoaded = true;
try {
  await page.waitForSelector('#loader.is-hidden', { timeout: 25000 });
} catch {
  modelLoaded = false;
  errors.push('MODEL: loader never hid — ferrari.glb failed to load/parse');
}
await new Promise((r) => setTimeout(r, 1200));

// confirm a WebGL canvas exists
const canvasInfo = await page.evaluate(() => {
  const c = document.querySelector('#container canvas');
  if (!c) return { ok: false };
  const gl = c.getContext('webgl2') || c.getContext('webgl');
  return { ok: !!c, w: c.width, h: c.height, gl: !!gl };
});
if (!canvasInfo.ok || !canvasInfo.gl) errors.push('CANVAS: no WebGL canvas rendered');
await page.screenshot({ path: `${OUT}/car-default.png` });

// drive the Body colour picker → confirm the input handler runs without error
await page.$eval('#body-color', (el) => {
  el.value = '#1e64ff';
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
await new Promise((r) => setTimeout(r, 700));
await page.screenshot({ path: `${OUT}/car-recolor.png` });

// driving regression: throttle must accelerate, and releasing it must coast the
// car all the way to a dead stop (the "never stops" bug fix). Headless rAF runs
// at ~1 fps under SwiftShader, so poll for a frame rather than waiting a fixed
// time (a fixed wait can capture zero simulated frames).
const carSpeed = async () => (await page.evaluate(() => window.__carState())).speed;
const tick = (ms) => new Promise((r) => setTimeout(r, ms));

await page.keyboard.down('ArrowUp');
let movingSpeed = 0;
for (let i = 0; i < 20; i++) { await tick(300); movingSpeed = await carSpeed(); if (movingSpeed > 0.3) break; }
if (!(movingSpeed > 0)) errors.push('DRIVE: throttle did not accelerate the car');
await page.keyboard.up('ArrowUp');
let restSpeed = movingSpeed;
for (let i = 0; i < 60; i++) { await tick(300); restSpeed = await carSpeed(); if (restSpeed === 0) break; }
if (restSpeed !== 0) errors.push(`DRIVE: car never coasted to a stop (speed=${restSpeed})`);

// crude FPS sample over 2s
const fps = await page.evaluate(() => new Promise((res) => {
  let n = 0; const t0 = performance.now();
  const loop = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(loop); else res(Math.round((n / (performance.now() - t0)) * 1000)); };
  requestAnimationFrame(loop);
}));

await browser.close();

console.log('canvas:', JSON.stringify(canvasInfo));
console.log('model loaded:', modelLoaded);
console.log('approx FPS (headless swiftshader):', fps);
console.log('errors:', errors.length);
for (const e of errors) console.log('  -', e);
process.exit(errors.length ? 1 : 0);
