# Ferrari 458 Italia — open-world drive

An interactive 3D **open-world driving** experience built with **Three.js**. Drive a
Ferrari 458 Italia across canvas-textured terrain under an automatic day↔night sky,
hit trampolines and ramps to launch into the air, and toggle rain. The car +
car-paint materials come from the official
[`webgl_materials_car`](https://threejs.org/examples/#webgl_materials_car) example.

## Controls

`↑↓` drive / brake-reverse · `←→` steer · `C` chase-cam ⇄ free orbit · `R` rain.
Trampolines bounce you up; ramps launch you.

## What's on screen

- **Drivable car:** arcade handling — throttle, coast-to-stop drag, speed-scaled
  steering, spinning + steering wheels, body lean, and a jump/air model with gravity.
- **Open world:** big plane with a procedurally drawn **`CanvasTexture`** terrain
  (no image asset). Trampolines + ramps as obstacles. No trees or buildings.
- **The sky is the only "real" thing:** `THREE.Sky` sun + atmosphere on a slow
  day↔night cycle, a moon, a `Points` star field, drifting cloud sprites, and a
  `Points` rain system (toggle with `R`). Lighting + reflections are derived from
  the sky — **no HDR download**.
- **Built for FPS:** cheap glass (no transmission pass), throttled PMREM env,
  particle `Points`, and adaptive pixel-ratio.
- **Live configurator:** three native colour pickers (Body / Details / Glass).
- **Draco-compressed GLB** loaded via `GLTFLoader` + `DRACOLoader`, decoder served
  locally from `/public/draco/`.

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
