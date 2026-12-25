import * as THREE from 'three/webgpu';

export interface VelvetPedestalHandle {
  group: THREE.Group;
  dispose: () => void;
}

function createVelvetTextures(): { colorMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;

  // 1. Color map: deep oxblood/crimson with subtle radial vignette
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');
  if (cCtx) {
    const grad = cCtx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.52);
    grad.addColorStop(0, '#6a0f21');
    grad.addColorStop(0.65, '#4b0816');
    grad.addColorStop(1, '#2d040d');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, size, size);

    // Subtle micro-velvet pile variation
    const imgData = cCtx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const noise = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 10 - 5;
      data[i] = Math.max(0, Math.min(255, data[i] + noise));
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + noise * 0.3));
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + noise * 0.4));
    }
    cCtx.putImageData(imgData, 0, 0);
  }
  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;

  // 2. Bump map: fine velvet fabric grain
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  if (bCtx) {
    const imgData = bCtx.createImageData(size, size);
    const data = imgData.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const hash = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
        const weave = (Math.sin(x * 0.9) * Math.cos(y * 0.9)) * 18;
        const val = Math.max(0, Math.min(255, Math.floor(128 + (hash - 0.5) * 65 + weave)));
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    bCtx.putImageData(imgData, 0, 0);
  }
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 4);

  return { colorMap, bumpMap };
}

function createMarbleTexture(
  baseRgb: [number, number, number],
  veinRgb: [number, number, number],
  seed: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x / size) * 4.0 + seed;
        const ny = (y / size) * 4.0 + seed * 1.7;
        const turb =
          Math.sin(nx * 2.1 + Math.sin(ny * 1.8) * 1.4) * 0.5 +
          Math.sin(nx * 4.7 - ny * 3.2 + Math.cos(nx * 2.5) * 1.1) * 0.25 +
          Math.sin(nx * 9.3 + ny * 7.1) * 0.125;
        const veinRaw = Math.abs(Math.sin((nx * 1.4 + ny * 0.9 + turb) * Math.PI));
        const veinFactor = Math.pow(1.0 - veinRaw, 6.0);
        const cloud = (Math.sin(nx * 1.3 + ny * 1.1) * 0.5 + 0.5) * 10 - 5;

        const idx = (y * size + x) * 4;
        data[idx] = Math.max(0, Math.min(255, Math.round(baseRgb[0] * (1 - veinFactor) + veinRgb[0] * veinFactor + cloud)));
        data[idx + 1] = Math.max(0, Math.min(255, Math.round(baseRgb[1] * (1 - veinFactor) + veinRgb[1] * veinFactor + cloud)));
        data[idx + 2] = Math.max(0, Math.min(255, Math.round(baseRgb[2] * (1 - veinFactor) + veinRgb[2] * veinFactor + cloud)));
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

export const PEDESTAL_HEIGHT = 1.2;

/**
 * Creates a procedural boutique display counter with a deep crimson velvet pad
 * and polished veined marble plinth & bezel. The pedestal bottom sits at y = 0
 * and the top velvet surface sits at y = PEDESTAL_HEIGHT - 0.004.
 */
export function createVelvetPedestal(height: number = PEDESTAL_HEIGHT): VelvetPedestalHandle {
  const group = new THREE.Group();
  group.name = 'JewelryVelvetPedestal';
  group.userData.isEnvObject = true;

  const { colorMap, bumpMap } = createVelvetTextures();
  const lightMarbleTex = createMarbleTexture([238, 232, 224], [148, 140, 130], 1.2);
  const darkMarbleTex = createMarbleTexture([196, 189, 179], [108, 102, 95], 4.6);
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // 1. Pillowed Velvet Cushion (bottom-to-top profile for outward-facing normals)
  const cushionPoints = [
    new THREE.Vector2(0.0, -0.18),
    new THREE.Vector2(2.25, -0.18),
    new THREE.Vector2(2.22, -0.08),
    new THREE.Vector2(2.12, -0.02),
    new THREE.Vector2(1.95, 0.0),
    new THREE.Vector2(0.0, 0.0),
  ];
  const cushionGeo = new THREE.LatheGeometry(cushionPoints, 72);
  cushionGeo.computeVertexNormals();
  geometries.push(cushionGeo);

  const velvetMat = new THREE.MeshPhysicalMaterial({
    map: colorMap,
    bumpMap,
    bumpScale: 0.012,
    roughness: 0.92,
    metalness: 0.0,
    sheen: 1.0,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color('#9e2038'),
  });
  materials.push(velvetMat);

  const cushionMesh = new THREE.Mesh(cushionGeo, velvetMat);
  cushionMesh.position.y = height - 0.004;
  cushionMesh.receiveShadow = true;
  cushionMesh.userData.isEnvObject = true;
  group.add(cushionMesh);

  // 2. Polished Calacatta Marble Bezel around the cushion
  const bezelHeight = 0.12;
  const bezelGeo = new THREE.CylinderGeometry(2.34, 2.38, bezelHeight, 72);
  geometries.push(bezelGeo);

  const lightMarbleMat = new THREE.MeshPhysicalMaterial({
    map: lightMarbleTex,
    metalness: 0.04,
    roughness: 0.16,
    clearcoat: 0.65,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.15,
  });
  materials.push(lightMarbleMat);

  const bezelMesh = new THREE.Mesh(bezelGeo, lightMarbleMat);
  bezelMesh.position.y = height - 0.16;
  bezelMesh.receiveShadow = true;
  bezelMesh.userData.isEnvObject = true;
  group.add(bezelMesh);

  // 3. Smoky Veined Marble Plinth Step
  const plinthHeight = 0.21;
  const plinthGeo = new THREE.CylinderGeometry(2.52, 2.65, plinthHeight, 72);
  geometries.push(plinthGeo);

  const darkMarbleMat = new THREE.MeshPhysicalMaterial({
    map: darkMarbleTex,
    metalness: 0.04,
    roughness: 0.2,
    clearcoat: 0.55,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.1,
  });
  materials.push(darkMarbleMat);

  const plinthMesh = new THREE.Mesh(plinthGeo, darkMarbleMat);
  plinthMesh.position.y = height - 0.325;
  plinthMesh.receiveShadow = true;
  plinthMesh.userData.isEnvObject = true;
  group.add(plinthMesh);

  // 4. Lower Marble Accent Rim + Marble Display Counter Desk (bottom sits at y = 0)
  const trimHeight = 0.05;
  const deskHeight = Math.max(0.2, height - 0.48);
  const deskTrimGeo = new THREE.CylinderGeometry(4.42, 4.46, trimHeight, 72);
  geometries.push(deskTrimGeo);
  const deskTrimMesh = new THREE.Mesh(deskTrimGeo, darkMarbleMat);
  deskTrimMesh.position.y = deskHeight + trimHeight / 2;
  deskTrimMesh.receiveShadow = true;
  deskTrimMesh.userData.isEnvObject = true;
  group.add(deskTrimMesh);

  const deskGeo = new THREE.CylinderGeometry(4.4, 4.5, deskHeight, 72);
  geometries.push(deskGeo);

  const deskMesh = new THREE.Mesh(deskGeo, lightMarbleMat);
  deskMesh.position.y = deskHeight / 2;
  deskMesh.receiveShadow = true;
  deskMesh.userData.isEnvObject = true;
  group.add(deskMesh);

  return {
    group,
    dispose: () => {
      colorMap.dispose();
      bumpMap.dispose();
      lightMarbleTex.dispose();
      darkMarbleTex.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
