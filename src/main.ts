import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

import './style.css';
import { createGround } from './world/ground';
import { SkyController } from './world/sky';
import { Rain } from './world/weather';
import { Obstacles } from './world/obstacles';

/**
 * Open-world drivable Ferrari. The car + car-paint materials come from the
 * three.js `webgl_materials_car` example; everything else is a lightweight
 * open world built for FPS:
 *
 *  - canvas-textured terrain (no image asset), open in all directions
 *  - automatic day↔night sky (sun, moon, stars, drifting clouds) + rain toggle
 *  - bounce/launch obstacles (trampolines + ramps) with a car jump/air model
 *  - cheap glass (no transmission pass), sky-derived lighting (no HDR), and
 *    adaptive pixel-ratio so weak GPUs stay smooth
 */

/* ---------------------------- handling tuning ---------------------------- */
const MAX_SPEED = 16;
const MAX_REVERSE = 5;
const ACCEL = 14;
const BRAKE = 30;
const ROLL_RESIST = 5;
const DRAG = 0.5;
const STOP_EPS = 0.12;
const TURN_RATE = 2.4;
const TURN_RAMP = 0.35;
const STEER_DIR = -1;
const MAX_WHEEL_STEER = 0.5;
const WHEEL_RADIUS = 0.34;
const BOUND = 2800;        // open-world play half-extent

/* ---------------------------- jump physics ------------------------------ */
const GRAVITY = -30;
const BOUNCE = 17;         // trampoline launch speed

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const _day = new THREE.Color(0x9fb4c8);
const _night = new THREE.Color(0x0a1020);

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el as T;
};
const damp = (a: number, b: number, lambda: number, dt: number): number =>
  THREE.MathUtils.lerp(a, b, 1 - Math.exp(-lambda * dt));

