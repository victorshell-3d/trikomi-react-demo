import * as THREE from 'three/webgpu';
import { getPatternCanvasCached, type BoxNode } from '@trikomi/core/box';

export interface SplitWingParams {
  rootNode: BoxNode;
  unfoldProgress: number;
  activePattern: string;
  roughness: number;
  metalness: number;
  baseCenter: THREE.Vector3;
  baseMinY: number;
}

/**
 * Manages the left and right center-split outer wing assemblies for box-split-wing.
 * Each wing contains an outer side wall, half top lid, half front wall, and half back wall,
 * pivoting around the bottom-left (+Z rotation) and bottom-right (-Z rotation) edges.
 */
export class SplitWingController {
  readonly group: THREE.Group;
  private leftPivot: THREE.Group;
  private rightPivot: THREE.Group;
  private material: THREE.MeshStandardMaterial;
  private patternTexture: THREE.CanvasTexture | null = null;
  private lastKey: string = '';
  private lastPatternKey: string = '';

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'split-wing-assembly';

    this.leftPivot = new THREE.Group();
    this.leftPivot.name = 'split-wing-left-pivot';
    this.rightPivot = new THREE.Group();
    this.rightPivot.name = 'split-wing-right-pivot';

    this.group.add(this.leftPivot);
    this.group.add(this.rightPivot);

    this.material = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      roughness: 0.85,
      metalness: 0.0,
    });
  }

  private clearGroup(target: THREE.Group) {
    while (target.children.length > 0) {
      const child = target.children[0];
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
      }
      target.remove(child);
    }
  }

  private rebuildGeometry(boxW: number, boxD: number, wallH: number) {
    this.clearGroup(this.leftPivot);
    this.clearGroup(this.rightPivot);

    const clearance = 0.025;
    const thickness = 0.022;
    const seamGap = 0.008;
    const wingD = boxD + clearance * 2;
    const wingH = wallH + thickness;
    const halfW = boxW / 2 + clearance - seamGap / 2;

    const addPanel = (
      parent: THREE.Group,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number
    ) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geo, this.material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
    };

    // Left wing: pivot at bottom-left outer edge (x = 0, y = 0 in leftPivot local space),
    // extending +X from 0 to halfW and +Y from 0 to wingH.
    addPanel(this.leftPivot, thickness, wingH, wingD, thickness / 2, wingH / 2, 0); // Left outer wall
    addPanel(this.leftPivot, halfW, thickness, wingD, halfW / 2, wingH - thickness / 2, 0); // Left top lid half
    addPanel(this.leftPivot, halfW, wingH, thickness, halfW / 2, wingH / 2, wingD / 2 - thickness / 2); // Left front half
    addPanel(this.leftPivot, halfW, wingH, thickness, halfW / 2, wingH / 2, -wingD / 2 + thickness / 2); // Left back half

    // Right wing: pivot at bottom-right outer edge (x = 0, y = 0 in rightPivot local space),
    // extending -X from 0 to -halfW and +Y from 0 to wingH.
    addPanel(this.rightPivot, thickness, wingH, wingD, -thickness / 2, wingH / 2, 0); // Right outer wall
    addPanel(this.rightPivot, halfW, thickness, wingD, -halfW / 2, wingH - thickness / 2, 0); // Right top lid half
    addPanel(this.rightPivot, halfW, wingH, thickness, -halfW / 2, wingH / 2, wingD / 2 - thickness / 2); // Right front half
    addPanel(this.rightPivot, halfW, wingH, thickness, -halfW / 2, wingH / 2, -wingD / 2 + thickness / 2); // Right back half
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

  update(params: SplitWingParams) {
    const { rootNode, unfoldProgress, activePattern, roughness, metalness, baseCenter, baseMinY } =
      params;

    const boxW = rootNode.crossExtent ?? 2.6;
    const boxD = rootNode.extent ?? 1.8;
    const wallH =
      rootNode.attachments.bottom?.extent ??
      rootNode.attachments.top?.extent ??
      0.9;

    const dimKey = `${boxW.toFixed(4)}|${boxD.toFixed(4)}|${wallH.toFixed(4)}`;
    if (dimKey !== this.lastKey) {
      this.lastKey = dimKey;
      this.rebuildGeometry(boxW, boxD, wallH);
    }

    this.syncMaterial(rootNode.color || '#ffffff', activePattern, roughness, metalness);

    const clearance = 0.025;
    this.leftPivot.position.set(baseCenter.x - boxW / 2 - clearance, baseMinY, baseCenter.z);
    this.rightPivot.position.set(baseCenter.x + boxW / 2 + clearance, baseMinY, baseCenter.z);

    // Smoothly pivot left wing +90 deg (CCW) and right wing -90 deg (CW) outward
    const p = Math.max(0, Math.min(1, unfoldProgress));
    const ease = p * p * (3 - 2 * p);
    const angle = (Math.PI / 2) * ease;

    this.leftPivot.rotation.set(0, 0, angle);
    this.rightPivot.rotation.set(0, 0, -angle);
    this.group.visible = true;
  }

  dispose() {
    this.clearGroup(this.leftPivot);
    this.clearGroup(this.rightPivot);
    if (this.patternTexture) {
      this.patternTexture.dispose();
      this.patternTexture = null;
    }
    this.material.dispose();
  }
}
