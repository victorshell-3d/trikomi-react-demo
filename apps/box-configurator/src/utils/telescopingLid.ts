import * as THREE from 'three/webgpu';
import { getPatternCanvasCached, type BoxNode } from '@trikomi/core/box';

export interface TelescopingLidParams {
  rootNode: BoxNode;
  unfoldProgress: number;
  activePattern: string;
  roughness: number;
  metalness: number;
  baseCenter: THREE.Vector3;
  baseMinY: number;
  mode?: 'slide' | 'slide-left-unfold' | 'vertical';
}

/**
 * Manages the 5-sided telescoping top lid for two-piece boxes.
 * - 'slide' mode (box-white-tall): lifts, slides beside the base, and unfolds its 4 hinged
 *   skirts 90 deg flat into a second '+' cross dieline (matching Screen_Recording_2026-12-10_141707.mp4).
 * - 'vertical' mode (box-telescoping-lift): moves purely vertically above the stationary base.
 */
export class TelescopingLidController {
  readonly group: THREE.Group;
  private capGroup: THREE.Group;
  private frontPivot: THREE.Group;
  private backPivot: THREE.Group;
  private leftPivot: THREE.Group;
  private rightPivot: THREE.Group;

  private material: THREE.MeshStandardMaterial;
  private patternTexture: THREE.CanvasTexture | null = null;
  private lastKey: string = '';
  private lastPatternKey: string = '';

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'white-tall-telescoping-lid';

    this.capGroup = new THREE.Group();
    this.frontPivot = new THREE.Group();
    this.backPivot = new THREE.Group();
    this.leftPivot = new THREE.Group();
    this.rightPivot = new THREE.Group();

    this.capGroup.add(this.frontPivot, this.backPivot, this.leftPivot, this.rightPivot);
    this.group.add(this.capGroup);

