import * as THREE from 'three';

/**
 * Open-world ground: one big plane textured with a procedurally drawn HTML
 * canvas (no image asset to download). Grass/dirt noise is painted once, then
 * tiled with RepeatWrapping so the whole world reads as natural terrain.
 */
export function createGround(maxAnisotropy: number): { mesh: THREE.Mesh; dispose: () => void } {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // base grass
  ctx.fillStyle = '#3f5e2c';
  ctx.fillRect(0, 0, size, size);

  // fine speckle (light + dark blades)
  for (let i = 0; i < 14000; i++) {
    const light = Math.random() < 0.5;
    ctx.fillStyle = light
      ? `rgba(150,180,90,${0.04 + Math.random() * 0.07})`
      : `rgba(20,35,12,${0.05 + Math.random() * 0.08})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }

  // soft dirt patches
  for (let i = 0; i < 36; i++) {
    const x = Math.random() * size, y = Math.random() * size, r = 12 + Math.random() * 46;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(120,92,52,0.30)');
    g.addColorStop(1, 'rgba(120,92,52,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(300, 300);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  const geo = new THREE.PlaneGeometry(6000, 6000);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;

  return {
    mesh,
    dispose: () => { geo.dispose(); mat.dispose(); tex.dispose(); },
  };
}
