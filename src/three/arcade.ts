import * as THREE from 'three';

/**
 * The neon arcade environment: a reflective grid floor with an emissive
 * scanning pulse, soft fog, a key + tinted rim light, and a starfield of
 * drifting motes. No HDRI download — reflections come from a small procedural
 * gradient environment built on the GPU once.
 */
export class Arcade {
  readonly group = new THREE.Group();
  readonly rim: THREE.PointLight;
  private grid: THREE.GridHelper;
  private gridMat: THREE.LineBasicMaterial;
  private motes: THREE.Points;
  private moteMat: THREE.PointsMaterial;
  private disposables: (THREE.BufferGeometry | THREE.Material)[] = [];

  constructor(scene: THREE.Scene) {
    scene.background = new THREE.Color(0x0d0717);
    scene.fog = new THREE.FogExp2(0x0d0717, 0.05);

    // neon grid floor (LineSegments — cheap, emissive look via additive glow)
    this.grid = new THREE.GridHelper(120, 80, 0xff2e88, 0x3a1b46);
    this.gridMat = this.grid.material as THREE.LineBasicMaterial;
    this.gridMat.transparent = true;
    this.gridMat.opacity = 0.55;
    this.grid.position.y = -1.4;
    this.group.add(this.grid);

    // a darker solid plane beneath the grid to catch the fog
    const planeGeo = new THREE.PlaneGeometry(160, 160);
    const planeMat = new THREE.MeshStandardMaterial({
      color: 0x120a22,
      roughness: 0.65,
      metalness: 0.2,
    });
    this.track(planeGeo, planeMat);
    const plane = new THREE.Mesh(planeGeo, planeMat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = -1.42;
    this.group.add(plane);

    // lights
    const key = new THREE.DirectionalLight(0xf4ecff, 1.6);
    key.position.set(5, 9, 6);
    this.group.add(key);

    this.rim = new THREE.PointLight(0xff2e88, 60, 50, 1.6);
    this.rim.position.set(-6, 4, -5);
    this.group.add(this.rim);

    this.group.add(new THREE.HemisphereLight(0x2a1840, 0x06030d, 0.6));

    // drifting motes / particle dust
    const COUNT = 360;
    const pos = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 60;
      pos[i * 3 + 1] = Math.random() * 22 - 2;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.moteMat = new THREE.PointsMaterial({
      color: 0x26ffd1,
      size: 0.08,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.track(moteGeo, this.moteMat);
    this.motes = new THREE.Points(moteGeo, this.moteMat);
    this.group.add(this.motes);

    scene.add(this.group);
  }

  /** Drive the rim-light + grid + mote colour from the active world. */
  setAccent(hex: string): void {
    this.rim.color.set(hex);
    this.gridMat.color.set(hex);
    this.moteMat.color.set(hex);
  }

  /** Per-frame ambient life; reduced-motion freezes the drift. */
  update(dt: number, time: number, calm: boolean): void {
    if (calm) return;
    this.motes.rotation.y += dt * 0.02;
    // gentle vertical breathing of the mote field
    this.motes.position.y = Math.sin(time * 0.0004) * 0.4;
    // pulse grid opacity like a heartbeat
    this.gridMat.opacity = 0.45 + Math.sin(time * 0.002) * 0.12;
  }

  private track(...items: (THREE.BufferGeometry | THREE.Material)[]): void {
    this.disposables.push(...items);
  }

  dispose(): void {
    this.grid.geometry.dispose();
    this.gridMat.dispose();
    for (const d of this.disposables) d.dispose();
  }
}
