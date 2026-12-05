import * as THREE from 'three';
import type { EyewearParams } from '../store/EyewearStore';

const MM_TO_VIEWER = 0.01;

export class EyewearBuilder {
  private readonly depth = 0.045;
  private readonly bevel = 0.006;

  /**
   * Creates a centered rounded-rectangle shape with centerline at (0, 0)
   * spanning [-width/2, +width/2] and [-height/2, +height/2].
   */
  createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
    const shape = new THREE.Shape();
    const hw = width * 0.5;
    const hh = height * 0.5;
    const r = Math.min(radius, hw - 0.0001, hh - 0.0001);

    shape.moveTo(-hw + r, -hh);
    shape.lineTo(hw - r, -hh);
    shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
    shape.lineTo(hw, hh - r);
    shape.quadraticCurveTo(hw, hh, hw - r, hh);
    shape.lineTo(-hw + r, hh);
    shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
    shape.lineTo(-hw, -hh + r);
    shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    return shape;
  }

  createLensShape(lensW: number, lensH: number, radius: number): THREE.Shape {
    return this.createRoundedRectShape(lensW, lensH, radius);
  }

  createRimShape(lensW: number, lensH: number, rimT: number, radius: number): THREE.Shape {
    const outer = this.createRoundedRectShape(lensW + rimT * 2, lensH + rimT * 2, radius + rimT * 0.5);
    const hole = this.createLensShape(lensW, lensH, radius);
    outer.holes.push(hole);
    return outer;
  }

  /**
   * Bridge spans strictly [-bridgeW/2, +bridgeW/2] with centerline at x = 0
   * so it meets the inner rim edges flush without overlapping.
   */
  createBridgeShape(bridgeW: number, bridgeH: number): THREE.Shape {
    return this.createRoundedRectShape(bridgeW, bridgeH, Math.min(bridgeH * 0.25, bridgeW * 0.15));
  }

  /**
   * Creates a temple side-profile path starting at z = 0 (flush with rim back face)
   * and extending along -Z with an ergonomic ear-bend at the tip.
   */
  createTemplePath(templeL: number, templeH: number): THREE.Shape {
    const straightL = templeL * 0.72;
    const tipDrop = templeL * 0.22;
    const halfH = templeH * 0.5;

    const shape = new THREE.Shape();
    shape.moveTo(0, halfH);
    shape.lineTo(straightL, halfH);
    shape.quadraticCurveTo(templeL * 0.92, halfH, templeL, -tipDrop);
    shape.lineTo(templeL - templeH * 0.9, -tipDrop - templeH * 0.2);
    shape.quadraticCurveTo(templeL * 0.86, -halfH, straightL, -halfH);
    shape.lineTo(0, -halfH);
    shape.closePath();
    return shape;
  }

  build(params: EyewearParams): THREE.Group {
    const group = new THREE.Group();
    group.name = 'ProceduralEyewear';

    const lensW = params.lensWidth * MM_TO_VIEWER;
    const lensH = params.lensHeight * MM_TO_VIEWER;
    const bridgeW = params.bridgeWidth * MM_TO_VIEWER;
    const rimT = params.rimThickness * MM_TO_VIEWER;
    const templeL = params.templeLength * MM_TO_VIEWER;
    const radius = Math.min(lensW, lensH) * params.cornerRadius;

    const frameMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(params.frameColor),
      roughness: 0.32,
      metalness: 0.15
    });

    const lensMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(params.lensTint),
      transparent: true,
      opacity: params.lensOpacity,
      roughness: 0.05,
      metalness: 0.0,
      ior: 1.5,
      transmission: 0.6
    });

    // Rim inner edge sits at ±bridgeW/2; rim center is at ±(bridgeW/2 + rimT + lensW/2)
    const rimCenterX = bridgeW * 0.5 + rimT + lensW * 0.5;
    const templeThickness = rimT * 0.85;
    const templeH = rimT * 1.15;

    [-1, 1].forEach((side) => {
      const rimShape = this.createRimShape(lensW, lensH, rimT, radius);
      const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
        depth: this.depth,
        bevelEnabled: true,
        bevelThickness: this.bevel,
        bevelSize: this.bevel,
        bevelSegments: 2,
        curveSegments: 24
      });
      rimGeo.translate(0, 0, -this.depth * 0.5);

      const rimMesh = new THREE.Mesh(rimGeo, frameMat);
      rimMesh.position.x = side * rimCenterX;
      group.add(rimMesh);

      const lensShape = this.createLensShape(lensW, lensH, radius);
      const lensGeo = new THREE.ExtrudeGeometry(lensShape, {
        depth: 0.012,
        bevelEnabled: false,
        curveSegments: 24
      });
      lensGeo.translate(0, 0, -0.006);

      const lensMesh = new THREE.Mesh(lensGeo, lensMat);
      lensMesh.position.x = side * rimCenterX;
      group.add(lensMesh);

      // Temple extruded along X, rotated so +X maps to -Z (extending backward from z = -depth/2)
      const templeShape = this.createTemplePath(templeL, templeH);
      const templeGeo = new THREE.ExtrudeGeometry(templeShape, {
        depth: templeThickness,
        bevelEnabled: false,
        curveSegments: 16
      });
      templeGeo.translate(0, 0, -templeThickness * 0.5);
      templeGeo.rotateY(Math.PI * 0.5);

      const templeMesh = new THREE.Mesh(templeGeo, frameMat);
      const outerRimX = rimCenterX + lensW * 0.5 + rimT;
      templeMesh.position.set(
        side * (outerRimX - templeThickness * 0.5),
        lensH * 0.18,
        -this.depth * 0.5
      );
      group.add(templeMesh);
    });

    // Bridge spans strictly [-bridgeW/2, +bridgeW/2] at x = 0 (zero overlap with rims)
    const bridgeH = rimT * 1.2;
    const bridgeDepth = this.depth * 0.9;
    const bridgeShape = this.createBridgeShape(bridgeW, bridgeH);
    const bridgeGeo = new THREE.ExtrudeGeometry(bridgeShape, {
      depth: bridgeDepth,
      bevelEnabled: false,
      curveSegments: 12
    });
    bridgeGeo.translate(0, 0, -bridgeDepth * 0.5);

    const bridgeMesh = new THREE.Mesh(bridgeGeo, frameMat);
    bridgeMesh.position.set(0, lensH * 0.25, 0);
    group.add(bridgeMesh);

    return group;
  }
}
