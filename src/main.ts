import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

import './style.css';

/**
 * Ferrari 458 Italia — a *drivable* car-paint showcase. The model + materials
 * are the three.js `webgl_materials_car` example; on top of that sits an arcade
 * driving model:
 *
 *  - arrow keys / WASD drive (↑ throttle, ↓ brake→reverse, ←→ steer)
 *  - throttle release coasts to a stop via rolling-resistance + drag (never
 *    glides forever)
 *  - steering authority scales with speed (no turning at a standstill, full
 *    authority by ~35% top speed, stable at the top) — "arcade-grippy"
 *  - wheels spin from real speed and the front pair visibly steers
 *  - chase camera follows the car; press C to switch to free OrbitControls
 *  - prefers-reduced-motion keeps driving but drops the cosmetic body lean
 */

/* ---------------------------- handling tuning ---------------------------- */
const MAX_SPEED = 16;      // units/s forward
const MAX_REVERSE = 5;     // units/s backward
const ACCEL = 14;          // units/s² under throttle
const BRAKE = 30;          // units/s² when braking a forward roll
const ROLL_RESIST = 5;     // constant coast deceleration (units/s²)
const DRAG = 0.5;          // speed-proportional coast deceleration
const STOP_EPS = 0.12;     // below this, snap to a dead stop
const TURN_RATE = 2.4;     // max yaw rate (rad/s)
const TURN_RAMP = 0.35;    // fraction of MAX_SPEED for full steer authority
const STEER_DIR = -1;      // sign so ← turns left / → turns right
const MAX_WHEEL_STEER = 0.5; // visual front-wheel turn (rad)
const WHEEL_RADIUS = 0.34; // for rolling-spin rate
const BOUND = 38;          // soft play-area half-extent

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el as T;
};

const damp = (current: number, target: number, lambda: number, dt: number): number =>
  THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));

