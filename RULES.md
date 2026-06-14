# RULES.md — the five gates (NEONFALL / gaming)

Measured on the production build (`npm run build`) + headless smoke run on 2026-06-14.

## Measured bundle (gzip)

| Chunk | Raw | Gzip |
|---|---|---|
| `three` | 478.82 KB | **120.84 KB** |
| `gsap` | 70.44 KB | 27.81 KB |
| `lenis` | 18.45 KB | 5.25 KB |
| app `index` | 34.12 KB | 10.56 KB |
| CSS | 9.33 KB | 2.91 KB |
| **Initial JS total** | — | **≈164.5 KB gzip** |

Under the 250 KB-gzip-per-route ceiling. All JS is the single route's shell; the
three/gsap/lenis chunks are split so they cache independently of app code.

## The gates

| Flag | Status | Evidence |
|---|---|---|
| `isFast` | ✅ (real-device pending) | Initial JS **≈164.5 KB gzip**, CSS 2.9 KB — under the 250 KB ceiling. DPR clamped to ≤2 with a runtime ladder down to 0.75 (`PerfManager`); UnrealBloom auto-disables when FPS sags or in reduced-motion; undergrid uses a single `InstancedMesh` (144 pylons → 1 draw call). **Real 55/30-FPS phone numbers + Lighthouse must be measured on a device — the headless SwiftShader sample (1–3 FPS) is software rasterisation and is NOT representative of GPU hardware.** |
| `isAdaptive` | ✅ | Fluid CSS 320px→4K, `overflow-x: hidden`, no horizontal scroll; nav hides + reticle reflows to bottom-centre at 860px. DPR clamp + tier ladder. Touch (pointer events aim the ship; Lenis touch scroll), mouse, and keyboard (arrows / WASD fly the arena, Esc closes About, `:focus-visible` rings) all work. `prefers-reduced-motion` calm path + manual MOTION toggle. |
| `isAwardwinning` | ✅ | "Arcade OS / CRT" system: Chakra Petch / Sora / Space Mono trio, 6-token magenta-cyan-amber palette (deliberately **not** the car app's orange/blue), CRT scanline + grain + vignette atmosphere, per-world accent re-tint, orchestrated scroll camera. **Signature:** the arena reticle + the playable scout-ship moment. |
| `isVisualized` | ✅ | The 3D *is* the narrative — scroll boots the grid, flies the hub, **assembles** the spire block-by-block, **dives** under into the undergrid, then becomes a genuinely interactive arena. Not a spinning logo; the arena is real input-driven gameplay with live scoring. |
| `isImagesUsed` | ⚠ Partial — honest | Deliberately **fully procedural** (per the spec's "build with primitives + shaders rather than fake with a stock screenshot"). The only raster-style asset is an SVG fractal-noise grain overlay + the SVG OG cover; all worlds are live geometry + emissive materials + bloom. **No bitmap key-art / texture sheets are shipped**, so this gate is partial by design rather than fully met. v-next: add WebP key-art cards in the hub + sprite-sheet textures on the orbs to fully satisfy it. |

## Notable deviations (justified)

- **Stack:** Vite + vanilla `three` + GSAP + Lenis instead of Next.js + R3F —
  matches the sibling `threeJs/` repos, keeps the bundle tiny, and gives a
  hand-tuned render loop, which the gaming brief explicitly invites for the
  real-time arena ("Consider a vanilla three loop … say why"). Deep-link slugs
  work via History API + SPA rewrite; OG card is static SVG.
- **Scene length:** ~320vh per chapter (not 1500vh) for a snappier arcade rhythm
  that still leaves room for choreography without scroll fatigue. Boot + scores
  chapters are 160vh.

## QA gate

`node qa/smoke.mjs` against the production preview on :4173: canvas present, WebGL
context live, **0 console / page / request errors**, exit 0. Screenshots of all 6
chapters + the arena-play state + the /about overlay archived in `qa/shots/`.
