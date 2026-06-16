import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const CYCLE = 140; // seconds for a full day→night→day loop

/** Soft round cloud blob drawn on a canvas (no asset). */
function cloudTexture(): THREE.Texture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return new THREE.CanvasTexture(c);
}

/**
 * The only "real" things in the world: an atmospheric Sky shader (sun), a moon,
 * a star field, and drifting clouds — driven on a slow automatic day↔night
 * cycle. Lighting (a sun DirectionalLight + hemisphere fill) and the reflection
 * environment are derived from the sky, so there is no HDR download.
 */
export class SkyController {
  readonly sun = new THREE.DirectionalLight(0xffffff, 0);
  private hemi = new THREE.HemisphereLight(0xbfd4ff, 0x2a2a20, 0.4);
  private sky = new Sky();
  private moon: THREE.Mesh;
  private moonMat: THREE.MeshBasicMaterial;
  private stars: THREE.Points;
  private starMat: THREE.PointsMaterial;
  private clouds: THREE.Sprite[] = [];

  private pmrem: THREE.PMREMGenerator;
  private envScene = new THREE.Scene();
  private envSky = new Sky();
  private envRT: THREE.WebGLRenderTarget | null = null;

  private scene: THREE.Scene;
  private t = 0.22;        // start mid-morning
  private envAccum = 0;
  private sunDir = new THREE.Vector3();
  private moonDir = new THREE.Vector3();
  label = '';
  dayFactor = 1; // 0 night .. 1 noon (for fog/ambient tinting)

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.scene = scene;

    this.sky.scale.setScalar(20000);
    this.envSky.scale.setScalar(20000);
    for (const sky of [this.sky, this.envSky]) {
      const u = sky.material.uniforms;
      u.turbidity.value = 8;
      u.rayleigh.value = 2.2;
      u.mieCoefficient.value = 0.005;
      u.mieDirectionalG.value = 0.8;
    }
    scene.add(this.sky);
    this.envScene.add(this.envSky);

    scene.add(this.sun, this.sun.target, this.hemi);

    this.moonMat = new THREE.MeshBasicMaterial({ color: 0xeef3fb, fog: false });
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 16), this.moonMat);
    scene.add(this.moon);

    const N = 2200;
    const pos = new Float32Array(N * 3);
    const dir = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      dir.randomDirection().multiplyScalar(9000);
      pos[i * 3] = dir.x;
      pos[i * 3 + 1] = Math.abs(dir.y); // upper hemisphere
      pos[i * 3 + 2] = dir.z;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false,
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    scene.add(this.stars);

    const ctex = cloudTexture();
    for (let i = 0; i < 14; i++) {
      const m = new THREE.SpriteMaterial({ map: ctex, transparent: true, opacity: 0, depthWrite: false, fog: false });
      const s = new THREE.Sprite(m);
      const a = Math.random() * Math.PI * 2, r = 700 + Math.random() * 1700;
      s.position.set(Math.cos(a) * r, 380 + Math.random() * 520, Math.sin(a) * r);
      const sc = 700 + Math.random() * 1000;
      s.scale.set(sc, sc * 0.5, 1);
      this.clouds.push(s);
      scene.add(s);
    }

    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.update(0);    // initialise sun / sky / lights for the starting time
    this.updateEnv();  // build the first environment from the real sun (not origin)
  }

  private updateEnv(): void {
    this.envSky.material.uniforms.sunPosition.value.copy(this.sunDir);
    const rt = this.pmrem.fromScene(this.envScene, 0, 100, 30000);
    this.envRT?.dispose();
    this.envRT = rt;
    this.scene.environment = rt.texture;
  }

  update(dt: number): void {
    this.t = (this.t + dt / CYCLE) % 1;
    const ang = this.t * Math.PI * 2;
    const elev = Math.sin(ang);                       // -1 (deep night) .. 1 (noon)
    const phi = THREE.MathUtils.degToRad(90 - elev * 75);
    const theta = THREE.MathUtils.degToRad(this.t * 360);
    this.sunDir.setFromSphericalCoords(1, phi, theta);
    this.sky.material.uniforms.sunPosition.value.copy(this.sunDir);

    const day = THREE.MathUtils.clamp(elev, 0, 1);
    const night = THREE.MathUtils.clamp(-elev, 0, 1);
    this.dayFactor = day;

    this.sun.position.copy(this.sunDir).multiplyScalar(3000);
    this.sun.intensity = day * 2.4;
    this.sun.color.setHSL(0.09, 0.5, 0.55 + 0.4 * day);
    this.hemi.intensity = 0.12 + day * 0.55;

    this.starMat.opacity = night * 0.95;
    this.stars.rotation.y += dt * 0.004;

    this.moonDir.copy(this.sunDir).multiplyScalar(-1);
    this.moon.position.copy(this.moonDir).multiplyScalar(6000);
    this.moon.visible = this.moonDir.y > 0;
    this.moonMat.opacity = THREE.MathUtils.clamp(night * 1.4, 0, 1);

    for (const s of this.clouds) {
      s.position.x += dt * 7;
      if (s.position.x > 2600) s.position.x -= 5200;
      (s.material as THREE.SpriteMaterial).opacity = 0.12 + day * 0.4;
    }

    // refresh the reflection environment on a throttle (PMREM is not free)
    this.envAccum += dt;
    if (this.envAccum > 1.5) { this.envAccum = 0; this.updateEnv(); }

    const hours = Math.floor(this.t * 24);
    const mins = Math.floor((this.t * 24 - hours) * 60);
    this.label = `${elev > 0.04 ? 'DAY' : 'NIGHT'} ${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }

  dispose(): void {
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    this.envSky.geometry.dispose();
    this.envSky.material.dispose();
    this.moon.geometry.dispose();
    this.moonMat.dispose();
    this.stars.geometry.dispose();
    this.starMat.dispose();
    for (const s of this.clouds) s.material.dispose();
    this.envRT?.dispose();
    this.pmrem.dispose();
  }
}
