# CREDITS — Ferrari car-materials showcase

## 3D content

| Asset | Source | License |
|---|---|---|
| `public/models/ferrari.glb` | Ferrari 458 Italia model by [vicent091036](https://sketchfab.com/models/57bf6cc56931426e87494f554df1dab6), as distributed in the [three.js examples](https://github.com/mrdoob/three.js/tree/master/examples/models/gltf) | See model page / three.js examples |
| `public/models/ferrari_ao.png` | Baked ambient-occlusion contact shadow, from the three.js examples | Three.js (MIT) |
| `public/draco/gltf/*` | Draco decoder (`draco_decoder.js/.wasm`, `draco_wasm_wrapper.js`), copied from the `three` npm package | Apache-2.0 (Google Draco) |
| Car materials | `src/main.ts` — from the three.js `webgl_materials_car` example | Three.js (MIT) |
| Sky / sun / atmosphere | `three/addons/objects/Sky.js` (`src/world/sky.ts`) | Three.js (MIT) |
| Ground terrain, stars, clouds, rain | Procedural — drawn on canvas / `Points` / `Sprite` (`src/world/*`) | Original (this repo) |
| Driving, jump physics, obstacles | `src/main.ts`, `src/world/obstacles.ts` | Original (this repo) |
| Favicon, `public/og/cover.svg` | Inline / hand-authored SVG | Original (this repo) |

The implementation is a port of the official three.js example
[`webgl_materials_car`](https://threejs.org/examples/#webgl_materials_car).

## Fonts (Google Fonts — Open Font License)

| Font | Role | License |
|---|---|---|
| [Sora](https://fonts.google.com/specimen/Sora) | UI / display | SIL Open Font License 1.1 |
| [Space Mono](https://fonts.google.com/specimen/Space+Mono) | Mono / labels | SIL Open Font License 1.1 |

## Libraries

| Library | License |
|---|---|
| [three](https://github.com/mrdoob/three.js) | MIT |
| [vite](https://github.com/vitejs/vite), [typescript](https://github.com/microsoft/TypeScript) | MIT / Apache-2.0 |
| [puppeteer-core](https://github.com/puppeteer/puppeteer) (dev/QA only) | Apache-2.0 |

## Copy

All on-screen copy is original, written for this project.
