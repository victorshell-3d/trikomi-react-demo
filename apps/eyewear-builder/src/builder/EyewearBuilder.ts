import * as THREE from 'three';
import type { EyewearParams, Point2D } from '../store/EyewearStore';

const MM_TO_VIEWER = 0.01;

export class EyewearBuilder {
  private readonly depth = 0.045;
  private readonly bevel = 0.006;

  shapeFromPoints(points: Point2D[], scale = MM_TO_VIEWER): THREE.Shape {
    const shape = new THREE.Shape();
    if (points.length === 0) return shape;

    shape.moveTo(points[0].x * scale, points[0].y * scale);
    for (let i = 1; i < points.length; i++) {
      shape.lineTo(points[i].x * scale, points[i].y * scale);
    }
    shape.closePath();
    return shape;
  }

  /**
   * Offsets a closed 2D polygon outward from its centroid by `offset` (in mm).
   */
  offsetPointsOutward(points: Point2D[], offsetMm: number): Point2D[] {
    if (points.length === 0) return [];
    let cx = 0;
    let cy = 0;
    for (const p of points) {
      cx += p.x;
      cy += p.y;
    }
    cx /= points.length;
    cy /= points.length;

    return points.map((p) => {
      const dx = p.x - cx;
      const dy = p.y - cy;
      const len = Math.hypot(dx, dy) || 1;
      return {
        x: p.x + (dx / len) * offsetMm,
        y: p.y + (dy / len) * offsetMm
      };
    });
  }

  createLensShape(lensPoints: Point2D[]): THREE.Shape {
    return this.shapeFromPoints(lensPoints);
  }

  createRimShape(lensPoints: Point2D[], rimThicknessMm: number): THREE.Shape {
    const outerPoints = this.offsetPointsOutward(lensPoints, rimThicknessMm);
    const outer = this.shapeFromPoints(outerPoints);
    const hole = this.createLensShape(lensPoints);
    outer.holes.push(hole);
    return outer;
  }

  createBridgeShape(bridgePoints: Point2D[]): THREE.Shape {
    return this.shapeFromPoints(bridgePoints);
  }

  createTemplePath(templePoints: Point2D[]): THREE.Shape {
    return this.shapeFromPoints(templePoints);
  }

  build(params: EyewearParams): THREE.Group {
    const group = new THREE.Group();
    group.name = 'ProceduralEyewear';

    const lensW = params.lensWidth * MM_TO_VIEWER;
    const lensH = params.lensHeight * MM_TO_VIEWER;
    const bridgeW = params.bridgeWidth * MM_TO_VIEWER;
    const rimT = params.rimThickness * MM_TO_VIEWER;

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

    [-1, 1].forEach((side) => {
      const sideLensPoints =
        side === -1 ? [...params.lensPoints].reverse().map((p) => ({ x: -p.x, y: p.y })) : params.lensPoints;

      const rimShape = this.createRimShape(sideLensPoints, params.rimThickness);
      const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
        depth: this.depth,
        bevelEnabled: true,
        bevelThickness: this.bevel,
        bevelSize: this.bevel,
        bevelSegments: 2,
        curveSegments: 16
      });
      rimGeo.translate(0, 0, -this.depth * 0.5);

      const rimMesh = new THREE.Mesh(rimGeo, frameMat);
      rimMesh.position.x = side * rimCenterX;
      group.add(rimMesh);

      const lensShape = this.createLensShape(sideLensPoints);
      const lensGeo = new THREE.ExtrudeGeometry(lensShape, {
        depth: 0.012,
        bevelEnabled: false,
        curveSegments: 16
      });
      lensGeo.translate(0, 0, -0.006);

      const lensMesh = new THREE.Mesh(lensGeo, lensMat);
      lensMesh.position.x = side * rimCenterX;
      group.add(lensMesh);

      const templeShape = this.createTemplePath(params.templePoints);
      const templeGeo = new THREE.ExtrudeGeometry(templeShape, {
        depth: templeThickness,
        bevelEnabled: false,
        curveSegments: 12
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
    const bridgeDepth = this.depth * 0.9;
    const bridgeShape = this.createBridgeShape(params.bridgePoints);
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
