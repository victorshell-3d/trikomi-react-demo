import * as THREE from 'three/webgpu';

export const PEDESTAL_TOP_Y = 0;

function makeSquareWallGeo(size: number, height: number): THREE.CylinderGeometry {
  const radius = size / Math.SQRT2;
  const geo = new THREE.CylinderGeometry(radius, radius, height, 4, 1, true);
  geo.rotateY(Math.PI / 4);
  return geo;
}

export function createShowcaseKiosk(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'EyewearShowcaseKiosk';
  // Tabletop top sits just beneath FloorPlugin (Y = 0) with zero Z-fighting
  group.position.y = -2.43;

  const darkMetalMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0c0d16'),
    roughness: 0.34,
    metalness: 0.7,
    clearcoat: 0.4,
    clearcoatRoughness: 0.16,
    side: THREE.FrontSide,
  });

  const trimMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#2b2e40'),
    roughness: 0.25,
    metalness: 0.88,
    envMapIntensity: 1.1,
    side: THREE.FrontSide,
  });

  const padMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0e1019'),
    roughness: 0.42,
    metalness: 0.15,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
    side: THREE.FrontSide,
  });

  // 1. Weighted square base plate (open-ended sides + upward-facing top)
  const baseSides = new THREE.Mesh(makeSquareWallGeo(1.25, 0.06), darkMetalMat);
  baseSides.position.y = 0.03;
  group.add(baseSides);

  const baseTopGeo = new THREE.PlaneGeometry(1.25, 1.25);
  baseTopGeo.rotateX(-Math.PI / 2);
  const baseTop = new THREE.Mesh(baseTopGeo, darkMetalMat);
  baseTop.position.y = 0.06;
  group.add(baseTop);

  // 2. Single central square pedestal leg (4ft retail kiosk proportion, open-ended)
  const legHeight = 2.25;
  const legMesh = new THREE.Mesh(makeSquareWallGeo(0.24, legHeight), darkMetalMat);
  legMesh.position.y = 0.06 + legHeight * 0.5;
  group.add(legMesh);

  // 3. Square tabletop (open-ended sides + upward-facing top)
  const topSides = new THREE.Mesh(makeSquareWallGeo(2.2, 0.08), darkMetalMat);
  topSides.position.y = 2.35;
  group.add(topSides);

  const topFaceGeo = new THREE.PlaneGeometry(2.2, 2.2);
  topFaceGeo.rotateX(-Math.PI / 2);
  const topFace = new THREE.Mesh(topFaceGeo, darkMetalMat);
  topFace.position.y = 2.39;
  group.add(topFace);

  // 4. Metallic accent collar trim around tabletop edge (open-ended)
  const trimMesh = new THREE.Mesh(makeSquareWallGeo(2.23, 0.018), trimMat);
  trimMesh.position.y = 2.335;
  group.add(trimMesh);

  // 5. Satin obsidian display pad inlay on top surface (upward-facing only -> Y = -0.025 world)
  const padGeo = new THREE.PlaneGeometry(1.88, 1.88);
  padGeo.rotateX(-Math.PI / 2);
  const padMesh = new THREE.Mesh(padGeo, padMat);
  padMesh.position.y = 2.405;
  group.add(padMesh);

  return group;
}

export function placeOnPedestal(pivot: THREE.Group, yOffset = PEDESTAL_TOP_Y): void {
  pivot.scale.set(1, 1, 1);
  pivot.position.set(0, 0, 0);
  pivot.rotation.set(0, 0, 0);
  pivot.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(pivot);
  if (!box.isEmpty()) {
    const center = new THREE.Vector3();
    box.getCenter(center);
    pivot.position.set(-center.x, yOffset - box.min.y, -center.z);
    pivot.updateMatrixWorld(true);
  }
}

export function disposeShowcaseKiosk(group: THREE.Group): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
}
