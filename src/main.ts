import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import Lenis from 'lenis';
import gsap from 'gsap';

import './style.css';
import { Arcade } from './three/arcade';
import { Worlds } from './three/worlds';
import { PerfManager } from './three/perf';
import { CHAPTERS } from './data/chapters';
import {
  buildBoard, observeReveals, setLoader, hideLoader, updateRail, updateChapter,
  updateReadout, updateReticle, setReticleLive, bindMotionToggle,
} from './ui/hud';

/* ----------------------- small math helpers ----------------------- */
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ----------------------- camera keyframes ------------------------- */
interface Key { pos: [number, number, number]; tgt: [number, number, number]; fov: number; }
const KEYS: Key[] = [
  { pos: [0, 1.4, 9.5], tgt: [0, 0.6, 0], fov: 42 }, // 0 boot
  { pos: [0, 5.2, 8.5], tgt: [0, 0.4, 0], fov: 46 }, // 1 hub (look down on plane)
  { pos: [4.6, 2.6, 6.2], tgt: [0, 1.6, 0], fov: 44 }, // 2 spire (orbit up)
  { pos: [0, -0.6, 7.0], tgt: [0, 0.4, 0], fov: 50 }, // 3 undergrid (dive under)
  { pos: [0, 0.0, 8.2], tgt: [0, 0, 0], fov: 40 }, // 4 arena (face playfield)
  { pos: [0, 1.6, 9.0], tgt: [0, 0.4, 0], fov: 42 }, // 5 high scores
];

const _pos = new THREE.Vector3();
const _tgt = new THREE.Vector3();
function sampleCamera(s: number, pos: THREE.Vector3, tgt: THREE.Vector3, out: { fov: number }): void {
  const i = Math.max(0, Math.min(Math.floor(s), KEYS.length - 2));
  const f = s - i < 0 ? 0 : Math.min(s - i, 1);
  const e = f * f * (3 - 2 * f);
  const a = KEYS[i];
  const b = KEYS[i + 1];
  pos.set(lerp(a.pos[0], b.pos[0], e), lerp(a.pos[1], b.pos[1], e), lerp(a.pos[2], b.pos[2], e));
  tgt.set(lerp(a.tgt[0], b.tgt[0], e), lerp(a.tgt[1], b.tgt[1], e), lerp(a.tgt[2], b.tgt[2], e));
  out.fov = lerp(a.fov, b.fov, e);
}

