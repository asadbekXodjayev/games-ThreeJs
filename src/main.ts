import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

import './style.css';

/**
 * Ferrari 458 Italia car-paint showcase — a faithful port of the official
 * three.js example `webgl_materials_car`, adapted to this Vite + TypeScript
 * project.
 *
 *  - GLB model (Draco-compressed) loaded from /public, decoder served locally
 *  - HDR equirectangular environment drives the clearcoat reflections
 *  - MeshPhysicalMaterial car paint (clearcoat) + glass (transmission)
 *  - spinning wheels + a scrolling grid sell the turntable motion
 *  - native colour pickers retint body / details / glass live
 *
 * Model: Ferrari 458 Italia by vicent091036 (sketchfab).
 */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el as T;
};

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

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.minDistance = 3;
  controls.maxDistance = 9;
  controls.maxPolarAngle = THREE.MathUtils.degToRad(90);
  controls.target.set(0, 0.5, 0);
  controls.update();

  /* ------------------------------ scene ------------------------------ */
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x333333);
  scene.fog = new THREE.Fog(0x333333, 10, 15);

  const env = new RGBELoader().load('/textures/venice_sunset_1k.hdr', () => {
    env.mapping = THREE.EquirectangularReflectionMapping;
  });
  scene.environment = env;

  // floor grid — its z-scroll fakes forward motion under the turntable
  const grid = new THREE.GridHelper(20, 40, 0xffffff, 0xffffff);
  const gridMat = grid.material as THREE.LineBasicMaterial;
  gridMat.opacity = 0.2;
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

  /* ------------------------------- car ------------------------------- */
  const wheels: THREE.Object3D[] = [];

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

      for (const w of ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']) {
        const wheel = car.getObjectByName(w);
        if (wheel) wheels.push(wheel);
      }

      // baked contact shadow plane, multiplied onto the grid
      const shadowMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.655 * 4, 1.3 * 4),
        new THREE.MeshBasicMaterial({
          map: shadow, blending: THREE.MultiplyBlending, toneMapped: false, transparent: true,
        }),
      );
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.renderOrder = 2;
      car.add(shadowMesh);

      scene.add(car);
      $('loader').classList.add('is-hidden');
    },
    undefined,
    (err) => {
      console.error('Failed to load ferrari.glb', err);
      $('loader-text').textContent = 'Failed to load the car model.';
    },
  );

  /* ------------------------------ loop ------------------------------- */
  function animate(): void {
    controls.update();

    if (!REDUCED) {
      const t = -performance.now() / 1000;
      for (const wheel of wheels) wheel.rotation.x = t * Math.PI * 2;
      grid.position.z = -t % 1;
    }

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
function applyMaterial(
  root: THREE.Object3D,
  name: string,
  material: THREE.Material,
): void {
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
