# NEONFALL — a scroll-driven arcade

A long-form, scroll-driven 3D web experience on the **gaming** theme, built with
Three.js. Scroll boots a machine, flies a neon world hub, assembles two low-poly
level dioramas, and hands you a genuinely playable arena before rolling the high
scores. Everything is procedural geometry lit with emissive neon and bloom — no
downloaded models, no stock screenshots.

This is app **2 of 5** in a series of award-targeted Three.js scroll experiences.
It reuses the engineering spine of app 1 (`cars-ThreeJs`) — Vite + TypeScript +
three + GSAP + Lenis, the adaptive-DPR `PerfManager`, the Lenis scroll → camera
choreography, the History-API slug router, the branded loader, the
IntersectionObserver reveal pattern, the accessible `/about` overlay, the
`prefers-reduced-motion` path, and the headless `qa/smoke.mjs` harness — but is a
visually and conceptually distinct app with its own design system and 3D scene.

## Design direction — "Arcade OS / CRT"

- **Palette (6 tokens):** void `#0d0717`, panel `#1a0f2e`, slate `#8a7da6`,
  paper `#f4ecff`, **magenta `#ff2e88`** (signature neon), mint `#26ffd1`,
  amber-XP `#ffd23f`. Each world re-tints the UI and the neon.
- **Type trio:** **Chakra Petch** (angular HUD display) / **Sora** (body) /
  **Space Mono** (telemetry + captions).
- **Signature element:** the **arena reticle** — a glowing combo/score ring that
  flies up during the playable chapter, paired with a CRT-scanline overlay across
  the whole canvas. The arena itself is the signature *moment*: a real, controllable
  scout ship + score orbs you sweep through with cursor, drag, or keyboard.

## The scene (6 chapters / slugs)

| Slug | Chapter | What the 3D does |
|---|---|---|
| `/` | Boot sequence | Wordmark hero; the grid floor powers on, motes drift, camera eases in from a wide sweep. |
| `/worlds` | World hub | Three glowing portal nodes hover and spin over the grid; camera looks down on the plane. |
| `/level-01` | Neon Spire | A tapered low-poly tower assembles block-by-block as you scroll; camera spirals it. |
| `/level-02` | Undergrid | Camera dives below the floor into an **instanced** wireframe pylon field. |
| `/arena` | The Arena | **Playable**: fly the scout ship (pointer / drag / arrows / WASD) through score orbs; combo + score bank live. |
| `/about` | Build & credits | Accessible overlay: stack, pipeline, gate notes. |

(`/outro` is the internal slug for the high-scores act that closes the scroll.)

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc (zero errors) + vite production build
npm run preview    # serve dist/ on :4173
npm run qa         # headless smoke test (needs the preview server running)
```

### QA smoke harness

`qa/smoke.mjs` launches headless Chrome (`puppeteer-core` resolved from the
sibling `threeJs/` install), boots the built site, captures every console / page /
request error, scrolls through all chapters, exercises the arena, screenshots each
state into `qa/shots/`, and samples FPS. It exits non-zero if any error fires.

```bash
npm run build
npm run preview -- --port 4173 --strictPort &
npm run qa
```

## Stack & deployment

- **Vite + vanilla three + GSAP + Lenis**, TypeScript strict mode.
- Slugs are deep-linkable via the History API; `vercel.json` rewrites all paths to
  `/` so the SPA shell hydrates the canvas on any URL. OG card at `/og/cover.svg`.
- Deploy target: `https://github.com/asadbekXodjayev/games-ThreeJs` → Vercel.

See `RULES.md` for the five acceptance gates with measured numbers, and
`CREDITS.md` for asset licensing (fully procedural — fonts only).
