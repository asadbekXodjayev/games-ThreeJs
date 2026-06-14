# CREDITS — NEONFALL

## 3D content

All 3D **geometry** is procedural, authored in code with Three.js primitives —
no downloaded models, HDRIs, or photogrammetry. The only bitmap textures are the
user's own game screenshots (see "Raster imagery" below).

| Asset | Source | License |
|---|---|---|
| Grid floor, hub portals, Neon Spire, Undergrid pylons, arena ship + orbs | Procedural — `src/three/arcade.ts`, `src/three/worlds.ts` | Original (this repo) |
| Neon reflections / lighting | Three.js lights + emissive materials + `UnrealBloomPass` | Three.js (MIT) |
| Grain overlay | Inline SVG `feTurbulence` fractal noise (CSS data URI) | Original (this repo) |
| Favicon | Inline SVG, hand-authored | Original (this repo) |

## Raster imagery (isImagesUsed)

All raster imagery is the **user's own work** — screenshots of web apps the user
built — reused here with permission as arcade "cabinet" key-art. Sourced from
`../threeJs/public/previews/`, reframed to a 16:10 crop and re-encoded to WebP
(headless-Chrome canvas encoder, `scripts/webp.mjs`). No third-party stock.

| Asset | Used as | Source | License |
|---|---|---|---|
| `public/img/imposter.webp` | DOM cabinet card + hub portal #3 texture | User's "Imposter" app screenshot | Owned by user |
| `public/img/type-game.webp` | DOM cabinet card + hub portal #2 texture | User's "Typing Test" app screenshot | Owned by user |
| `public/img/chess-bot.webp` | DOM cabinet card + hub portal #1 texture | User's "Chess vs AI" app screenshot | Owned by user |
| `public/img/game-store.webp` | DOM cabinet card | User's "PC Engine" store screenshot | Owned by user |
| `public/img/tv-app.webp` | DOM cabinet card | User's "S Play" TV-UI screenshot | Owned by user |
| `public/img/*.jpg` | Fallback / source rasters | Same originals (copied) | Owned by user |
| `public/og/{home,worlds,level-01,level-02,arena,about}.svg` | Per-slug 1200×630 OG cards | Self-generated, `scripts/og-cards.mjs` | Original (this repo) |
| `public/og/cover.svg` | Legacy OG cover | Inline SVG, hand-authored | Original (this repo) |

Where the imagery appears:
- **DOM gallery** — a scroll-revealed, lazy-loaded (`loading="lazy"`), responsive
  WebP cabinet grid in the World Hub chapter (`index.html` `.cabinets`).
- **3D texture** — the three WebP key-art images are mapped (via
  `THREE.TextureLoader`) onto emissive billboard planes framed inside the hub
  portal rings (`src/three/worlds.ts`), loaded lazily when the hub first shows.

## Fonts (Google Fonts — Open Font License)

| Font | Role | License |
|---|---|---|
| [Chakra Petch](https://fonts.google.com/specimen/Chakra+Petch) | Display | SIL Open Font License 1.1 |
| [Sora](https://fonts.google.com/specimen/Sora) | Body | SIL Open Font License 1.1 |
| [Space Mono](https://fonts.google.com/specimen/Space+Mono) | Mono / telemetry | SIL Open Font License 1.1 |

## Libraries

| Library | License |
|---|---|
| [three](https://github.com/mrdoob/three.js) | MIT |
| [gsap](https://github.com/greensock/GSAP) | GreenSock standard "no charge" license |
| [lenis](https://github.com/darkroomengineering/lenis) | MIT |
| [vite](https://github.com/vitejs/vite), [typescript](https://github.com/microsoft/TypeScript) | MIT / Apache-2.0 |
| [puppeteer-core](https://github.com/puppeteer/puppeteer) (dev/QA only) | Apache-2.0 |

## Copy

All on-screen copy is original, written for this project in an arcade voice.
The leaderboard names and scores are fictional.
