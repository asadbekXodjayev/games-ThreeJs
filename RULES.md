# RULES.md — build & QA notes (Ferrari car-materials showcase)

Measured on the production build (`npm run build`) on 2026-06-16.

## Measured bundle (gzip)

| Chunk | Raw | Gzip |
|---|---|---|
| `three` | 517.24 KB | **131.34 KB** |
| app `index` (incl. GLTF/Draco/RGBE loaders + OrbitControls) | 72.29 KB | 22.33 KB |
| CSS | 3.06 KB | 1.18 KB |
| `index.html` | 3.57 KB | 1.47 KB |
| **Initial JS total** | — | **≈153.7 KB gzip** |

The `three` chunk is split so it caches independently of app code. Runtime assets
(`ferrari.glb` ≈1.6 MB, `venice_sunset_1k.hdr` ≈1.4 MB, Draco decoder, AO PNG) are
static under `public/` and fetched after first paint behind the loading overlay —
**none of it is in the initial JS.**

## What it is

A port of the three.js [`webgl_materials_car`](https://threejs.org/examples/#webgl_materials_car)
example: a single-route, full-bleed WebGL showcase of a Ferrari 458 Italia with
clearcoat car paint, an HDR reflection environment, a baked contact shadow, a
turntable (spinning wheels + scrolling grid), `OrbitControls`, and a live Body /
Details / Glass colour configurator. `prefers-reduced-motion` freezes the wheel +
grid animation; DPR is clamped to ≤2.

## QA gate

Two harnesses, both reusing the headless-Chrome (`puppeteer-core`) setup:

- `node qa/smoke.mjs` — boots the preview, waits for the loader to hide (proof the
  Draco model parsed and every material/wheel mapping ran), confirms a live WebGL
  canvas, drives the Body colour picker, screenshots into `qa/shots/`, samples FPS,
  and asserts **0 console / page / request errors** (exit non-zero otherwise).
- `node qa/matrix.mjs` — starts its own strict-port preview on `:4182` (with a
  guard that aborts if a foreign app squats the port) and, for widths
  **320 / 768 / 1440 / 3840**, loads `/`, confirms the model loaded, captures
  console + pageerror + requestfailed, and asserts **no horizontal overflow**
  (`scrollWidth ≤ innerWidth + 2`). Writes `qa/QA-REPORT.md`.

> Note: headless SwiftShader FPS is software rasterisation and is **not**
> representative of GPU hardware — measure real frame rates on a device.

Screenshots are archived in `qa/shots/`.
