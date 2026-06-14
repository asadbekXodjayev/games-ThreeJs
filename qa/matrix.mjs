// Cross-device QA matrix. Starts the production preview on a unique strict port,
// then for each viewport width loads `/`, captures console/pageerror/requestfailed,
// asserts NO horizontal overflow, and screenshots. Then deep-links every slug at
// a desktop width and asserts 0 errors per route. Writes qa/QA-REPORT.md.
// Reuses the puppeteer-core setup from smoke.mjs.
import { createRequire } from 'module';
import { mkdirSync, writeFileSync } from 'fs';
import { spawn } from 'child_process';
import { resolve } from 'path';

const require = createRequire('C:/Users/hp/Desktop/front-end/3Js/threeJs/');
const puppeteer = require('puppeteer-core');
// vite lives in THIS project, not the threeJs sibling — resolve it locally.
const localRequire = createRequire(import.meta.url);

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 4182;
const BASE = `http://localhost:${PORT}`;
const OUT = 'qa/shots';
mkdirSync(OUT, { recursive: true });

const WIDTHS = [320, 768, 1440, 3840];
const SLUGS = ['/', '/worlds', '/level-01', '/level-02', '/arena', '/about'];

/* ------------- start the preview server (unique strict port) ------------- */
// Invoke the local vite bin with the current node binary — avoids the Windows
// `spawn npx.cmd EINVAL` issue and needs no shell.
// vite's bin isn't in package "exports"; resolve via the package.json location.
const vitePkg = localRequire.resolve('vite/package.json');
const viteBin = resolve(vitePkg, '..', 'bin', 'vite.js');
const server = spawn(
  process.execPath,
  [viteBin, 'preview', '--port', String(PORT), '--strictPort'],
  { stdio: ['ignore', 'pipe', 'pipe'], shell: false }
);
let serverLog = '';
let serverExited = false;
server.stdout.on('data', (d) => (serverLog += d));
server.stderr.on('data', (d) => (serverLog += d));
server.on('exit', (code) => { if (code) serverExited = true; });

async function waitForServer(timeoutMs = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (serverExited) {
      throw new Error(
        `preview server exited (port ${PORT} likely already in use). ` +
          `Free it first.\n${serverLog}`
      );
    }
    try {
      const res = await fetch(BASE + '/');
      if (res.ok) {
        // Guard: make sure WE bound the port, not a foreign squatter. The
        // built index must be NEONFALL — otherwise --strictPort failed and a
        // sibling project's preview is answering on this port.
        const html = await res.text();
        if (!/NEONFALL/.test(html)) {
          throw new Error(
            `port ${PORT} is serving a DIFFERENT app (not NEONFALL). ` +
              `A stale preview server is squatting the port. Kill it and retry.`
          );
        }
        return true;
      }
    } catch (e) {
      if (/DIFFERENT app/.test(e.message)) throw e;
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error('preview server did not start on :' + PORT + '\n' + serverLog);
}

function freshErrorSink(page) {
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('CONSOLE: ' + m.text());
  });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('requestfailed', (r) =>
    errors.push('REQFAIL: ' + r.url() + ' ' + (r.failure()?.errorText || ''))
  );
  return errors;
}

const results = { widths: [], routes: [] };
let browser;

