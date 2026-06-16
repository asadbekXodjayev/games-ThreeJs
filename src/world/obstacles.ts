import * as THREE from 'three';

interface Ramp {
  axis: 'x' | 'z';   // length axis
  start: number;     // low coord on the length axis
  cross: number;     // centre on the cross axis
  len: number;
  w: number;
  h: number;
}

interface Tramp {
  x: number;
  z: number;
  r: number;
  mat: THREE.Mesh;   // the bouncy pad (animated on hit)
  squash: number;    // 0 rest .. 1 fully compressed
}

/** A right-triangular prism: flat ground at z=0 rising to height h at z=len. */
function rampGeometry(w: number, len: number, h: number): THREE.BufferGeometry {
  const hw = w / 2;
  const v = new Float32Array([
    -hw, 0, 0, hw, 0, 0, -hw, 0, len, hw, 0, len, -hw, h, len, hw, h, len,
  ]);
  const idx = [0, 1, 5, 0, 5, 4, 3, 2, 4, 3, 4, 5, 0, 1, 3, 0, 3, 2, 0, 4, 2, 1, 3, 5];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(v, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Bounce-and-launch obstacles: ramps that kick the car into the air and
 * trampolines that bounce it straight up. The car physics queries `sampleHeight`
 * (ramp surface under a point) and `trampolineAt` each frame; geometry placement
 * mirrors those analytic footprints exactly so what you see is what you drive.
 */
export class Obstacles {
  private ramps: Ramp[] = [];
  private tramps: Tramp[] = [];
  private disposables: (THREE.BufferGeometry | THREE.Material)[] = [];

  constructor(scene: THREE.Scene) {
    const rampDefs: Ramp[] = [
      { axis: 'z', start: 30, cross: 0, len: 16, w: 10, h: 4 },
      { axis: 'x', start: -90, cross: 60, len: 20, w: 12, h: 5.5 },
      { axis: 'z', start: -120, cross: -50, len: 18, w: 10, h: 4.5 },
      { axis: 'x', start: 70, cross: -90, len: 16, w: 10, h: 4 },
    ];
    const rampMat = new THREE.MeshStandardMaterial({
      color: 0xc8443a, roughness: 0.7, metalness: 0.1, side: THREE.DoubleSide,
    });
    this.disposables.push(rampMat);
    for (const r of rampDefs) {
      const geo = rampGeometry(r.w, r.len, r.h);
      this.disposables.push(geo);
      const mesh = new THREE.Mesh(geo, rampMat);
      if (r.axis === 'z') { mesh.position.set(r.cross, 0, r.start); }
      else { mesh.position.set(r.start, 0, r.cross); mesh.rotation.y = Math.PI / 2; }
      scene.add(mesh);
      this.ramps.push(r);
    }

    const trampDefs = [
      { x: 0, z: -18 },  // intro: straight ahead of spawn so the launch is discoverable
      { x: 0, z: 90 }, { x: 95, z: -30 }, { x: -70, z: -20 }, { x: 40, z: 140 }, { x: -130, z: 80 },
    ];
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.5, metalness: 0.4 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x18e0c0, roughness: 0.4, metalness: 0.1, emissive: 0x0c5a4e });
    this.disposables.push(frameMat, padMat);
    const R = 5;
    const ringGeo = new THREE.TorusGeometry(R, 0.5, 10, 28);
    const padGeo = new THREE.CircleGeometry(R, 28);
    this.disposables.push(ringGeo, padGeo);
    for (const d of trampDefs) {
      const ring = new THREE.Mesh(ringGeo, frameMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(d.x, 0.5, d.z);
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(d.x, 0.55, d.z);
      scene.add(ring, pad);
      this.tramps.push({ x: d.x, z: d.z, r: R, mat: pad, squash: 0 });
    }
  }

  /** Ramp surface height at a world point (0 over flat ground). */
  sampleHeight(x: number, z: number): number {
    let h = 0;
    for (const r of this.ramps) {
      if (r.axis === 'z') {
        if (x >= r.cross - r.w / 2 && x <= r.cross + r.w / 2 && z >= r.start && z <= r.start + r.len) {
          h = Math.max(h, r.h * ((z - r.start) / r.len));
        }
      } else {
        if (z >= r.cross - r.w / 2 && z <= r.cross + r.w / 2 && x >= r.start && x <= r.start + r.len) {
          h = Math.max(h, r.h * ((x - r.start) / r.len));
        }
      }
    }
    return h;
  }

  /** True when a point sits on a trampoline pad (and kicks its squash anim). */
  trampolineAt(x: number, z: number): boolean {
    for (const t of this.tramps) {
      const dx = x - t.x, dz = z - t.z;
      if (dx * dx + dz * dz < t.r * t.r) { t.squash = 1; return true; }
    }
    return false;
  }

  update(dt: number): void {
    for (const t of this.tramps) {
      t.squash = Math.max(0, t.squash - dt * 3);
      t.mat.position.y = 0.55 - t.squash * 0.4; // dip the pad when hit
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
