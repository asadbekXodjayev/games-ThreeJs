import { CHAPTERS, BOARD } from '../data/chapters';

const $ = <T extends Element = HTMLElement>(id: string) =>
  document.getElementById(id) as unknown as T | null;

/** Inject the leaderboard rows (live arena score is spliced in by main). */
export function buildBoard(liveScore = 0): void {
  const grid = $('board-grid');
  if (!grid) return;
  const live = {
    rank: 'YOU',
    name: 'SCOUT.01',
    score: liveScore.toLocaleString('en-US'),
  };
  const rows = [live, ...BOARD].slice(0, 6);
  grid.innerHTML = rows
    .map(
      (r) =>
        `<li class="reveal"><span class="b-rank">${r.rank}</span><span class="b-name">${r.name}</span><span class="b-score">${r.score}</span></li>`
    )
    .join('');
}

/** Reveal-on-enter using IntersectionObserver (cheap, no scroll handler). */
export function observeReveals(): void {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      }
    },
    { threshold: 0.2 }
  );
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
}

/* ----------------------------- loader ----------------------------- */
export function setLoader(pct: number): void {
  const num = $('loader-num');
  const fill = $<HTMLElement>('loader-fill');
  const v = Math.round(pct);
  if (num) num.textContent = String(v);
  if (fill) fill.style.width = `${v}%`;
}

export function hideLoader(): void {
  $('loader')?.classList.add('is-done');
}

/* --------------------------- HUD updates -------------------------- */
const railFill = $<HTMLElement>('rail-fill');
const teleChapter = $('tele-chapter');
const teleReadout = $('tele-readout');

/** progress 0..1 across the whole experience. */
export function updateRail(progress: number): void {
  if (railFill) railFill.style.height = `${(progress * 100).toFixed(1)}%`;
}

let activeChapter = -1;
export function updateChapter(index: number): void {
  if (index === activeChapter) return;
  activeChapter = index;
  const ch = CHAPTERS[index];
  if (ch && teleChapter) teleChapter.textContent = ch.tele;
  if (ch) setAccent(ch.accent);

  CHAPTERS.forEach((c) => {
    const id = c.slug === '/' ? 'home' : c.slug.slice(1);
    const el = document.getElementById(`nav-${id}`);
    el?.classList.toggle('is-active', c.index === index);
  });
}

/** score/combo readout (bottom-centre). */
export function updateReadout(score: number, combo: number): void {
  if (teleReadout) {
    teleReadout.textContent = `SCORE ${String(score).padStart(6, '0')} · COMBO x${combo}`;
  }
}

/** set the global accent (re-tints UI neon). */
export function setAccent(hex: string): void {
  document.documentElement.style.setProperty('--accent', hex);
}

/* ----------------- signature: arena reticle ----------------------- */
const reticle = $('reticle');
const reticleArc = $<SVGElement>('reticle-arc');
const reticleCombo = $('reticle-combo');
const reticleScore = $('reticle-score');
const ARC_LEN = 578;

export function setReticleLive(live: boolean): void {
  reticle?.classList.toggle('is-live', live);
}

/** Update the reticle ring/combo/score. comboNorm 0..1 fills the arc. */
export function updateReticle(score: number, combo: number, comboNorm: number): void {
  if (reticleArc) reticleArc.style.strokeDashoffset = String(ARC_LEN * (1 - clamp01(comboNorm)));
  if (reticleCombo) reticleCombo.textContent = `x${combo}`;
  if (reticleScore) reticleScore.textContent = String(score).padStart(6, '0');
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/* ------------------------- motion toggle -------------------------- */
export function bindMotionToggle(onChange: (reduced: boolean) => void): boolean {
  const btn = $<HTMLButtonElement>('motion-toggle');
  const state = $('motion-state');
  let reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sync = () => {
    if (state) state.textContent = reduced ? '[CALM]' : '[FULL]';
    btn?.setAttribute('aria-pressed', String(reduced));
  };
  btn?.addEventListener('click', () => {
    reduced = !reduced;
    sync();
    onChange(reduced);
  });
  sync();
  return reduced;
}