try {
  await waitForServer();
  browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  /* ---------------- 1. responsive matrix on `/` ---------------- */
  for (const width of WIDTHS) {
    const page = await browser.newPage();
    const errors = freshErrorSink(page);
    await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
    await page.goto(BASE + '/', { waitUntil: 'networkidle2', timeout: 40000 });
    await new Promise((r) => setTimeout(r, 2600)); // loader clear + intro

    // scroll to worlds chapter so the lazy cabinet gallery + textures load,
    // then let reveal transitions settle (avoids reading a mid-transition width).
    await page.evaluate(() => window.scrollTo({ top: window.innerHeight * 4, behavior: 'instant' }));
    await new Promise((r) => setTimeout(r, 1800));

    // measure at the worlds spot, then scan a few scroll depths for the worst
    // horizontal extent so no chapter can sneak past.
    const overflow = await page.evaluate(async () => {
      const settle = (ms) => new Promise((r) => setTimeout(r, ms));
      let scrollWidth = 0;
      for (const frac of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
        const total = document.body.scrollHeight - window.innerHeight;
        window.scrollTo({ top: total * frac, behavior: 'instant' });
        await settle(450);
        scrollWidth = Math.max(scrollWidth, document.documentElement.scrollWidth);
      }
      return { scrollWidth, innerWidth: window.innerWidth };
    });
    const noOverflow = overflow.scrollWidth <= overflow.innerWidth + 2;

    await page.screenshot({ path: `${OUT}/matrix-${width}.png` });
    results.widths.push({ width, errors: [...errors], overflow, noOverflow });
    await page.close();
  }

  /* ---------------- 2. deep-link every slug ---------------- */
  for (const slug of SLUGS) {
    const page = await browser.newPage();
    const errors = freshErrorSink(page);
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    await page.goto(BASE + slug, { waitUntil: 'networkidle2', timeout: 40000 });
    await new Promise((r) => setTimeout(r, 2600));
    const slugName = slug === '/' ? 'root' : slug.slice(1);
    await page.screenshot({ path: `${OUT}/route-${slugName}.png` });
    results.routes.push({ slug, errors: [...errors] });
    await page.close();
  }
} finally {
  if (browser) await browser.close();
  server.kill();
}

/* ---------------------------- report ---------------------------- */
const totalErrors =
  results.widths.reduce((n, w) => n + w.errors.length, 0) +
  results.routes.reduce((n, r) => n + r.errors.length, 0);
const overflowFails = results.widths.filter((w) => !w.noOverflow);
const pass = totalErrors === 0 && overflowFails.length === 0;

const md = `# QA-REPORT — NEONFALL cross-device matrix

Generated ${new Date().toISOString()} · preview on \`:${PORT}\` (strictPort) · headless Chrome (SwiftShader WebGL).

## Result: ${pass ? '✅ PASS' : '❌ FAIL'}

- Total console / page / request errors: **${totalErrors}**
- Horizontal-overflow failures: **${overflowFails.length}**

## Responsive matrix (\`/\`)

| Width | scrollWidth | innerWidth | No horizontal scroll | Errors |
|---|---|---|---|---|
${results.widths
  .map(
    (w) =>
      `| ${w.width}px | ${w.overflow.scrollWidth} | ${w.overflow.innerWidth} | ${
        w.noOverflow ? '✅' : '❌'
      } | ${w.errors.length} |`
  )
  .join('\n')}

## Deep-linked routes (1440px)

| Route | Errors |
|---|---|
${results.routes.map((r) => `| \`${r.slug}\` | ${r.errors.length === 0 ? '✅ 0' : '❌ ' + r.errors.length} |`).join('\n')}

${
  totalErrors > 0
    ? '## Error detail\n\n' +
      [...results.widths.flatMap((w) => w.errors.map((e) => `- [${w.width}px] ${e}`)),
       ...results.routes.flatMap((r) => r.errors.map((e) => `- [${r.slug}] ${e}`))].join('\n')
    : '_No errors captured on any width or route._'
}

## Screenshots

- Responsive: \`qa/shots/matrix-{320,768,1440,3840}.png\`
- Routes: \`qa/shots/route-{root,worlds,level-01,level-02,arena,about}.png\`
`;

writeFileSync('qa/QA-REPORT.md', md);

console.log(`\nQA matrix: ${pass ? 'PASS' : 'FAIL'} — ${totalErrors} errors, ${overflowFails.length} overflow fails`);
for (const w of results.widths) {
  console.log(`  ${w.width}px: overflow=${w.noOverflow ? 'ok' : 'FAIL'} (${w.overflow.scrollWidth}<=${w.overflow.innerWidth}) errors=${w.errors.length}`);
}
for (const r of results.routes) {
  console.log(`  ${r.slug}: errors=${r.errors.length}`);
}
process.exit(pass ? 0 : 1);
