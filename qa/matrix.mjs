// Cross-device QA matrix. Starts the production preview on a unique strict port,
// then for each viewport width loads the car showcase, captures
// console/pageerror/requestfailed, asserts NO horizontal overflow, confirms the
// model loaded, and screenshots. Writes qa/QA-REPORT.md.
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

/* ------------- start the preview server (unique strict port) ------------- */
// Invoke the local vite bin with the current node binary — avoids the Windows
// `spawn npx.cmd EINVAL` issue and needs no shell.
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
        `preview server exited (port ${PORT} likely already in use). Free it first.\n${serverLog}`
      );
    }
    try {
      const res = await fetch(BASE + '/');
      if (res.ok) {
        // Guard: make sure WE bound the port, not a foreign squatter.
        const html = await res.text();
        if (!/Ferrari/.test(html)) {
          throw new Error(
            `port ${PORT} is serving a DIFFERENT app (not the car showcase). ` +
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

const results = { widths: [] };
let browser;

try {
  await waitForServer();
  browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  /* ---------------- responsive matrix on `/` ---------------- */
  for (const width of WIDTHS) {
    const page = await browser.newPage();
    const errors = freshErrorSink(page);
    await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
    await page.goto(BASE + '/', { waitUntil: 'networkidle2', timeout: 40000 });

    let modelLoaded = true;
    try {
      await page.waitForSelector('#loader.is-hidden', { timeout: 25000 });
    } catch {
      modelLoaded = false;
      errors.push('MODEL: loader never hid — ferrari.glb failed to load/parse');
    }
    await new Promise((r) => setTimeout(r, 1000));

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    const noOverflow = overflow.scrollWidth <= overflow.innerWidth + 2;

    await page.screenshot({ path: `${OUT}/matrix-${width}.png` });
    results.widths.push({ width, errors: [...errors], overflow, noOverflow, modelLoaded });
    await page.close();
  }
} finally {
  if (browser) await browser.close();
  server.kill();
}

/* ---------------------------- report ---------------------------- */
const totalErrors = results.widths.reduce((n, w) => n + w.errors.length, 0);
const overflowFails = results.widths.filter((w) => !w.noOverflow);
const pass = totalErrors === 0 && overflowFails.length === 0;

const md = `# QA-REPORT — Ferrari car showcase cross-device matrix

Generated ${new Date().toISOString()} · preview on \`:${PORT}\` (strictPort) · headless Chrome (SwiftShader WebGL).

## Result: ${pass ? '✅ PASS' : '❌ FAIL'}

- Total console / page / request errors: **${totalErrors}**
- Horizontal-overflow failures: **${overflowFails.length}**

## Responsive matrix (\`/\`)

| Width | Model loaded | scrollWidth | innerWidth | No horizontal scroll | Errors |
|---|---|---|---|---|---|
${results.widths
  .map(
    (w) =>
      `| ${w.width}px | ${w.modelLoaded ? '✅' : '❌'} | ${w.overflow.scrollWidth} | ${w.overflow.innerWidth} | ${
        w.noOverflow ? '✅' : '❌'
      } | ${w.errors.length} |`
  )
  .join('\n')}

${
  totalErrors > 0
    ? '## Error detail\n\n' +
      results.widths.flatMap((w) => w.errors.map((e) => `- [${w.width}px] ${e}`)).join('\n')
    : '_No errors captured on any width._'
}

## Screenshots

- Responsive: \`qa/shots/matrix-{320,768,1440,3840}.png\`
`;

writeFileSync('qa/QA-REPORT.md', md);

console.log(`\nQA matrix: ${pass ? 'PASS' : 'FAIL'} — ${totalErrors} errors, ${overflowFails.length} overflow fails`);
for (const w of results.widths) {
  console.log(`  ${w.width}px: model=${w.modelLoaded} overflow=${w.noOverflow ? 'ok' : 'FAIL'} errors=${w.errors.length}`);
}
process.exit(pass ? 0 : 1);