function boot(): void {
  const container = $('container');

  /* ----------------------------- renderer ---------------------------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.setAnimationLoop(animate);
  container.appendChild(renderer.domElement);

  /* ------------------------------ camera ----------------------------- */
  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(4.25, 1.4, -4.5);

  // free-orbit mode (toggled with C); disabled while the chase cam drives
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.minDistance = 3;
  controls.maxDistance = 12;
  controls.maxPolarAngle = THREE.MathUtils.degToRad(89);
  controls.enabled = false;
  let mode: 'chase' | 'orbit' = 'chase';

  /* ------------------------------ scene ------------------------------ */
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x333333);
  scene.fog = new THREE.Fog(0x333333, 14, 26);

  const env = new RGBELoader().load('/textures/venice_sunset_1k.hdr', () => {
    env.mapping = THREE.EquirectangularReflectionMapping;
  });
  scene.environment = env;

  // a big static ground grid the car drives across
  const grid = new THREE.GridHelper(160, 160, 0xffffff, 0xffffff);
  const gridMat = grid.material as THREE.LineBasicMaterial;
  gridMat.opacity = 0.18;
  gridMat.depthWrite = false;
  gridMat.transparent = true;
  scene.add(grid);

  /* ---------------------------- materials ---------------------------- */
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xff0000, metalness: 1.0, roughness: 0.5, clearcoat: 1.0, clearcoatRoughness: 0.03,
  });
  const detailsMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, metalness: 1.0, roughness: 0.5,
  });
  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0.25, roughness: 0, transmission: 1.0,
  });

  bindColor('body-color', bodyMaterial);
  bindColor('details-color', detailsMaterial);
  bindColor('glass-color', glassMaterial);

  /* ------------------------------ car rig ---------------------------- */
  // rig: world position + heading (yaw). lean: cosmetic roll/pitch. car: model.
  const rig = new THREE.Group();
  const lean = new THREE.Group();
  rig.add(lean);
  scene.add(rig);

  const frontWheels: THREE.Object3D[] = [];
  const rearWheels: THREE.Object3D[] = [];
  let forwardZ = 1; // sign of the model's local forward axis

  const shadow = new THREE.TextureLoader().load('/models/ferrari_ao.png');

  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/gltf/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);

  loader.load(
    '/models/ferrari.glb',
    (gltf) => {
      const car = gltf.scene.children[0];

      applyMaterial(car, 'body', bodyMaterial);
      for (const rim of ['rim_fl', 'rim_fr', 'rim_rr', 'rim_rl', 'trim']) {
        applyMaterial(car, rim, detailsMaterial);
      }
      applyMaterial(car, 'glass', glassMaterial);

      const fl = car.getObjectByName('wheel_fl');
      const fr = car.getObjectByName('wheel_fr');
      const rl = car.getObjectByName('wheel_rl');
      const rr = car.getObjectByName('wheel_rr');
      for (const w of [fl, fr]) if (w) { w.rotation.order = 'YXZ'; frontWheels.push(w); }
      for (const w of [rl, rr]) if (w) rearWheels.push(w);

      // derive which local Z is "forward" from front-vs-rear wheel placement
      if (fl && fr && rl && rr) {
        const frontZ = (fl.position.z + fr.position.z) / 2;
        const rearZ = (rl.position.z + rr.position.z) / 2;
        forwardZ = Math.sign(frontZ - rearZ) || 1;
      }

      const shadowMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.655 * 4, 1.3 * 4),
        new THREE.MeshBasicMaterial({
          map: shadow, blending: THREE.MultiplyBlending, toneMapped: false, transparent: true,
        }),
      );
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.renderOrder = 2;
      car.add(shadowMesh);

      lean.add(car);
      $('loader').classList.add('is-hidden');
    },
    undefined,
    (err) => {
      console.error('Failed to load ferrari.glb', err);
      $('loader-text').textContent = 'Failed to load the car model.';
    },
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
      default: return;
    }
    if (e.key.startsWith('Arrow')) e.preventDefault();
  }

  /* --------------------------- car state ----------------------------- */
  let speed = 0;     // signed forward speed
  let heading = 0;   // yaw (rad)
  let wheelSpin = 0; // accumulated rolling rotation
  const pos = new THREE.Vector3();
  const _camTarget = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const _orbitTarget = new THREE.Vector3();

  // expose minimal state for the headless QA harness
  (window as unknown as { __carState: () => object }).__carState =
    () => ({
      speed, heading, x: pos.x, z: pos.z, mode,
      steer: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
      throttle: (keys.up ? 1 : 0) - (keys.down ? 1 : 0),
    });

  const clock = new THREE.Clock();
  const speedEl = $('speed-val');

  /* ------------------------------- loop ------------------------------ */
  function animate(): void {
    const dt = Math.min(clock.getDelta(), 0.05);

    const throttle = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);

    /* longitudinal: accelerate, brake/reverse, or coast to a stop */
    if (throttle > 0) {
      speed += ACCEL * dt;
    } else if (throttle < 0) {
      speed -= (speed > 0 ? BRAKE : ACCEL * 0.6) * dt; // brake first, then reverse
    } else {
      const decel = (ROLL_RESIST + DRAG * Math.abs(speed)) * dt;
      if (Math.abs(speed) <= decel || Math.abs(speed) < STOP_EPS) speed = 0;
      else speed -= Math.sign(speed) * decel;
    }
    speed = THREE.MathUtils.clamp(speed, -MAX_REVERSE, MAX_SPEED);

    /* steering: authority ramps with speed, flips in reverse */
    const speedFrac = Math.min(Math.abs(speed) / (MAX_SPEED * TURN_RAMP), 1);
    if (speed !== 0) {
      heading += STEER_DIR * steer * TURN_RATE * speedFrac * Math.sign(speed) * dt;
    }

    /* integrate position along the car's forward vector */
    const fwdX = forwardZ * Math.sin(heading);
    const fwdZ = forwardZ * Math.cos(heading);
    pos.x += fwdX * speed * dt;
    pos.z += fwdZ * speed * dt;
    if (Math.abs(pos.x) > BOUND) { pos.x = Math.sign(pos.x) * BOUND; speed *= 0.4; }
    if (Math.abs(pos.z) > BOUND) { pos.z = Math.sign(pos.z) * BOUND; speed *= 0.4; }

    rig.position.set(pos.x, 0, pos.z);
    rig.rotation.y = heading;

    /* wheels: roll with speed, front pair steers */
    wheelSpin += (speed / WHEEL_RADIUS) * dt;
    for (const w of rearWheels) w.rotation.x = wheelSpin;
    for (const w of frontWheels) { w.rotation.x = wheelSpin; w.rotation.y = steer * MAX_WHEEL_STEER; }

    /* cosmetic body lean / squat (skipped under reduced-motion) */
    if (!REDUCED) {
      const targetRoll = -steer * speedFrac * 0.06;
      const targetPitch = (throttle > 0 ? -0.012 : throttle < 0 ? 0.02 : 0) * (0.4 + speedFrac);
      lean.rotation.z = damp(lean.rotation.z, targetRoll, 6, dt);
      lean.rotation.x = damp(lean.rotation.x, targetPitch, 6, dt);
    }

    /* camera */
    if (mode === 'chase') {
      _camTarget.set(pos.x - fwdX * 7, 3.2, pos.z - fwdZ * 7);
      const k = REDUCED ? 1 : 1 - Math.exp(-3 * dt);
      camera.position.lerp(_camTarget, k);
      _look.set(pos.x + fwdX * 2, 0.6, pos.z + fwdZ * 2);
      camera.lookAt(_look);
    } else {
      _orbitTarget.set(pos.x, 0.5, pos.z);
      controls.target.lerp(_orbitTarget, 0.2);
      controls.update();
    }

    /* speedometer (flavour km/h) */
    speedEl.textContent = String(Math.round((Math.abs(speed) / MAX_SPEED) * 220)).padStart(3, '0');

    renderer.render(scene, camera);
  }

  /* ----------------------------- resize ------------------------------ */
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

/** Assign a material to a named mesh inside the loaded car, if present. */
function applyMaterial(root: THREE.Object3D, name: string, material: THREE.Material): void {
  const node = root.getObjectByName(name);
  if (node && (node as THREE.Mesh).isMesh) (node as THREE.Mesh).material = material;
}

/** Wire a native <input type="color"> to a material's colour. */
function bindColor(id: string, material: { color: THREE.Color }): void {
  const input = $<HTMLInputElement>(id);
  material.color.set(input.value);
  input.addEventListener('input', () => material.color.set(input.value));
}

boot();
