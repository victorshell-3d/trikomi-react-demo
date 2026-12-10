import * as THREE from 'three/webgpu';
import { getPatternCanvasCached, type BoxNode } from '@trikomi/core/box';

export interface DrawerTrayParams {
  rootNode: BoxNode;
  unfoldProgress: number;
  activePattern: string;
  roughness: number;
  metalness: number;
  baseCenter: THREE.Vector3;
  baseMinY: number;
}

/**
 * Manages the 5-sided inner drawer tray for the Drawer Sliding Sleeve Box.
 * Slides purely horizontally (+X on open, -X on close) inside the stationary outer sleeve.
 */
export class DrawerTrayController {
  readonly group: THREE.Group;
  private material: THREE.MeshStandardMaterial;
  private patternTexture: THREE.CanvasTexture | null = null;
  private lastKey: string = '';
  private lastPatternKey: string = '';

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'drawer-inner-tray';
    this.material = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      roughness: 0.85,
      metalness: 0.0,
    });
  }

  private rebuildGeometry(boxW: number, boxD: number, wallH: number) {
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
      }
      this.group.remove(child);
    }

    const clearance = 0.035;
    const thickness = 0.025;
    const trayW = Math.max(0.2, boxW - clearance * 2);
    const trayD = Math.max(0.2, boxD - clearance * 2);
    const trayH = Math.max(0.15, wallH - clearance * 2);

    const addPart = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geo, this.material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    };

    // Bottom base
    addPart(trayW, thickness, trayD, 0, thickness / 2, 0);
    // Front & back walls
    addPart(trayW, trayH, thickness, 0, trayH / 2, trayD / 2 - thickness / 2);
    addPart(trayW, trayH, thickness, 0, trayH / 2, -trayD / 2 + thickness / 2);
    // Left & right walls
    addPart(thickness, trayH, trayD - thickness * 2, -trayW / 2 + thickness / 2, trayH / 2, 0);
    addPart(thickness, trayH, trayD - thickness * 2, trayW / 2 - thickness / 2, trayH / 2, 0);
  }

  private syncMaterial(
    colorHex: string,
    activePattern: string,
    roughness: number,
    metalness: number
  ) {
    this.material.roughness = roughness;
    this.material.metalness = metalness;

    const patternKey = `${activePattern}|${colorHex}`;
    if (patternKey !== this.lastPatternKey) {
      this.lastPatternKey = patternKey;

      if (this.patternTexture) {
        this.patternTexture.dispose();
        this.patternTexture = null;
      }

      if (activePattern && activePattern !== 'none') {
        const swatch = getPatternCanvasCached(activePattern, colorHex);
        if (swatch) {
          this.patternTexture = new THREE.CanvasTexture(swatch);
          this.patternTexture.wrapS = THREE.RepeatWrapping;
          this.patternTexture.wrapT = THREE.RepeatWrapping;
          this.patternTexture.colorSpace = THREE.SRGBColorSpace;
          this.material.map = this.patternTexture;
          this.material.color.set('#ffffff');
        } else {
          this.material.map = null;
          this.material.color.set(colorHex);
        }
      } else {
        this.material.map = null;
        this.material.color.set(colorHex);
      }
      this.material.needsUpdate = true;
    }
  }

  update(params: DrawerTrayParams) {
    const { rootNode, unfoldProgress, activePattern, roughness, metalness, baseCenter, baseMinY } =
      params;

    const boxW = rootNode.crossExtent ?? 2.4;
    const boxD = rootNode.extent ?? 1.8;
    const wallH =
      rootNode.attachments.bottom?.extent ??
      rootNode.attachments.top?.extent ??
      0.85;

    const dimKey = `${boxW.toFixed(4)}|${boxD.toFixed(4)}|${wallH.toFixed(4)}`;
    if (dimKey !== this.lastKey) {
      this.lastKey = dimKey;
      this.rebuildGeometry(boxW, boxD, wallH);
    }

    this.syncMaterial(rootNode.color || '#ffffff', activePattern, roughness, metalness);

    // Purely horizontal translation along +X (0 = closed inside sleeve, 1 = slid out to the right)
    const p = Math.max(0, Math.min(1, unfoldProgress));
    const slidePhase = p * p * (3 - 2 * p);
    const slideDistance = boxW + 0.55;
    const clearance = 0.035;

    this.group.position.set(
      baseCenter.x + slideDistance * slidePhase,
      baseMinY + clearance,
      baseCenter.z
    );
    this.group.visible = true;
  }

  dispose() {
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
      }
      this.group.remove(child);
    }
    if (this.patternTexture) {
      this.patternTexture.dispose();
      this.patternTexture = null;
    }
    this.material.dispose();
  }
}
