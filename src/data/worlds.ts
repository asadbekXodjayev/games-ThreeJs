/** Hub world nodes — each a portal placed over the hub plane. */
export interface World {
  name: string;
  hex: string;
  /** position offset on the hub plane (x, z) */
  pos: [number, number];
}

export const WORLDS: World[] = [
  { name: 'NEON SPIRE', hex: '#26ffd1', pos: [-3.2, -0.5] },
  { name: 'UNDERGRID', hex: '#ffd23f', pos: [0, 1.0] },
  { name: 'THE ARENA', hex: '#ff2e88', pos: [3.2, -0.5] },
];
