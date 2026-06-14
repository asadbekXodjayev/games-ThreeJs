// Generate one distinct, on-brand 1200x630 OG card per slug (SVG → public/og).
// Each card carries the NEONFALL CRT look (grid floor, vignette, scanlines) but
// a per-slug accent + title so social unfurls read as that stage. Run once.
import { mkdirSync, writeFileSync } from 'fs';
import { resolve } from 'path';

const OUT = resolve(process.cwd(), 'public/og');
mkdirSync(OUT, { recursive: true });

const VOID = '#0d0717';
const PAPER = '#f4ecff';
const SLATE = '#8a7da6';

/** slug → { file, accent, stage, title, sub } */
const CARDS = [
  { file: 'home', accent: '#ff2e88', stage: '01 · BOOT SEQUENCE',
    title: 'NEONFALL', sub: 'A machine waking up. Scroll, and the grid powers on.' },
  { file: 'worlds', accent: '#ff2e88', stage: '02 · WORLD HUB',
    title: 'WORLD HUB', sub: 'Pick a world. Three neon portals over the grid.' },
  { file: 'level-01', accent: '#26ffd1', stage: '03 · NEON SPIRE',
    title: 'NEON SPIRE', sub: 'A low-poly tower that assembles block by block.' },
  { file: 'level-02', accent: '#ffd23f', stage: '04 · UNDERGRID',
    title: 'UNDERGRID', sub: 'Dive below into the humming wireframe deep.' },
  { file: 'arena', accent: '#ff2e88', stage: '05 · THE ARENA',
    title: 'THE ARENA', sub: 'Take the stick. A genuinely playable scout-ship run.' },
  { file: 'about', accent: '#26ffd1', stage: 'ABOUT THIS BUILD',
    title: 'THE BUILD', sub: 'three.js · GSAP · Lenis — an arcade compiled in the browser.' },
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function gridLines(accent) {
  // perspective floor lines toward a vanishing point bottom-centre
  let v = '';
  for (let i = -10; i <= 10; i++) {
    const x = 600 + i * 120;
    v += `<line x1="${x}" y1="420" x2="600" y2="640" stroke="${accent}" stroke-width="1.4" opacity="0.32"/>`;
  }
  let h = '';
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const y = 420 + t * t * 220;
    h += `<line x1="0" y1="${y}" x2="1200" y2="${y}" stroke="${accent}" stroke-width="1.4" opacity="${(0.35 - t * 0.25).toFixed(2)}"/>`;
  }
  return v + h;
}

for (const c of CARDS) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="80%">
      <stop offset="0%" stop-color="#1a0f2e"/>
      <stop offset="100%" stop-color="${VOID}"/>
    </radialGradient>
    <radialGradient id="glow" cx="50%" cy="42%" r="55%">
      <stop offset="0%" stop-color="${c.accent}" stop-opacity="0.30"/>
      <stop offset="100%" stop-color="${c.accent}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="vig" x1="0" y1="0" x2="0" y2="1">
      <stop offset="55%" stop-color="#000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000" stop-opacity="0.55"/>
    </linearGradient>
    <pattern id="scan" width="1" height="3" patternUnits="userSpaceOnUse">
      <rect width="1" height="1" fill="#fff" opacity="0.04"/>
    </pattern>
  </defs>

  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <g clip-path="inset(0)">${gridLines(c.accent)}</g>
  <rect width="1200" height="630" fill="url(#vig)"/>
  <rect width="1200" height="630" fill="url(#scan)"/>

  <!-- NEONFALL glyph mark -->
  <g transform="translate(96,86)" stroke="${c.accent}" stroke-width="6"
     stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="M0 0 L0 44 M0 0 L28 44 M28 0 L28 44"/>
  </g>
  <text x="150" y="120" fill="${PAPER}" font-family="'Chakra Petch',system-ui,sans-serif"
    font-weight="700" font-size="26" letter-spacing="6">NEONFALL</text>

  <text x="96" y="300" fill="${c.accent}" font-family="'Space Mono',monospace"
    font-size="26" letter-spacing="8">${esc(c.stage)}</text>
  <text x="92" y="420" fill="${PAPER}" font-family="'Chakra Petch',system-ui,sans-serif"
    font-weight="700" font-size="116" letter-spacing="2">${esc(c.title)}</text>
  <text x="96" y="478" fill="${SLATE}" font-family="'Sora',system-ui,sans-serif"
    font-size="30">${esc(c.sub)}</text>

  <text x="96" y="588" fill="${SLATE}" font-family="'Space Mono',monospace"
    font-size="20" letter-spacing="4">A SCROLL-DRIVEN THREE.JS ARCADE</text>
</svg>`;
  writeFileSync(resolve(OUT, `${c.file}.svg`), svg.trim());
  console.log(`  og/${c.file}.svg`);
}
console.log('done');