/* =========================== boot ================================= */
async function boot(): Promise<void> {
  const app = document.getElementById('app');
  if (!app) throw new Error('missing #app');

  let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* renderer */
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  app.appendChild(renderer.domElement);

  const perf = new PerfManager(renderer);

  /* scene + camera */
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 1.4, 9.5);
  scene.add(camera);

  const arcade = new Arcade(scene);
  const worlds = new Worlds();
  scene.add(worlds.group);

  /* post-processing (bloom for the neon glow — the whole point) */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.85, 0.6, 0.6
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  /* arena collect FX → flash the rim light to the orb colour */
  worlds.onCollect = (color) => {
    if (reducedMotion) return;
    gsap.fromTo(bloom, { strength: 1.5 }, { strength: 0.85, duration: 0.45, ease: 'power2.out' });
    arcade.rim.color.copy(color);
  };

  /* ----------------------------- UI ----------------------------- */
  buildBoard(0);
  observeReveals();
  reducedMotion = bindMotionToggle((r) => {
    reducedMotion = r;
    bloom.enabled = !r;
  });

  /* --------------------------- lenis ---------------------------- */
  const lenis = new Lenis({ lerp: reducedMotion ? 1 : 0.09, smoothWheel: !reducedMotion });
  let progress = 0; // 0..1 across the whole page
  lenis.on('scroll', (e: { progress: number }) => {
    progress = clamp01(e.progress);
  });

  /* --------------------------- router --------------------------- */
  const sections = Array.from(document.querySelectorAll<HTMLElement>('.chapter'));
  const aboutPage = document.getElementById('about')!;
  let aboutOpen = false;

  function openAbout(push = true): void {
    if (aboutOpen) return;
    aboutOpen = true;
    aboutPage.setAttribute('aria-hidden', 'false');
    document.body.dataset.route = 'about';
    if (push) history.pushState(null, '', '/about');
    gsap.set(aboutPage, { visibility: 'visible' });
    gsap.fromTo(aboutPage, { clipPath: 'inset(100% 0 0 0)' },
      { clipPath: 'inset(0% 0 0 0)', duration: reducedMotion ? 0.001 : 0.8, ease: 'expo.inOut' });
    aboutPage.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-in'));
  }
  function closeAbout(push = true): void {
    if (!aboutOpen) return;
    aboutOpen = false;
    aboutPage.setAttribute('aria-hidden', 'true');
    document.body.dataset.route = 'home';
    if (push) history.pushState(null, '', currentSlug());
    gsap.to(aboutPage, {
      clipPath: 'inset(0 0 100% 0)', duration: reducedMotion ? 0.001 : 0.65, ease: 'expo.inOut',
      onComplete: () => gsap.set(aboutPage, { visibility: 'hidden' }),
    });
  }

  function scrollToSlug(slug: string, immediate = false): void {
    const el = sections.find((s) => s.dataset.slug === slug);
    if (!el) return;
    const target = el.offsetTop + el.offsetHeight * 0.4 - window.innerHeight * 0.5;
    lenis.scrollTo(Math.max(0, target), { immediate, duration: immediate ? 0 : 1.1 });
  }

  function currentSlug(): string {
    const idx = Math.round(progress * (sections.length - 1));
    return sections[Math.min(idx, sections.length - 1)]?.dataset.slug ?? '/';
  }

  function navigate(href: string): void {
    if (href === '/about') { openAbout(); return; }
    if (aboutOpen) closeAbout(false);
    history.pushState(null, '', href);
    scrollToSlug(href);
  }

  document.querySelectorAll<HTMLAnchorElement>('a[data-route-link]').forEach((a) => {
    a.addEventListener('click', (e) => { e.preventDefault(); navigate(a.getAttribute('href') ?? '/'); });
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && aboutOpen) closeAbout(); });
  window.addEventListener('popstate', () => {
    const path = location.pathname;
    if (path === '/about') openAbout(false);
    else { if (aboutOpen) closeAbout(false); scrollToSlug(path); }
  });

  /* ----------------------- arena input -------------------------- */
  // pointer (mouse / touch) aims the ship; arrow keys / WASD also fly it.
  const aimTarget = new THREE.Vector2(0, 0);
  const keys = { up: false, down: false, left: false, right: false };
  let arenaActive = false;

  window.addEventListener('pointermove', (e) => {
    if (!arenaActive) return;
    aimTarget.x = (e.clientX / window.innerWidth) * 2 - 1;
    aimTarget.y = -((e.clientY / window.innerHeight) * 2 - 1);
  });
  window.addEventListener('keydown', (e) => {
    switch (e.key) {
      case 'ArrowUp': case 'w': case 'W': keys.up = true; break;
      case 'ArrowDown': case 's': case 'S': keys.down = true; break;
      case 'ArrowLeft': case 'a': case 'A': keys.left = true; break;
      case 'ArrowRight': case 'd': case 'D': keys.right = true; break;
    }
  });
  window.addEventListener('keyup', (e) => {
    switch (e.key) {
      case 'ArrowUp': case 'w': case 'W': keys.up = false; break;
      case 'ArrowDown': case 's': case 'S': keys.down = false; break;
      case 'ArrowLeft': case 'a': case 'A': keys.left = false; break;
      case 'ArrowRight': case 'd': case 'D': keys.right = false; break;
    }
  });

  /* ----------------------- mouse parallax ----------------------- */
  const mouse = new THREE.Vector2();
  window.addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
  });

  /* --------------------------- loading -------------------------- */
  // geometry is procedural, so "loading" is the fonts + warmup.
  await document.fonts.ready.catch(() => undefined);
  for (let i = 0; i <= 100; i += 8) { setLoader(i); await frame(); }
  setLoader(100);
  hideLoader();

  // deep-link on first load
  const initial = location.pathname;
  if (initial === '/about') openAbout(false);
  else if (initial !== '/') scrollToSlug(initial, true);

  // intro: camera eases from a wide power-on sweep
  if (!reducedMotion) {
    camera.position.set(0, 4, 16);
    gsap.to(camera.position, { x: 0, y: 1.4, z: 9.5, duration: 2.0, ease: 'expo.out' });
  }

  /* --------------------------- render --------------------------- */
  const clock = new THREE.Clock();
  const fovObj = { fov: 42 };
  let lastChapter = -1;
  let boardScore = -1;

  renderer.setAnimationLoop((time) => {
    lenis.raf(time);
    const dt = Math.min(clock.getDelta(), 0.05);

    // scene-space progress in chapter units (0 .. N-1)
    const s = progress * (sections.length - 1);
    const chapter = Math.round(s);

    // swap the visible world on chapter change
    if (chapter !== lastChapter) {
      lastChapter = chapter;
      worlds.setActiveWorld(chapter);
      const accent = CHAPTERS[chapter]?.accent ?? '#ff2e88';
      arcade.setAccent(accent);
    }

    // camera from keyframes + parallax
    sampleCamera(s, _pos, _tgt, fovObj);
    if (!reducedMotion) {
      _pos.x += mouse.x * 0.5;
      _pos.y += -mouse.y * 0.3;
    }
    camera.position.lerp(_pos, reducedMotion ? 1 : 0.08);
    camera.lookAt(_tgt);
    if (Math.abs(camera.fov - fovObj.fov) > 0.01) {
      camera.fov = lerp(camera.fov, fovObj.fov, 0.1);
      camera.updateProjectionMatrix();
    }

    // ambient world life
    arcade.update(dt, time, reducedMotion);

    // per-world animation
    if (chapter === 1) worlds.updateHub(dt, time, reducedMotion);
    if (chapter === 2) {
      const local = clamp01((s - 1.5) / 1.0); // assemble across ch2 region
      worlds.updateSpire(local, dt, reducedMotion);
    }
    if (chapter === 3) worlds.updateUnder(dt, reducedMotion);

    // arena (signature interactive moment)
    arenaActive = chapter === 4;
    setReticleLive(arenaActive);
    if (arenaActive) {
      // blend keyboard aim into the pointer target
      const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const ky = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
      if (kx || ky) {
        aimTarget.x = clamp01((aimTarget.x + kx * dt * 1.6 + 1) / 2) * 2 - 1;
        aimTarget.y = clamp01((aimTarget.y + ky * dt * 1.6 + 1) / 2) * 2 - 1;
      }
      worlds.aim.lerp(aimTarget, 0.2);
      worlds.updateArena(dt, reducedMotion);
      const comboNorm = Math.min(worlds.combo / 12, 1);
      updateReticle(worlds.score, worlds.combo, comboNorm);
    }

    // HUD
    updateRail(progress);
    updateChapter(chapter);
    updateReadout(worlds.score, worlds.combo);

    // refresh leaderboard once we reach the scores chapter
    if (chapter === 5 && worlds.score !== boardScore) {
      boardScore = worlds.score;
      buildBoard(worlds.score);
    }

    // adaptive quality → toggle bloom off when degraded
    if (perf.tick()) bloom.enabled = !perf.isDegraded && !reducedMotion;

    if (bloom.enabled) composer.render();
    else renderer.render(scene, camera);
  });

  /* --------------------------- resize --------------------------- */
  window.addEventListener('resize', () => {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloom.setSize(w, h);
  });
}

function frame(): Promise<void> {
  return new Promise((r) => requestAnimationFrame(() => r()));
}

void boot();
