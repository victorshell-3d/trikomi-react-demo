import * as THREE from 'three/webgpu';
import { getPatternCanvasCached, type BoxNode } from '@trikomi/core/box';

export interface CandyBoxParams {
  rootNode: BoxNode;
  unfoldProgress: number;
  activePattern: string;
  roughness: number;
  metalness: number;
}

interface StripHierarchy {
  stripPivot: THREE.Group;
  bodyMesh: THREE.Mesh;
  leftNeckPivot: THREE.Group;
  leftNeckMesh: THREE.Mesh;
  leftTailPivot: THREE.Group;
  leftTailMesh: THREE.Mesh;
  rightNeckPivot: THREE.Group;
  rightNeckMesh: THREE.Mesh;
  rightTailPivot: THREE.Group;
  rightTailMesh: THREE.Mesh;
}

/**
 * Rigid-hinge 3D Candy Bonbon Box controller matching Screen_Recording_2026-12-10_153059.mp4.
 * Every panel is a rigid flat surface rotating around its actual crease line:
 * - 4 longitudinal strips (Bottom, Front, Top, Back) + Glue Flap
 * - 8 rigid tapered neck panels hinged at x = +/- bodyLen/2
 * - 8 rigid flared tail panels hinged at the outer neck creases
 * Zero vertex scaling or fake unfolding.
 */
export class CandyBoxController {
  readonly group: THREE.Group;
  private strips: StripHierarchy[] = [];
  private gluePivot: THREE.Group;
  private glueMesh: THREE.Mesh;
  private material: THREE.MeshStandardMaterial;
  private patternTexture: THREE.CanvasTexture | null = null;
  private lastDimKey: string = '';
  private lastPatternKey: string = '';

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'candy-bonbon-root';

    this.material = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    for (let i = 0; i < 4; i++) {
      const stripPivot = new THREE.Group();
      const bodyMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
      const leftNeckPivot = new THREE.Group();
      const leftNeckMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
      const leftTailPivot = new THREE.Group();
      const leftTailMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
      const rightNeckPivot = new THREE.Group();
      const rightNeckMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
      const rightTailPivot = new THREE.Group();
      const rightTailMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);

      for (const m of [bodyMesh, leftNeckMesh, leftTailMesh, rightNeckMesh, rightTailMesh]) {
        m.castShadow = true;
        m.receiveShadow = true;
      }

      leftTailPivot.add(leftTailMesh);
      leftNeckPivot.add(leftNeckMesh, leftTailPivot);
      rightTailPivot.add(rightTailMesh);
      rightNeckPivot.add(rightNeckMesh, rightTailPivot);
      stripPivot.add(bodyMesh, leftNeckPivot, rightNeckPivot);

      // Chain longitudinal strip hinges:
      // Strip 0 (Bottom) -> Strip 1 (Front) -> Strip 2 (Top) -> Strip 3 (Back)
      if (i === 0) {
        this.group.add(stripPivot);
      } else {
        this.strips[i - 1].stripPivot.add(stripPivot);
      }

