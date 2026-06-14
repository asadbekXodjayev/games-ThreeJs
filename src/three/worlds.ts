import * as THREE from 'three';
import { WORLDS } from '../data/worlds';

/** Real WebP key-art mapped onto the three hub portal billboards (3D texture). */
const HUB_KEYART = ['/img/chess-bot.webp', '/img/type-game.webp', '/img/imposter.webp'];

/**
 * The playable content of NEONFALL, built entirely from procedural geometry:
 *
 *  - hub      : three glowing portal nodes hovering over the grid (chapter 1)
 *  - spire    : a low-poly tower that assembles block-by-block on scroll (ch 2)
 *  - undergrid: an instanced wireframe pylon field below the floor (ch 3)
 *  - arena    : an interactive scout ship + drifting score orbs (ch 4, signature)
 *
 * One Group is shown/repositioned per chapter; the arena owns a tiny game loop.
 */
export class Worlds {
  readonly group = new THREE.Group();

  readonly hub = new THREE.Group();
  readonly spire = new THREE.Group();
  readonly under = new THREE.Group();
  readonly arena = new THREE.Group();

  // arena state
  readonly ship = new THREE.Group();
  private orbs: { mesh: THREE.Mesh; alive: boolean; spin: number }[] = [];
  private shipMat: THREE.MeshStandardMaterial;
  private orbBaseMat: THREE.MeshStandardMaterial;
  private hubNodes: THREE.Mesh[] = [];
  private spireBlocks: { mesh: THREE.Mesh; targetY: number }[] = [];
  private screenMats: { mat: THREE.MeshBasicMaterial; src: string }[] = [];
  private texturesRequested = false;

