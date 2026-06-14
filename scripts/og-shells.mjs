// POST-BUILD: emit a per-slug static HTML shell so crawlers that hit a deep
// link (/level-01, /arena, …) get that stage's <title> + og:* tags instead of
// the generic index. Each shell is the *built* index.html with only the head
// meta swapped — same JS bundle, same hydration, just a crawler-friendly head.
// The vercel.json catch-all rewrite still serves the SPA for humans; these
// static files take priority for the exact paths.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { resolve } from 'path';

const DIST = resolve(process.cwd(), 'dist');
const INDEX = resolve(DIST, 'index.html');

if (!existsSync(INDEX)) {
  console.error('og-shells: dist/index.html not found — run `vite build` first.');
  process.exit(1);
}

const SITE = process.env.SITE_URL || 'https://neonfall.vercel.app';
const base = readFileSync(INDEX, 'utf8');

/** slug path → head metadata for that stage. */
const SLUGS = [
  { path: 'worlds', title: 'NEONFALL · World Hub',
    desc: 'Pick a world — three neon portals hovering over the grid.', og: 'worlds' },
  { path: 'level-01', title: 'NEONFALL · Neon Spire',
    desc: 'A low-poly tower that assembles itself block by block on scroll.', og: 'level-01' },
  { path: 'level-02', title: 'NEONFALL · Undergrid',
    desc: 'Drop below the floor into the humming wireframe deep.', og: 'level-02' },
  { path: 'arena', title: 'NEONFALL · The Arena',
    desc: 'Take the stick — a genuinely playable scout-ship arena.', og: 'arena' },
  { path: 'about', title: 'NEONFALL · The Build',
    desc: 'three.js + GSAP + Lenis — an arcade compiled in the browser.', og: 'about' },
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function swapHead(html, { title, desc, og, path }) {
  const url = `${SITE}/${path}`;
  const img = `${SITE}/og/${og}.svg`;
  return html
    // <title>
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    // name="description"
    .replace(/(<meta\s+name="description"\s+content=")[\s\S]*?(")/, `$1${esc(desc)}$2`)
    // og:title
    .replace(/(<meta\s+property="og:title"\s+content=")[\s\S]*?(")/, `$1${esc(title)}$2`)
    // og:description
    .replace(/(<meta\s+property="og:description"\s+content=")[\s\S]*?(")/, `$1${esc(desc)}$2`)
    // og:image
    .replace(/(<meta\s+property="og:image"\s+content=")[\s\S]*?(")/, `$1${img}$2`)
    // add og:url (after og:type if not present)
    .replace(/(<meta\s+property="og:type"\s+content="website"\s*\/>)/,
      `$1\n  <meta property="og:url" content="${url}" />`);
}

let n = 0;
for (const s of SLUGS) {
  const dir = resolve(DIST, s.path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, 'index.html'), swapHead(base, s));
  console.log(`  dist/${s.path}/index.html  →  ${s.title}`);
  n++;
}
console.log(`og-shells: wrote ${n} per-slug shells`);