function boot(): void {
  const container = $('container');

  /* ----------------------------- renderer ---------------------------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const maxDpr = Math.min(window.devicePixelRatio, 2);
  let dpr = maxDpr;
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.setAnimationLoop(animate);
  container.appendChild(renderer.domElement);

  /* ------------------------------ camera ----------------------------- */
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 30000);
  camera.position.set(8, 5, 8);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.minDistance = 3;
  controls.maxDistance = 20;
  controls.maxPolarAngle = THREE.MathUtils.degToRad(88);
  controls.enabled = false;
  let mode: 'chase' | 'orbit' = 'chase';

  /* ------------------------------ scene ------------------------------ */
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x9fb4c8, 250, 1500);

  const sky = new SkyController(scene, renderer);
  const ground = createGround(renderer.capabilities.getMaxAnisotropy());
  scene.add(ground.mesh);
  const obstacles = new Obstacles(scene);
  const rain = new Rain(scene);

  /* ---------------------------- materials ---------------------------- */
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xff2222, metalness: 1.0, roughness: 0.5, clearcoat: 1.0, clearcoatRoughness: 0.03,
  });
  const detailsMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, metalness: 1.0, roughness: 0.5,
  });
  // cheap glass: tinted + glossy, NO transmission pass (the old lag source)
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0x223040, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.55,
  });

  bindColor('body-color', bodyMaterial);
  bindColor('details-color', detailsMaterial);
  bindColor('glass-color', glassMaterial);

  /* ------------------------------ car rig ---------------------------- */
  const rig = new THREE.Group();   // world position (x, carY, z) + heading
  const lean = new THREE.Group();  // cosmetic roll / pitch
  rig.add(lean);
  scene.add(rig);

  const frontWheels: THREE.Object3D[] = [];
  const rearWheels: THREE.Object3D[] = [];
  let forwardZ = 1;

  const shadowTex = new THREE.TextureLoader().load('/models/ferrari_ao.png');
  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/gltf/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);

  loader.load(
    '/models/ferrari.glb',
    (gltf) => {
      const car = gltf.scene.children[0];
      applyMaterial(car, 'body', bodyMaterial);
      for (const rim of ['rim_fl', 'rim_fr', 'rim_rr', 'rim_rl', 'trim']) applyMaterial(car, rim, detailsMaterial);
      applyMaterial(car, 'glass', glassMaterial);

      const fl = car.getObjectByName('wheel_fl');
      const fr = car.getObjectByName('wheel_fr');
      const rl = car.getObjectByName('wheel_rl');
      const rr = car.getObjectByName('wheel_rr');
      for (const w of [fl, fr]) if (w) { w.rotation.order = 'YXZ'; frontWheels.push(w); }
      for (const w of [rl, rr]) if (w) rearWheels.push(w);
      if (fl && fr && rl && rr) {
        forwardZ = Math.sign((fl.position.z + fr.position.z) / 2 - (rl.position.z + rr.position.z) / 2) || 1;
      }

      const shadowMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.655 * 4, 1.3 * 4),
        new THREE.MeshBasicMaterial({ map: shadowTex, blending: THREE.MultiplyBlending, toneMapped: false, transparent: true }),
      );
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.renderOrder = 2;
      car.add(shadowMesh);

      lean.add(car);
      $('loader').classList.add('is-hidden');
    },
    undefined,
    (err) => { console.error('Failed to load ferrari.glb', err); $('loader-text').textContent = 'Failed to load the car model.'; },
  );

  /* ------------------------------ input ------------------------------ */
  const keys = { up: false, down: false, left: false, right: false };
  window.addEventListener('keydown', (e) => setKey(e, true));
  window.addEventListener('keyup', (e) => setKey(e, false));
  function setKey(e: KeyboardEvent, down: boolean): void {
    switch (e.key) {
      case 'ArrowUp': case 'w': case 'W': keys.up = down; break;
      case 'ArrowDown': case 's': case 'S': keys.down = down; break;
      case 'ArrowLeft': case 'a': case 'A': keys.left = down; break;
      case 'ArrowRight': case 'd': case 'D': keys.right = down; break;
      case 'c': case 'C':
        if (down) {
          mode = mode === 'chase' ? 'orbit' : 'chase';
          controls.enabled = mode === 'orbit';
          $('cam-mode').textContent = mode === 'chase' ? 'CHASE' : 'ORBIT';
        }
        break;
      case 'r': case 'R':
        if (down) $('rain-mode').textContent = rain.toggle() ? 'ON' : 'OFF';
        break;
      default: return;
    }
    if (e.key.startsWith('Arrow')) e.preventDefault();
  }

  /* --------------------------- car state ----------------------------- */
  let speed = 0, heading = 0, wheelSpin = 0;
  let carY = 0, vy = 0, grounded = true, rampLaunch = 0;
  const pos = new THREE.Vector3();
  const _camTarget = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const _orbit = new THREE.Vector3();

  (window as unknown as { __carState: () => object }).__carState = () => ({
    speed, heading, x: pos.x, z: pos.z, y: carY, vy, grounded, mode, rain: rain.active,
    steer: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
    throttle: (keys.up ? 1 : 0) - (keys.down ? 1 : 0),
  });

  /* --------------------------- adaptive dpr -------------------------- */
  let fpsAccum = 0, fpsFrames = 0;
  function adaptDpr(dt: number): void {
    fpsAccum += dt; fpsFrames++;
    if (fpsAccum < 1) return;
    const fps = fpsFrames / fpsAccum;
    fpsAccum = 0; fpsFrames = 0;
    if (fps < 45 && dpr > 0.75) { dpr = Math.max(0.75, dpr - 0.25); renderer.setPixelRatio(dpr); }
    else if (fps > 58 && dpr < maxDpr) { dpr = Math.min(maxDpr, dpr + 0.25); renderer.setPixelRatio(dpr); }
  }

  const clock = new THREE.Clock();
  const speedEl = $('speed-val');
  const skyEl = $('sky-label');

  /* ------------------------------- loop ------------------------------ */
  function animate(): void {
    const dt = Math.min(clock.getDelta(), 0.05);

    const throttle = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);

    /* longitudinal: accelerate / brake-reverse / coast to a stop */
    if (throttle > 0) speed += ACCEL * dt;
    else if (throttle < 0) speed -= (speed > 0 ? BRAKE : ACCEL * 0.6) * dt;
    else {
      const d = (ROLL_RESIST + DRAG * Math.abs(speed)) * dt;
      if (Math.abs(speed) <= d || Math.abs(speed) < STOP_EPS) speed = 0;
      else speed -= Math.sign(speed) * d;
    }
    speed = THREE.MathUtils.clamp(speed, -MAX_REVERSE, MAX_SPEED);

    /* steering: authority ramps with speed, flips in reverse */
    const speedFrac = Math.min(Math.abs(speed) / (MAX_SPEED * TURN_RAMP), 1);
    if (speed !== 0) heading += STEER_DIR * steer * TURN_RATE * speedFrac * Math.sign(speed) * dt;

    /* horizontal integration */
    const fwdX = forwardZ * Math.sin(heading);
    const fwdZ = forwardZ * Math.cos(heading);
    pos.x += fwdX * speed * dt;
    pos.z += fwdZ * speed * dt;
    if (Math.abs(pos.x) > BOUND) { pos.x = Math.sign(pos.x) * BOUND; speed *= 0.4; }
    if (Math.abs(pos.z) > BOUND) { pos.z = Math.sign(pos.z) * BOUND; speed *= 0.4; }

    /* vertical: ramps glue + launch, trampolines bounce, gravity in air */
    const surf = obstacles.sampleHeight(pos.x, pos.z);
    if (grounded) {
      if (surf >= carY - 0.5) {
        rampLaunch = THREE.MathUtils.clamp((surf - carY) / dt, 0, 30);
        carY = surf;
        vy = 0;
        if (obstacles.trampolineAt(pos.x, pos.z)) { vy = BOUNCE; grounded = false; }
      } else {
        grounded = false;                                  // drove off a crest
        vy = rampLaunch + Math.abs(speed) * 0.15;
      }
    }
    if (!grounded) {
      vy += GRAVITY * dt;
      carY += vy * dt;
      if (carY <= surf) {
        carY = surf;
        if (obstacles.trampolineAt(pos.x, pos.z) && vy < -1) vy = BOUNCE;
        else { vy = 0; grounded = true; rampLaunch = 0; }
      }
    }

    rig.position.set(pos.x, carY, pos.z);
    rig.rotation.y = heading;

    /* wheels: roll with speed, front pair steers */
    wheelSpin += (speed / WHEEL_RADIUS) * dt;
    for (const w of rearWheels) w.rotation.x = wheelSpin;
    for (const w of frontWheels) { w.rotation.x = wheelSpin; w.rotation.y = steer * MAX_WHEEL_STEER; }

    /* cosmetic lean / squat / air pitch */
    if (!REDUCED) {
      const targetRoll = -steer * speedFrac * 0.06;
      const targetPitch = !grounded
        ? -THREE.MathUtils.clamp(vy * 0.025, -0.4, 0.4)
        : (-Math.min(rampLaunch * 0.05, 0.3) + (throttle > 0 ? -0.012 : throttle < 0 ? 0.02 : 0) * (0.4 + speedFrac));
      lean.rotation.z = damp(lean.rotation.z, targetRoll, 6, dt);
      lean.rotation.x = damp(lean.rotation.x, targetPitch, 6, dt);
    }

    /* world systems */
    sky.update(dt);
    obstacles.update(dt);
    rain.update(dt, pos);
    (scene.fog as THREE.Fog).color.copy(_night).lerp(_day, sky.dayFactor);
    scene.background = (scene.fog as THREE.Fog).color;

    /* camera */
    if (mode === 'chase') {
      _camTarget.set(pos.x - fwdX * 7, carY + 3.2, pos.z - fwdZ * 7);
      camera.position.lerp(_camTarget, REDUCED ? 1 : 1 - Math.exp(-3 * dt));
      _look.set(pos.x + fwdX * 2, carY + 0.6, pos.z + fwdZ * 2);
      camera.lookAt(_look);
    } else {
      _orbit.set(pos.x, carY + 0.5, pos.z);
      controls.target.lerp(_orbit, 0.2);
      controls.update();
    }

    /* HUD */
    speedEl.textContent = String(Math.round((Math.abs(speed) / MAX_SPEED) * 220)).padStart(3, '0');
    skyEl.textContent = sky.label;

    adaptDpr(dt);
    renderer.render(scene, camera);
  }

  /* ----------------------------- resize ------------------------------ */
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

function applyMaterial(root: THREE.Object3D, name: string, material: THREE.Material): void {
  const node = root.getObjectByName(name);
  if (node && (node as THREE.Mesh).isMesh) (node as THREE.Mesh).material = material;
}

function bindColor(id: string, material: { color: THREE.Color }): void {
  const input = $<HTMLInputElement>(id);
  material.color.set(input.value);
  input.addEventListener('input', () => material.color.set(input.value));
}

boot();