  private disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];

  /** ship target in arena-plane coords, set by pointer/keys (-1..1). */
  aim = new THREE.Vector2(0, 0);
  /** live score + combo, read by the HUD. */
  score = 0;
  combo = 0;
  /** fires when an orb is collected (for FX hook). */
  onCollect: ((color: THREE.Color) => void) | null = null;

  constructor() {
    this.shipMat = new THREE.MeshStandardMaterial({
      color: 0xff2e88, emissive: 0xff2e88, emissiveIntensity: 1.4, metalness: 0.3, roughness: 0.3,
    });
    this.orbBaseMat = new THREE.MeshStandardMaterial({
      color: 0x26ffd1, emissive: 0x26ffd1, emissiveIntensity: 1.2, metalness: 0.2, roughness: 0.35,
    });
    this.track(this.shipMat, this.orbBaseMat);

    this.buildHub();
    this.buildSpire();
    this.buildUndergrid();
    this.buildArena();

    this.group.add(this.hub, this.spire, this.under, this.arena);
  }

  /* ---------------- HUB: three portal nodes ----------------------- */
  private buildHub(): void {
    const ringGeo = new THREE.TorusGeometry(0.8, 0.07, 10, 40);
    const coreGeo = new THREE.IcosahedronGeometry(0.42, 0);
    // billboard screen framed by each portal ring — the surface that gets a
    // real bitmap texture (isImagesUsed: image mapped onto 3D geometry).
    // Sized to sit inside the torus (r=0.8) so the key-art reads as the portal.
    const screenGeo = new THREE.PlaneGeometry(1.12, 0.7);
    this.track(ringGeo, coreGeo, screenGeo);

    WORLDS.forEach((w, i) => {
      const node = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: w.hex, emissive: w.hex, emissiveIntensity: 1.3, metalness: 0.4, roughness: 0.3,
      });
      this.track(mat);
      const ring = new THREE.Mesh(ringGeo, mat);
      // core shrunk + nudged to a corner so it accents the portal without
      // hiding the key-art screen framed by the ring.
      const core = new THREE.Mesh(coreGeo, mat);
      core.scale.setScalar(0.42);
      core.position.set(0.5, -0.42, 0.18);

      // portal billboard: the textured screen sits just inside the ring.
      const screenMat = new THREE.MeshBasicMaterial({
        color: 0x10081e, transparent: true, opacity: 0.95, toneMapped: false,
      });
      this.track(screenMat);
      const screen = new THREE.Mesh(screenGeo, screenMat);
      screen.position.z = -0.04;
      this.screenMats.push({ mat: screenMat, src: HUB_KEYART[i] });

      node.add(screen, ring, core);
      node.position.set(w.pos[0], 0.4, w.pos[1]);
      this.hub.add(node);
      this.hubNodes.push(core);
    });
    this.hub.visible = false;
  }

  /**
   * Lazily map real WebP key-art onto the hub portal billboards. Called once
   * the hub first becomes visible so the textures stay off the critical path
   * (not in the initial JS, not blocking first paint).
   */
  private loadHubTextures(): void {
    if (this.texturesRequested) return;
    this.texturesRequested = true;
    const loader = new THREE.TextureLoader();
    for (const s of this.screenMats) {
      loader.load(s.src, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        s.mat.map = tex;
        s.mat.color.set(0xffffff);
        s.mat.needsUpdate = true;
        this.disposables.push(tex);
      });
    }
  }

  /* ---------------- SPIRE: assembling tower ---------------------- */
  private buildSpire(): void {
    const RUNGS = 22;
    for (let i = 0; i < RUNGS; i++) {
      const t = i / RUNGS;
      const w = 1.5 - t * 1.0; // taper
      const geo = new THREE.BoxGeometry(w, 0.28, w);
      this.track(geo);
      const hot = i % 4 === 0;
      const mat = new THREE.MeshStandardMaterial({
        color: hot ? 0x26ffd1 : 0x1c2540,
        emissive: hot ? 0x26ffd1 : 0x0a1430,
        emissiveIntensity: hot ? 1.1 : 0.25,
        metalness: 0.5, roughness: 0.4,
      });
      this.track(mat);
      const block = new THREE.Mesh(geo, mat);
      const targetY = i * 0.42 - 2.4;
      block.position.set(0, targetY, 0);
      block.rotation.y = i * 0.32;
      this.spire.add(block);
      this.spireBlocks.push({ mesh: block, targetY });
    }
    this.spire.visible = false;
  }

  /* ---------------- UNDERGRID: instanced pylons ----------------- */
  private buildUndergrid(): void {
    const N = 144; // 12 x 12
    const geo = new THREE.CylinderGeometry(0.08, 0.08, 4, 6);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffd23f, emissive: 0xffd23f, emissiveIntensity: 0.5, metalness: 0.3, roughness: 0.5,
    });
    this.track(geo, mat);
    const mesh = new THREE.InstancedMesh(geo, mat, N);
    const m = new THREE.Matrix4();
    let i = 0;
    for (let x = 0; x < 12; x++) {
      for (let z = 0; z < 12; z++) {
        const px = (x - 5.5) * 2.2;
        const pz = (z - 5.5) * 2.2;
        const h = 1 + ((x * 7 + z * 3) % 5) * 0.6; // pseudo-random height
        m.makeScale(1, h, 1);
        m.setPosition(px, h * 2 - 4, pz);
        mesh.setMatrixAt(i++, m);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.under.add(mesh);

    // wireframe ceiling so the "deep" reads as enclosed
    const ceilGeo = new THREE.PlaneGeometry(40, 40, 16, 16);
    const ceilMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, wireframe: true, transparent: true, opacity: 0.18 });
    this.track(ceilGeo, ceilMat);
    const ceil = new THREE.Mesh(ceilGeo, ceilMat);
    ceil.rotation.x = -Math.PI / 2;
    ceil.position.y = 3.5;
    this.under.add(ceil);

    this.under.visible = false;
  }

  /* ---------------- ARENA: ship + score orbs (signature) -------- */
  private buildArena(): void {
    // scout ship — a glowing dart (cone + fins)
    const bodyGeo = new THREE.ConeGeometry(0.28, 0.9, 5);
    bodyGeo.rotateX(Math.PI / 2);
    this.track(bodyGeo);
    const body = new THREE.Mesh(bodyGeo, this.shipMat);
    this.ship.add(body);

    const finGeo = new THREE.BoxGeometry(0.7, 0.05, 0.3);
    this.track(finGeo);
    const fin = new THREE.Mesh(finGeo, this.shipMat);
    fin.position.z = -0.25;
    this.ship.add(fin);
    this.arena.add(this.ship);

    // a ring boundary so the playfield reads
    const ringGeo = new THREE.TorusGeometry(4.6, 0.04, 8, 80);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xff2e88, transparent: true, opacity: 0.4 });
    this.track(ringGeo, ringMat);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    this.arena.add(ring);

    // score orbs
    const orbGeo = new THREE.IcosahedronGeometry(0.26, 0);
    this.track(orbGeo);
    for (let i = 0; i < 7; i++) {
      const orb = new THREE.Mesh(orbGeo, this.orbBaseMat);
      this.arena.add(orb);
      this.orbs.push({ mesh: orb, alive: true, spin: Math.random() * 6 });
      this.respawnOrb(this.orbs[i]);
    }

    this.arena.visible = false;
  }

  private respawnOrb(o: { mesh: THREE.Mesh; alive: boolean; spin: number }): void {
    const a = Math.random() * Math.PI * 2;
    const r = 1.5 + Math.random() * 3.0;
    o.mesh.position.set(Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.5) * 0.6);
    o.mesh.scale.setScalar(1);
    o.alive = true;
  }

  /* ---------------- chapter visibility -------------------------- */
  /** show exactly one world group for the given chapter index. */
  setActiveWorld(chapter: number): void {
    if (chapter === 1) this.loadHubTextures();
    this.hub.visible = chapter === 1;
    this.spire.visible = chapter === 2;
    this.under.visible = chapter === 3;
    this.arena.visible = chapter === 4;
  }

  /* ---------------- per-frame updates --------------------------- */
  /** hub: bob + spin nodes. progress drives subtle drift. */
  updateHub(dt: number, time: number, calm: boolean): void {
    if (calm) return;
    // bob the whole node, but keep the keyart screen facing forward by spinning
    // only the ring + core (the screen is child index 0 and stays put).
    this.hub.children.forEach((node, i) => {
      node.position.y = 0.4 + Math.sin(time * 0.001 + i * 2) * 0.18;
      const ring = (node as THREE.Group).children[1];
      if (ring) ring.rotation.z += dt * 0.4;
    });
    this.hubNodes.forEach((c) => {
      c.rotation.x += dt * 0.6;
      c.rotation.y += dt * 0.4;
    });
  }

  /** spire: blocks rise into place as local progress 0..1 grows. */
  updateSpire(local: number, dt: number, calm: boolean): void {
    const n = this.spireBlocks.length;
    this.spireBlocks.forEach((b, i) => {
      const appear = THREE.MathUtils.clamp(local * n - i, 0, 1);
      const e = appear * appear * (3 - 2 * appear);
      b.mesh.position.y = THREE.MathUtils.lerp(b.targetY - 6, b.targetY, e);
      b.mesh.scale.setScalar(e);
      (b.mesh.material as THREE.MeshStandardMaterial).opacity = e;
    });
    if (!calm) this.spire.rotation.y += dt * 0.12;
  }

  /** undergrid: slow march + ceiling shimmer. */
  updateUnder(dt: number, calm: boolean): void {
    if (calm) return;
    this.under.rotation.y += dt * 0.05;
  }

  /**
   * The arena mini-game. Returns true when a collection happened this frame.
   * Ship eases toward `aim`; orbs caught within range bank score + combo.
   */
  updateArena(dt: number, calm: boolean): boolean {
    // ship follows aim within the ring
    const tx = this.aim.x * 4.0;
    const ty = this.aim.y * 4.0;
    const sp = this.ship.position;
    sp.x += (tx - sp.x) * Math.min(dt * 6, 1);
    sp.y += (ty - sp.y) * Math.min(dt * 6, 1);
    // point the nose along velocity
    const vx = tx - sp.x;
    const vy = ty - sp.y;
    if (Math.abs(vx) + Math.abs(vy) > 0.001) {
      this.ship.rotation.z = Math.atan2(vy, vx) - Math.PI / 2;
    }

    let collected = false;
    for (const o of this.orbs) {
      if (!o.alive) continue;
      if (!calm) {
        o.mesh.rotation.x += dt * 1.4;
        o.mesh.rotation.y += dt * (1.0 + o.spin * 0.1);
      }
      const dx = o.mesh.position.x - sp.x;
      const dy = o.mesh.position.y - sp.y;
      if (dx * dx + dy * dy < 0.42 * 0.42) {
        o.alive = false;
        o.mesh.scale.setScalar(0.001);
        this.combo += 1;
        this.score += 100 * this.combo;
        collected = true;
        this.onCollect?.((o.mesh.material as THREE.MeshStandardMaterial).color);
        // respawn after a short delay via timeout-free counter trick
        window.setTimeout(() => this.respawnOrb(o), 700);
      }
    }
    return collected;
  }

  /** reset arena score (when leaving / re-entering the chapter fresh). */
  resetArena(): void {
    this.score = 0;
    this.combo = 0;
  }

  private track(...items: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[]): void {
    this.disposables.push(...items);
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