    this.material = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      roughness: 0.85,
      metalness: 0.0,
    });
  }

  private clearGroupMeshes(target: THREE.Group) {
    for (let i = target.children.length - 1; i >= 0; i--) {
      const child = target.children[i];
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        target.remove(child);
      }
    }
  }

  private rebuildGeometry(boxW: number, boxD: number, lidH: number) {
    this.clearGroupMeshes(this.capGroup);
    this.clearGroupMeshes(this.frontPivot);
    this.clearGroupMeshes(this.backPivot);
    this.clearGroupMeshes(this.leftPivot);
    this.clearGroupMeshes(this.rightPivot);

    const clearance = 0.035;
    const thickness = 0.025;
    const lidW = boxW + clearance * 2;
    const lidD = boxD + clearance * 2;

    const addPart = (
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

    // Top cap centered at y = 0 in capGroup local space
    addPart(this.capGroup, lidW, thickness, lidD, 0, thickness / 2, 0);

    // Hinge pivots along the 4 edges of the top cap
    this.frontPivot.position.set(0, 0, lidD / 2 - thickness / 2);
    addPart(this.frontPivot, lidW, lidH, thickness, 0, -lidH / 2, 0);

    this.backPivot.position.set(0, 0, -lidD / 2 + thickness / 2);
    addPart(this.backPivot, lidW, lidH, thickness, 0, -lidH / 2, 0);

    this.leftPivot.position.set(-lidW / 2 + thickness / 2, 0, 0);
    addPart(this.leftPivot, thickness, lidH, lidD - thickness * 2, 0, -lidH / 2, 0);

    this.rightPivot.position.set(lidW / 2 - thickness / 2, 0, 0);
    addPart(this.rightPivot, thickness, lidH, lidD - thickness * 2, 0, -lidH / 2, 0);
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

  update(params: TelescopingLidParams) {
    const {
      rootNode,
      unfoldProgress,
      activePattern,
      roughness,
      metalness,
      baseCenter,
      baseMinY,
      mode = 'slide',
    } = params;

    const boxW = rootNode.crossExtent ?? 2.0;
    const boxD = rootNode.extent ?? 1.8;
    const wallH =
      rootNode.attachments.bottom?.extent ??
      rootNode.attachments.top?.extent ??
      rootNode.attachments.left?.extent ??
      rootNode.attachments.right?.extent ??
      2.2;

    const lidH =
      mode === 'vertical'
        ? Math.max(0.4, wallH * 0.85)
        : mode === 'slide-left-unfold'
          ? Math.max(0.28, Math.min(0.55, wallH * 0.6))
          : Math.max(0.28, Math.min(0.5, wallH * 0.22));
    const thickness = 0.025;
    const dimKey = `${boxW.toFixed(4)}|${boxD.toFixed(4)}|${lidH.toFixed(4)}`;

    if (dimKey !== this.lastKey) {
      this.lastKey = dimKey;
      this.rebuildGeometry(boxW, boxD, lidH);
    }

    this.syncMaterial(rootNode.color || '#ffffff', activePattern, roughness, metalness);

    const p = Math.max(0, Math.min(1, unfoldProgress));
    const smoothstep = (edge0: number, edge1: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
      return t * t * (3 - 2 * t);
    };

    const closedCapY = baseMinY + wallH + 0.01;

    if (mode === 'vertical') {
      this.frontPivot.rotation.set(0, 0, 0);
      this.backPivot.rotation.set(0, 0, 0);
      this.leftPivot.rotation.set(0, 0, 0);
      this.rightPivot.rotation.set(0, 0, 0);

      const liftPhase = smoothstep(0.0, 0.5, p);
      const openCapY = baseMinY + wallH + lidH + 0.45;
      const currentY = closedCapY + (openCapY - closedCapY) * liftPhase;
      this.group.position.set(baseCenter.x, currentY, baseCenter.z);
      this.group.rotation.set(0, 0, 0);
      this.group.visible = true;
      return;
    }

    if (mode === 'slide-left-unfold') {
      // Phase 1 (0.00 -> 0.50): Lid lifts, moves left (-X) & tilts upright, settles beside base
      // Phase 2 (0.50 -> 1.00): Lid skirts unfold 90 deg flat into '+' cross dieline
      const liftPhase = smoothstep(0.0, 0.2, p);
      const slidePhase = smoothstep(0.12, 0.45, p);
      const tiltUp = smoothstep(0.15, 0.32, p);
      const tiltDown = smoothstep(0.32, 0.5, p);
      const settlePhase = smoothstep(0.3, 0.5, p);
      const skirtUnfold = smoothstep(0.5, 0.95, p);

      const liftedY = baseMinY + wallH + lidH + 0.4;
      const floorCapY = baseMinY + thickness;
      const currentY =
        closedCapY + (liftedY - closedCapY) * liftPhase + (floorCapY - liftedY) * settlePhase;

      const slideDistance = -(boxW / 2 + wallH + boxW / 2 + lidH + 0.75);
      const currentX = baseCenter.x + slideDistance * slidePhase;
      const tiltZ = (Math.PI / 2) * (tiltUp - tiltDown);

      const skirtAngle = (Math.PI / 2) * skirtUnfold;
      this.frontPivot.rotation.set(-skirtAngle, 0, 0);
      this.backPivot.rotation.set(skirtAngle, 0, 0);
      this.leftPivot.rotation.set(0, 0, -skirtAngle);
      this.rightPivot.rotation.set(0, 0, skirtAngle);

      this.group.position.set(currentX, currentY, baseCenter.z);
      this.group.rotation.set(0, 0, tiltZ);
      this.group.visible = true;
      return;
    }

    this.group.rotation.set(0, 0, 0);

    // Phase 1 (0.00 -> 0.50): lid lifts, slides right (+X), and lowers to floor beside base
    // Phase 2 (0.50 -> 0.95): all 4 lid skirts unfold 90 deg flat into '+' cross dieline
    const liftPhase = smoothstep(0.0, 0.2, p);
    const slidePhase = smoothstep(0.15, 0.48, p);
    const settlePhase = smoothstep(0.32, 0.5, p);
    const skirtUnfold = smoothstep(0.5, 0.95, p);

    const liftedY = baseMinY + wallH + lidH + 0.35;
    const floorCapY = baseMinY + thickness;
    const currentY =
      closedCapY + (liftedY - closedCapY) * liftPhase + (floorCapY - liftedY) * settlePhase;

    const slideDistance = boxW / 2 + wallH + boxW / 2 + lidH + 0.55;
    const currentX = baseCenter.x + slideDistance * slidePhase;

    // Unfold skirts outward 90 deg around their top-cap edges
    const skirtAngle = (Math.PI / 2) * skirtUnfold;
    this.frontPivot.rotation.set(-skirtAngle, 0, 0);
    this.backPivot.rotation.set(skirtAngle, 0, 0);
    this.leftPivot.rotation.set(0, 0, -skirtAngle);
    this.rightPivot.rotation.set(0, 0, skirtAngle);

    this.group.position.set(currentX, currentY, baseCenter.z);
    this.group.visible = true;
  }

  dispose() {
    this.clearGroupMeshes(this.capGroup);
    this.clearGroupMeshes(this.frontPivot);
    this.clearGroupMeshes(this.backPivot);
    this.clearGroupMeshes(this.leftPivot);
    this.clearGroupMeshes(this.rightPivot);
    if (this.patternTexture) {
      this.patternTexture.dispose();
      this.patternTexture = null;
    }
    this.material.dispose();
  }
}
