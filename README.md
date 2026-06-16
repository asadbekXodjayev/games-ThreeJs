# Ferrari 458 Italia — car-materials showcase

An interactive 3D car-paint showcase built with **Three.js** — a faithful port of
the official [`webgl_materials_car`](https://threejs.org/examples/#webgl_materials_car)
example, packaged as a Vite + TypeScript app. Orbit a Ferrari 458 Italia on a
turntable, watch the clearcoat catch an HDR environment, and retint the body,
details, and glass live.

## What's on screen

- **Draco-compressed GLB** (`ferrari.glb`) loaded via `GLTFLoader` + `DRACOLoader`,
  with the Draco decoder served locally from `/public/draco/` (no CDN dependency).
- **HDR environment** (`venice_sunset_1k.hdr`) drives the reflections; ACES
  filmic tone mapping at exposure 0.85.
- **Car-paint materials:** `MeshPhysicalMaterial` clearcoat body, metallic detail
  trim/rims, and transmission glass.
- **Motion:** spinning wheels + a scrolling grid sell the turntable; `OrbitControls`
  (with damping) let you orbit and zoom. `prefers-reduced-motion` freezes the
  wheel/grid animation.
- **Live configurator:** three native colour pickers (Body / Details / Glass) retint
  the materials in real time.
- **Baked AO contact shadow** under the car (`ferrari_ao.png`).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc (zero errors) + vite production build
npm run preview    # serve dist/ on :4173
npm run qa         # headless smoke test (needs the preview server running)
npm run qa:matrix  # cross-device responsive matrix → qa/QA-REPORT.md
```

### QA harness

`qa/smoke.mjs` launches headless Chrome (`puppeteer-core` resolved from the sibling
`threeJs/` install), boots the built showcase, captures every console / page /
request error, confirms the WebGL canvas + that the model loaded (the loader only
hides inside `GLTFLoader`'s success callback), drives the Body colour picker,
screenshots into `qa/shots/`, and samples FPS. It exits non-zero on any error.

```bash
npm run build
npm run preview -- --port 4173 --strictPort &
npm run qa
```

`qa/matrix.mjs` starts its own strict-port preview and checks `/` across
320 / 768 / 1440 / 3840 px for horizontal overflow + errors, writing
`qa/QA-REPORT.md`.

## Stack & deployment

- **Vite + vanilla Three.js**, TypeScript strict mode.
- `vercel.json` rewrites all paths to `/` so the single-page shell serves on any
  URL. OG card at `/og/cover.svg`.

## Credits

Ferrari 458 Italia model by
[vicent091036](https://sketchfab.com/models/57bf6cc56931426e87494f554df1dab6).
Ported from the three.js `webgl_materials_car` example. See `CREDITS.md` for asset
licensing.
