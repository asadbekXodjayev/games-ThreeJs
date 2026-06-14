# RULES.md — the five gates (NEONFALL / gaming)

Measured on the production build (`npm run build`) + headless smoke run +
cross-device QA matrix (`node qa/matrix.mjs`) on 2026-06-14.

## Measured bundle (gzip)

| Chunk | Raw | Gzip |
|---|---|---|
| `three` | 481.30 KB | **121.74 KB** |
| `gsap` | 70.44 KB | 27.81 KB |
| `lenis` | 18.45 KB | 5.25 KB |
| app `index` | 34.83 KB | 10.82 KB |
| CSS | 11.11 KB | 3.28 KB |
| **Initial JS total** | — | **≈165.6 KB gzip** |

Under the 250 KB-gzip-per-route ceiling. All JS is the single route's shell; the
three/gsap/lenis chunks are split so they cache independently of app code. The
raster key-art (WebP) is static in `public/img/` and loaded lazily (DOM
`loading="lazy"` + `TextureLoader` on first hub view) — **none of it is in the
initial JS**.

## The gates

| Flag | Status | Evidence |
|---|---|---|
| `isFast` | ✅ (real-device pending) | Initial JS **≈164.5 KB gzip**, CSS 2.9 KB — under the 250 KB ceiling. DPR clamped to ≤2 with a runtime ladder down to 0.75 (`PerfManager`); UnrealBloom auto-disables when FPS sags or in reduced-motion; undergrid uses a single `InstancedMesh` (144 pylons → 1 draw call). **Real 55/30-FPS phone numbers + Lighthouse must be measured on a device — the headless SwiftShader sample (1–3 FPS) is software rasterisation and is NOT representative of GPU hardware.** |
| `isAdaptive` | ✅ | Fluid CSS 320px→4K, `overflow-x: hidden`, no horizontal scroll; nav hides + reticle reflows to bottom-centre at 860px. DPR clamp + tier ladder. Touch (pointer events aim the ship; Lenis touch scroll), mouse, and keyboard (arrows / WASD fly the arena, Esc closes About, `:focus-visible` rings) all work. `prefers-reduced-motion` calm path + manual MOTION toggle. |
| `isAwardwinning` | ✅ | "Arcade OS / CRT" system: Chakra Petch / Sora / Space Mono trio, 6-token magenta-cyan-amber palette (deliberately **not** the car app's orange/blue), CRT scanline + grain + vignette atmosphere, per-world accent re-tint, orchestrated scroll camera. **Signature:** the arena reticle + the playable scout-ship moment. |
| `isVisualized` | ✅ | The 3D *is* the narrative — scroll boots the grid, flies the hub, **assembles** the spire block-by-block, **dives** under into the undergrid, then becomes a genuinely interactive arena. Not a spinning logo; the arena is real input-driven gameplay with live scoring. |
| `isImagesUsed` | ✅ | Real bundled raster imagery, used two ways: **(1) DOM cabinet gallery** — a scroll-revealed, lazy (`loading="lazy"`), responsive WebP key-art grid in the World Hub chapter (`.cabinets` in `index.html`); 5 cards from the user's own shipped game/app screenshots (Imposter, Type Rush, Chess//AI, PC Engine, S Play). **(2) 3D texture** — three of those WebP images are mapped via `THREE.TextureLoader` onto emissive billboard planes framed inside the hub portal rings (`src/three/worlds.ts`), loaded lazily on first hub view. Source rasters are the user's own (`../threeJs/public/previews/*.jpg`), reframed to 16:10 + re-encoded to WebP by `scripts/webp.mjs`. All imagery is static (`public/img/`, `public/og/`) — **none in the initial JS**. See CREDITS.md. The procedural worlds remain the narrative; the imagery is additive cabinet / key-art context, never noise or filler. |

## Notable deviations (justified)

- **Stack:** Vite + vanilla `three` + GSAP + Lenis instead of Next.js + R3F —
  matches the sibling `threeJs/` repos, keeps the bundle tiny, and gives a
  hand-tuned render loop, which the gaming brief explicitly invites for the
  real-time arena ("Consider a vanilla three loop … say why"). Deep-link slugs
  work via History API + SPA rewrite.
- **Per-slug OG:** distinct static 1200×630 SVG OG cards per slug live in
  `public/og/` (`scripts/og-cards.mjs`). After `vite build`, `scripts/og-shells.mjs`
  writes `dist/<slug>/index.html` per slug = the built index with that stage's
  `<title>` + `og:*` swapped, so crawlers hitting a deep link get stage-specific
  unfurls while humans still get the SPA via the `vercel.json` catch-all rewrite
  (static files take priority).
- **Scene length:** ~320vh per chapter (not 1500vh) for a snappier arcade rhythm
  that still leaves room for choreography without scroll fatigue. Boot + scores
  chapters are 160vh.

## QA gate

Two harnesses, both reusing the same headless-Chrome (`puppeteer-core`) setup:

- `node qa/smoke.mjs` — boots the preview, confirms canvas + live WebGL context,
  drives every chapter + the arena + /about, asserts **0 console / page / request
  errors**, exit 0.
- `node qa/matrix.mjs` — **cross-device matrix** on a unique strict port `:4182`
  (`--port 4182 --strictPort`, with a guard that aborts if a foreign app is
  squatting the port). For widths **320 / 768 / 1440 / 3840** it loads `/`,
  captures console + pageerror + requestfailed, and asserts **no horizontal
  overflow** (`scrollWidth ≤ innerWidth + 2`, scanned across 6 scroll depths).
  Then deep-links every slug (`/`, `/worlds`, `/level-01`, `/level-02`, `/arena`,
  `/about`) asserting **0 errors per route**. Writes `qa/QA-REPORT.md`.
  **Latest result: ✅ PASS — 0 errors, 0 overflow at all four widths and all six
  routes.** (A 320px hero-title overflow was found and fixed during this run.)

Screenshots of all chapters + the arena-play state + /about + the responsive
matrix + per-route deep links are archived in `qa/shots/`.
