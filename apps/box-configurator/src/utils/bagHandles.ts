import * as THREE from 'three/webgpu';
import type { BoxBuilder, BoxNode } from '@trikomi/core/box';

/**
 * Generates a clean, watermark-free procedural twisted kraft-paper rope texture.
 */
function createTwistedRopeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#b98952';
  ctx.fillRect(0, 0, 128, 128);

  // Diagonal twisted kraft paper strands
  for (let i = -128; i < 256; i += 10) {
    ctx.strokeStyle = 'rgba(92, 58, 24, 0.32)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(222, 185, 134, 0.28)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(i + 4, 0);
    ctx.lineTo(i + 132, 128);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Attaches two arched twisted kraft-paper rope handles directly onto the front and back
 * BoxPanelNodes of `box-paper-bag` so they move with the panels during
 * opening and closing without ever detaching or floating.
 */
export class BagHandlesController {
  private frontHandle: THREE.Group | null = null;
  private backHandle: THREE.Group | null = null;
  private ropeTexture: THREE.CanvasTexture | null = null;
  private material: THREE.MeshStandardMaterial;
  private tabMaterial: THREE.MeshStandardMaterial;
  private lastKey: string = '';

  constructor() {
    this.ropeTexture = createTwistedRopeTexture();
    this.material = new THREE.MeshStandardMaterial({
      map: this.ropeTexture,
      roughness: 0.88,
      metalness: 0.0,
    });
    this.tabMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c59b67'),
      roughness: 0.92,
      metalness: 0.0,
    });
  }

  private createHandleAssembly(panelW: number): THREE.Group {
    const group = new THREE.Group();
    group.name = 'bag-rope-handle';

    const halfSpan = Math.max(0.22, panelW * 0.21);
    const archH = Math.max(0.55, panelW * 0.44);
    const attachDrop = 0.18;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-halfSpan, -attachDrop, 0),
      new THREE.Vector3(-halfSpan * 0.98, archH * 0.42, 0),
      new THREE.Vector3(-halfSpan * 0.68, archH * 0.88, 0),
      new THREE.Vector3(0, archH * 1.02, 0),
      new THREE.Vector3(halfSpan * 0.68, archH * 0.88, 0),
      new THREE.Vector3(halfSpan * 0.98, archH * 0.42, 0),
      new THREE.Vector3(halfSpan, -attachDrop, 0),
    ]);

    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.022, 10, false);
    const ropeMesh = new THREE.Mesh(tubeGeo, this.material);
    ropeMesh.castShadow = true;
    ropeMesh.receiveShadow = true;
    group.add(ropeMesh);

    // Subtle paper attachment tabs at both handle leg ends
    const tabGeo = new THREE.BoxGeometry(0.08, 0.12, 0.018);
    const leftTab = new THREE.Mesh(tabGeo, this.tabMaterial);
    leftTab.position.set(-halfSpan, -attachDrop + 0.04, 0);
    const rightTab = new THREE.Mesh(tabGeo, this.tabMaterial);
    rightTab.position.set(halfSpan, -attachDrop + 0.04, 0);
    group.add(leftTab, rightTab);

    return group;
  }

  private disposeGroup(target: THREE.Group | null) {
    if (!target) return;
    target.parent?.remove(target);
    const disposed = new Set<THREE.BufferGeometry>();
    target.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry && !disposed.has(obj.geometry)) {
        disposed.add(obj.geometry);
        obj.geometry.dispose();
      }
    });
  }

  private getLocalBounds(obj: THREE.Object3D): THREE.Box3 | null {
    let box: THREE.Box3 | null = null;
    if (obj instanceof THREE.Mesh && obj.geometry) {
      obj.geometry.computeBoundingBox();
      if (obj.geometry.boundingBox) {
        box = obj.geometry.boundingBox.clone();
      }
    }
    if (!box) {
      for (const child of obj.children) {
        if (child instanceof THREE.Mesh && child.geometry && child.name !== 'bag-rope-handle') {
          child.geometry.computeBoundingBox();
          if (child.geometry.boundingBox) {
            box = child.geometry.boundingBox.clone();
            break;
          }
        }
      }
    }
    return box;
  }

  update(builder: BoxBuilder, rootNode: BoxNode, active: boolean) {
    if (!active) {
      this.detach();
      return;
    }

    const frontNode = builder.panelNodes.get('bag-front') as unknown as
      | (THREE.Object3D & { object?: THREE.Object3D })
      | undefined;
    const backNode = builder.panelNodes.get('bag-back') as unknown as
      | (THREE.Object3D & { object?: THREE.Object3D })
      | undefined;
    const frontPanel = frontNode?.object ?? frontNode;
    const backPanel = backNode?.object ?? backNode;
    if (!frontPanel || !backPanel) return;

    const panelW = rootNode.crossExtent ?? 1.65;
    const panelH = rootNode.extent ?? 2.35;
    const dimKey = `${panelW.toFixed(4)}|${panelH.toFixed(4)}`;

    if (dimKey !== this.lastKey || !this.frontHandle || !this.backHandle) {
      this.detach();
      this.lastKey = dimKey;

      this.frontHandle = this.createHandleAssembly(panelW);
      this.backHandle = this.createHandleAssembly(panelW);

      frontPanel.add(this.frontHandle);
      backPanel.add(this.backHandle);
    }

    if (this.frontHandle.parent !== frontPanel) {
      frontPanel.add(this.frontHandle);
    }
    if (this.backHandle.parent !== backPanel) {
      backPanel.add(this.backHandle);
    }

    const frontBounds = this.getLocalBounds(frontPanel);
    if (frontBounds) {
      this.frontHandle.position.set(
        (frontBounds.min.x + frontBounds.max.x) / 2,
        frontBounds.max.y,
        0
      );
    } else {
      this.frontHandle.position.set(0, panelH / 2, 0);
    }
    this.frontHandle.rotation.set(0, 0, 0);

    const backBounds = this.getLocalBounds(backPanel);
    if (backBounds) {
      this.backHandle.position.set(
        backBounds.max.x,
        (backBounds.min.y + backBounds.max.y) / 2,
        0
      );
    } else {
      this.backHandle.position.set(panelH / 2, panelW / 2, 0);
    }
    this.backHandle.rotation.set(0, 0, -Math.PI / 2);
  }

  detach() {
    this.disposeGroup(this.frontHandle);
    this.disposeGroup(this.backHandle);
    this.frontHandle = null;
    this.backHandle = null;
    this.lastKey = '';
  }

  dispose() {
    this.detach();
    if (this.ropeTexture) {
      this.ropeTexture.dispose();
      this.ropeTexture = null;
    }
    this.material.dispose();
    this.tabMaterial.dispose();
  }
}
