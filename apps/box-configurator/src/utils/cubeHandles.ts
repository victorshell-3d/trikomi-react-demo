import * as THREE from 'three/webgpu';
import { getPatternCanvasCached, type BoxBuilder, type BoxNode } from '@trikomi/core/box';

/**
 * Attaches two flat die-cut cardboard loop handles onto `cube-top-lid` for `box-cube-handle`.
 * Standing upright (90 deg) when closed (0) and folding flat (0 deg) when unfolded (1).
 */
export class CubeHandlesController {
  private handlesGroup: THREE.Group | null = null;
  private handleA: THREE.Mesh | null = null;
  private handleB: THREE.Mesh | null = null;
  private material: THREE.MeshStandardMaterial;
  private patternTexture: THREE.CanvasTexture | null = null;
  private lastKey: string = '';
  private lastPatternKey: string = '';

  constructor() {
    this.material = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d7a15c'),
      roughness: 0.9,
      metalness: 0.0,
    });
  }

  private createLoopHandleGeometry(span: number): THREE.ExtrudeGeometry {
    const outerR = span * 0.5;
    const innerR = outerR * 0.68;
    const shape = new THREE.Shape();

    shape.absarc(0, 0, outerR, 0, Math.PI, false);
    shape.lineTo(-innerR, 0);
    shape.absarc(0, 0, innerR, Math.PI, 0, true);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.022,
      bevelEnabled: false,
      curveSegments: 24,
    });
    geo.translate(0, 0, -0.011);
    return geo;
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
        if (child instanceof THREE.Mesh && child.geometry && child.name !== 'cube-loop-handle') {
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

  update(
    builder: BoxBuilder,
    rootNode: BoxNode,
    unfoldProgress: number,
    activePattern: string,
    roughness: number,
    metalness: number,
    active: boolean
  ) {
    if (!active) {
      this.detach();
      return;
    }

    const lidNode = builder.panelNodes.get('cube-top-lid') as unknown as
      | (THREE.Object3D & { object?: THREE.Object3D })
      | undefined;
    const lidPanel = lidNode?.object ?? lidNode;
    if (!lidPanel) return;

    this.syncMaterial(rootNode.color || '#ffffff', activePattern, roughness, metalness);

    const lidW = rootNode.crossExtent ?? 1.8;
    const dimKey = `${lidW.toFixed(4)}`;

    if (dimKey !== this.lastKey || !this.handlesGroup || !this.handleA || !this.handleB) {
      this.detach();
      this.lastKey = dimKey;

      this.handlesGroup = new THREE.Group();
      this.handlesGroup.name = 'cube-loop-handles-group';

      const geo = this.createLoopHandleGeometry(lidW * 0.48);
      this.handleA = new THREE.Mesh(geo, this.material);
      this.handleA.name = 'cube-loop-handle';
      this.handleA.castShadow = true;
      this.handleA.receiveShadow = true;

      this.handleB = new THREE.Mesh(geo, this.material);
      this.handleB.name = 'cube-loop-handle';
      this.handleB.castShadow = true;
      this.handleB.receiveShadow = true;

      const offsetZ = 0.08;
      this.handleA.position.set(0, -offsetZ, 0);
      this.handleB.position.set(0, offsetZ, 0);

      this.handlesGroup.add(this.handleA, this.handleB);
      lidPanel.add(this.handlesGroup);
    }

    if (this.handlesGroup.parent !== lidPanel) {
      lidPanel.add(this.handlesGroup);
    }

    // Center on cube-top-lid face
    const bounds = this.getLocalBounds(lidPanel);
    if (bounds) {
      this.handlesGroup.position.set(
        (bounds.min.x + bounds.max.x) / 2,
        (bounds.min.y + bounds.max.y) / 2,
        0.015
      );
    } else {
      this.handlesGroup.position.set(0, lidW / 2, 0.015);
    }

    // Stand upright (+90 deg around X in lid local space) when closed, fold flat (0 deg) when open
    const p = Math.max(0, Math.min(1, unfoldProgress));
    const foldPhase = p * p * (3 - 2 * p);
    const angle = (Math.PI / 2) * (1 - foldPhase);
    this.handleA.rotation.set(angle, 0, 0);
    this.handleB.rotation.set(angle, 0, 0);
  }

  detach() {
    if (this.handlesGroup) {
      this.handlesGroup.parent?.remove(this.handlesGroup);
    }
    if (this.handleA) {
      this.handleA.geometry.dispose();
      this.handleA = null;
    }
    if (this.handleB) {
      this.handleB = null;
    }
    this.handlesGroup = null;
    this.lastKey = '';
  }

  dispose() {
    this.detach();
    if (this.patternTexture) {
      this.patternTexture.dispose();
      this.patternTexture = null;
    }
    this.material.dispose();
  }
}
