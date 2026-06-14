export interface Chapter {
  index: number;
  slug: string;
  label: string;
  /** telemetry name shown bottom-left */
  tele: string;
  /** per-world accent colour that re-tints the UI + neon */
  accent: string;
}

/** Chapters map 1:1 to the <section data-chapter> blocks in index.html. */
export const CHAPTERS: Chapter[] = [
  { index: 0, slug: '/', label: '01 · Boot', tele: '01 / BOOT SEQUENCE', accent: '#ff2e88' },
  { index: 1, slug: '/worlds', label: '02 · Hub', tele: '02 / WORLD HUB', accent: '#ff2e88' },
  { index: 2, slug: '/level-01', label: '03 · Spire', tele: '03 / NEON SPIRE', accent: '#26ffd1' },
  { index: 3, slug: '/level-02', label: '04 · Undergrid', tele: '04 / UNDERGRID', accent: '#ffd23f' },
  { index: 4, slug: '/arena', label: '05 · Arena', tele: '05 / THE ARENA', accent: '#ff2e88' },
  { index: 5, slug: '/outro', label: '06 · Scores', tele: '06 / HIGH SCORES', accent: '#26ffd1' },
];

export interface BoardRow {
  rank: string;
  name: string;
  score: string;
}

/** Static leaderboard — the live arena score is spliced in at the top at runtime. */
export const BOARD: BoardRow[] = [
  { rank: '01', name: 'V0ID.RUNNER', score: '482,900' },
  { rank: '02', name: 'NEON_KAZE', score: '451,220' },
  { rank: '03', name: 'GRIDLOCK', score: '398,070' },
  { rank: '04', name: 'PXL.WITCH', score: '312,560' },
  { rank: '05', name: 'OVERCLOCK', score: '288,140' },
  { rank: '06', name: 'STATIC.JAW', score: '204,880' },
];
