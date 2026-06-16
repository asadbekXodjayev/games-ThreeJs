import * as THREE from 'three';

const COUNT = 4500;
const SPREAD = 90;  // horizontal box half-extent around the car
const TOP = 55;     // spawn height
const FALL = 70;    // fall speed (units/s)

/**
 * Cheap GPU rain: a single Points cloud that follows the car. Particles fall and
 * recycle to the top; the whole system hides when toggled off so it costs
 * nothing while the sky is clear.
 */
export class Rain {
  active = false;
  private points: THREE.Points;
  private mat: THREE.PointsMaterial;
  private geo: THREE.BufferGeometry;
  private positions: Float32Array;

  constructor(scene: THREE.Scene) {
    this.positions = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      this.positions[i * 3] = (Math.random() - 0.5) * SPREAD * 2;
      this.positions[i * 3 + 1] = Math.random() * TOP;
      this.positions[i * 3 + 2] = (Math.random() - 0.5) * SPREAD * 2;
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.mat = new THREE.PointsMaterial({
      color: 0x9fb8d6, size: 0.5, transparent: true, opacity: 0.55, depthWrite: false, fog: false,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
  }

  toggle(): boolean {
    this.active = !this.active;
    this.points.visible = this.active;
    return this.active;
  }

  /** Fall + recycle, keeping the rain box centred on the car. */
  update(dt: number, center: THREE.Vector3): void {
    if (!this.active) return;
    this.points.position.set(center.x, 0, center.z);
    const p = this.positions;
    for (let i = 1; i < p.length; i += 3) {
      p[i] -= FALL * dt;
      if (p[i] < 0) p[i] = TOP;
    }
    this.geo.attributes.position.needsUpdate = true;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