      this.strips.push({
        stripPivot,
        bodyMesh,
        leftNeckPivot,
        leftNeckMesh,
        leftTailPivot,
        leftTailMesh,
        rightNeckPivot,
        rightNeckMesh,
        rightTailPivot,
        rightTailMesh,
      });
    }

    this.gluePivot = new THREE.Group();
    this.glueMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.glueMesh.castShadow = true;
    this.glueMesh.receiveShadow = true;
    this.gluePivot.add(this.glueMesh);
    this.strips[3].stripPivot.add(this.gluePivot);
  }

  /**
   * Creates a flat quad/trapezoid in the X-Z plane (Y = 0) with Z centered at stripW / 2.
   */
  private createTrapezoidXZ(
    x0: number,
    x1: number,
    w0: number,
    w1: number,
    centerZ: number
  ): THREE.BufferGeometry {
    const z0a = centerZ - w0 / 2;
    const z0b = centerZ + w0 / 2;
    const z1a = centerZ - w1 / 2;
    const z1b = centerZ + w1 / 2;

    const positions = [
      x0, 0, z0a,
      x0, 0, z0b,
      x1, 0, z1a,
      x1, 0, z1b,
    ];
    const uvs = [0, 0, 0, 1, 1, 0, 1, 1];
    const indices = [0, 2, 3, 0, 3, 1];

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  private rebuildGeometry(bodyLen: number, stripW: number, neckLen: number, tailLen: number) {
    const neckW = stripW * 0.34;
    const tailW = stripW * 0.78;
    const cz = stripW / 2;

    for (let i = 0; i < 4; i++) {
      const s = this.strips[i];

      // Strip pivot at Z = stripW from parent (except Strip 0 centered at Z = -stripW/2)
      s.stripPivot.position.set(0, 0, i === 0 ? -stripW / 2 : stripW);

      // Central rectangular body panel
      s.bodyMesh.geometry.dispose();
      s.bodyMesh.geometry = this.createTrapezoidXZ(-bodyLen / 2, bodyLen / 2, stripW, stripW, cz);

      // Left neck (hinged at x = -bodyLen / 2, extending -X to -neckLen)
      s.leftNeckPivot.position.set(-bodyLen / 2, 0, 0);
      s.leftNeckMesh.geometry.dispose();
      s.leftNeckMesh.geometry = this.createTrapezoidXZ(0, -neckLen, stripW, neckW, cz);

      // Left tail (hinged at x = -neckLen on leftNeckPivot, extending -X to -tailLen)
      s.leftTailPivot.position.set(-neckLen, 0, 0);
      s.leftTailMesh.geometry.dispose();
      s.leftTailMesh.geometry = this.createTrapezoidXZ(0, -tailLen, neckW, tailW, cz);

      // Right neck (hinged at x = +bodyLen / 2, extending +X to +neckLen)
      s.rightNeckPivot.position.set(bodyLen / 2, 0, 0);
      s.rightNeckMesh.geometry.dispose();
      s.rightNeckMesh.geometry = this.createTrapezoidXZ(0, neckLen, stripW, neckW, cz);

      // Right tail (hinged at x = +neckLen on rightNeckPivot, extending +X to +tailLen)
      s.rightTailPivot.position.set(neckLen, 0, 0);
      s.rightTailMesh.geometry.dispose();
      s.rightTailMesh.geometry = this.createTrapezoidXZ(0, tailLen, neckW, tailW, cz);
    }

    // Glue flap hinged on outer edge (Z = stripW) of Strip 3
    this.gluePivot.position.set(0, 0, stripW);
    const glueW = 0.22;
    const gPos = [
      -bodyLen / 2, 0, 0,
      bodyLen / 2, 0, 0,
      -bodyLen / 2 + 0.1, 0, glueW,
      bodyLen / 2 - 0.1, 0, glueW,
    ];
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
    gGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
    gGeo.setIndex([0, 2, 3, 0, 3, 1]);
    gGeo.computeVertexNormals();
    this.glueMesh.geometry.dispose();
    this.glueMesh.geometry = gGeo;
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

  update(params: CandyBoxParams) {
    const { rootNode, unfoldProgress, activePattern, roughness, metalness } = params;

    const bodyLen = rootNode.crossExtent ?? 1.6;
    const stripW = rootNode.extent ?? 0.72;
    const tailLen = rootNode.attachments.left?.extent ?? 0.45;
    const neckLen = Math.max(0.32, stripW * 0.56);

    const dimKey = `${bodyLen.toFixed(4)}|${stripW.toFixed(4)}|${tailLen.toFixed(4)}`;
    if (dimKey !== this.lastDimKey) {
      this.lastDimKey = dimKey;
      this.rebuildGeometry(bodyLen, stripW, neckLen, tailLen);
    }

    this.syncMaterial(rootNode.color || '#ffffff', activePattern, roughness, metalness);

    const p = Math.max(0, Math.min(1, unfoldProgress));
    const smoothstep = (e0: number, e1: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };

    // Phase 1 (0.00 -> 0.50): neck & tail end closures unfold flat (1 -> 0)
    const endFoldAmt = 1 - smoothstep(0.0, 0.5, p);
    // Phase 2 (0.50 -> 1.00): 4 longitudinal strips & glue flap unfold flat (1 -> 0)
    const tubeFoldAmt = 1 - smoothstep(0.5, 1.0, p);

    const tubeAngle = (-Math.PI / 2) * tubeFoldAmt; // -90 deg folds upward/inward around +X
    this.strips[0].stripPivot.rotation.set(0, 0, 0);
    this.strips[1].stripPivot.rotation.set(tubeAngle, 0, 0);
    this.strips[2].stripPivot.rotation.set(tubeAngle, 0, 0);
    this.strips[3].stripPivot.rotation.set(tubeAngle, 0, 0);
    this.gluePivot.rotation.set(tubeAngle, 0, 0);

    // Exact rigid neck fold angle: sin(alpha) = (stripW/2 - neckW/2) / neckLen
    const neckW = stripW * 0.34;
    const sinAlpha = Math.min(0.95, (stripW / 2 - neckW / 2) / neckLen);
    const maxNeckAngle = Math.asin(sinAlpha);
    const neckAngle = maxNeckAngle * endFoldAmt;
    // Tail flares back outward relative to the neck
    const tailAngle = -maxNeckAngle * 1.25 * endFoldAmt;

    for (let i = 0; i < 4; i++) {
      const s = this.strips[i];
      // Left neck extends -X, folds upward (+Y) -> rotate around Z by -neckAngle
      s.leftNeckPivot.rotation.set(0, 0, -neckAngle);
      s.leftTailPivot.rotation.set(0, 0, -tailAngle);
      // Right neck extends +X, folds upward (+Y) -> rotate around Z by +neckAngle
      s.rightNeckPivot.rotation.set(0, 0, neckAngle);
      s.rightTailPivot.rotation.set(0, 0, tailAngle);
    }

    this.group.position.set(0, 0.05, 0);
    this.group.visible = true;
  }

  dispose() {
    for (const s of this.strips) {
      s.bodyMesh.geometry.dispose();
      s.leftNeckMesh.geometry.dispose();
      s.leftTailMesh.geometry.dispose();
      s.rightNeckMesh.geometry.dispose();
      s.rightTailMesh.geometry.dispose();
    }
    this.glueMesh.geometry.dispose();
    if (this.patternTexture) {
      this.patternTexture.dispose();
      this.patternTexture = null;
    }
    this.material.dispose();
  }
}
