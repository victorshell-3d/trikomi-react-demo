import * as THREE from 'three';
import type { EyewearParams, PathPoint } from '../store/EyewearStore';

const MM_TO_VIEWER = 0.01;

export class EyewearBuilder {
  private readonly depth = 0.045;
  private readonly bevel = 0.006;

  shapeFromPoints(points: PathPoint[], scale = MM_TO_VIEWER): THREE.Shape {
    const shape = new THREE.Shape();
    if (points.length === 0) return shape;

    shape.moveTo(points[0].x * scale, points[0].y * scale);
    for (let i = 0; i < points.length; i++) {
      const p0 = points[i];
      const p1 = points[(i + 1) % points.length];
      const hasHandles =
        p0.outDx !== 0 || p0.outDy !== 0 || p1.inDx !== 0 || p1.inDy !== 0;

      if (hasHandles) {
        shape.bezierCurveTo(
          (p0.x + p0.outDx) * scale,
          (p0.y + p0.outDy) * scale,
          (p1.x + p1.inDx) * scale,
          (p1.y + p1.inDy) * scale,
          p1.x * scale,
          p1.y * scale
        );
      } else {
        shape.lineTo(p1.x * scale, p1.y * scale);
      }
    }
    return shape;
  }

  offsetPointsOutward(points: PathPoint[], offsetMm: number): PathPoint[] {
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
      const theta = Math.atan2(p.y - cy, p.x - cx);
      return {
        ...p,
        x: p.x + offsetMm * Math.cos(theta),
        y: p.y + offsetMm * Math.sin(theta)
      };
    });
  }

  reversePoints(points: PathPoint[]): PathPoint[] {
    return [...points].reverse().map((p) => ({
      ...p,
      inDx: p.outDx,
      inDy: p.outDy,
      outDx: p.inDx,
      outDy: p.inDy
    }));
  }

  mirrorPoints(points: PathPoint[]): PathPoint[] {
    return [...points].reverse().map((p) => ({
      ...p,
      x: -p.x,
      inDx: -p.outDx,
      inDy: p.outDy,
      outDx: -p.inDx,
      outDy: p.inDy
    }));
  }

  createLensShape(lensPoints: PathPoint[]): THREE.Shape {
    return this.shapeFromPoints(lensPoints);
  }

  private clipPolygonAboveY(pts: THREE.Vector2[], cutY: number): THREE.Vector2[] {
    const out: THREE.Vector2[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const aIn = a.y >= cutY;
      const bIn = b.y >= cutY;
      if (aIn && bIn) {
        out.push(b);
      } else if (aIn && !bIn) {
        const t = (cutY - a.y) / (b.y - a.y || 1e-6);
        out.push(new THREE.Vector2(a.x + (b.x - a.x) * t, cutY));
      } else if (!aIn && bIn) {
        const t = (cutY - a.y) / (b.y - a.y || 1e-6);
        out.push(new THREE.Vector2(a.x + (b.x - a.x) * t, cutY));
        out.push(b);
      }
    }
    return out;
  }

  createRimShape(framePoints: PathPoint[], lensPoints: PathPoint[], frameCrop = 0): THREE.Shape {
    const outer = this.shapeFromPoints(framePoints);
    const hole = this.createLensShape(lensPoints);
    if (frameCrop <= 0) {
      outer.holes.push(hole);
      return outer;
    }

    const outerPts = outer.getPoints(32);
    const holePts = hole.getPoints(32);
    const minY = Math.min(...outerPts.map((p) => p.y));
    const maxY = Math.max(...outerPts.map((p) => p.y));
    const cutY = minY + (maxY - minY) * frameCrop;

    const rotateToCut = (pts: THREE.Vector2[]) => {
      const idx = pts.findIndex((p, i) => Math.abs(p.y - cutY) < 1e-4 && Math.abs(pts[(i - 1 + pts.length) % pts.length].y - cutY) < 1e-4);
      if (idx <= 0) return pts;
      return [...pts.slice(idx), ...pts.slice(0, idx)];
    };

    const clippedOuter = rotateToCut(this.clipPolygonAboveY(outerPts, cutY));
    const clippedHole = rotateToCut(this.clipPolygonAboveY(holePts, cutY));

    const shape = new THREE.Shape();
    if (clippedOuter.length >= 3 && clippedHole.length >= 3) {
      const merged = [...clippedOuter, ...[...clippedHole].reverse()];
      shape.moveTo(merged[0].x, merged[0].y);
      for (let i = 1; i < merged.length; i++) {
        shape.lineTo(merged[i].x, merged[i].y);
      }
      shape.closePath();
    } else if (clippedOuter.length >= 3) {
      shape.moveTo(clippedOuter[0].x, clippedOuter[0].y);
      for (let i = 1; i < clippedOuter.length; i++) {
        shape.lineTo(clippedOuter[i].x, clippedOuter[i].y);
      }
      shape.closePath();
    }
    return shape;
  }

  createTemplePath(templePoints: PathPoint[]): THREE.Shape {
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

    const rimCenterX =
      params.presetRimCenterX != null
        ? params.presetRimCenterX * MM_TO_VIEWER
        : bridgeW * 0.5 + rimT + lensW * 0.5;
    const templeThickness = rimT * 0.85;

    // Build unified symmetrical front frame (right half + mirrored left half) with both lens holes
    const leftFramePoints = this.mirrorPoints(params.framePoints);
    let fullFramePoints = [...params.framePoints, ...leftFramePoints];
    const outerSample = this.shapeFromPoints(fullFramePoints).getPoints(16);
    if (THREE.ShapeUtils.isClockWise(outerSample)) {
      fullFramePoints = this.reversePoints(fullFramePoints);
    }
    const fullFrameShape = this.shapeFromPoints(fullFramePoints);

    const pointInPoly = (pt: THREE.Vector2, poly: THREE.Vector2[]) => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i].x, yi = poly[i].y;
        const xj = poly[j].x, yj = poly[j].y;
        if ((yi > pt.y) !== (yj > pt.y) && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi) {
          inside = !inside;
        }
      }
      return inside;
    };

    [-1, 1].forEach((side) => {
      const sideLensPoints = side === -1 ? this.mirrorPoints(params.lensPoints) : params.lensPoints;
      let shifted = sideLensPoints.map((p) => ({ ...p, x: p.x + side * (rimCenterX / MM_TO_VIEWER) }));
      const holeSample = this.shapeFromPoints(shifted).getPoints(16);
      if (!THREE.ShapeUtils.isClockWise(holeSample)) {
        shifted = this.reversePoints(shifted);
      }
      const allInside = holeSample.every((pt) => pointInPoly(pt, outerSample));
      if (allInside) {
        fullFrameShape.holes.push(this.createLensShape(shifted));
      }
    });

    const frameGeo = new THREE.ExtrudeGeometry(fullFrameShape, {
      depth: this.depth,
      bevelEnabled: true,
      bevelThickness: this.bevel,
      bevelSize: this.bevel,
      bevelSegments: 2,
      curveSegments: 24
    });
    frameGeo.translate(0, 0, -this.depth * 0.5);
    group.add(new THREE.Mesh(frameGeo, frameMat));

    [-1, 1].forEach((side) => {
      const sideLensPoints = side === -1 ? this.mirrorPoints(params.lensPoints) : params.lensPoints;

      const lensShape = this.createLensShape(sideLensPoints);
      const lensGeo = new THREE.ExtrudeGeometry(lensShape, {
        depth: 0.006,
        bevelEnabled: false,
        curveSegments: 24
      });
      lensGeo.translate(0, 0, -0.003);

      const lensMesh = new THREE.Mesh(lensGeo, lensMat);
      lensMesh.position.x = side * rimCenterX;
      group.add(lensMesh);

      const templeShape = this.createTemplePath(params.templePoints);
      const templeGeo = new THREE.ExtrudeGeometry(templeShape, {
        depth: templeThickness,
        bevelEnabled: false,
        curveSegments: 16
      });
      templeGeo.translate(0, 0, -templeThickness * 0.5);
      templeGeo.rotateY(Math.PI * 0.5);

      const templeMesh = new THREE.Mesh(templeGeo, frameMat);
      const outerFrameX = Math.max(...params.framePoints.map((p) => p.x)) * MM_TO_VIEWER;
      templeMesh.position.set(
        side * (outerFrameX - templeThickness * 0.5),
        lensH * 0.18,
        -this.depth * 0.5
      );
      group.add(templeMesh);
    });

    return group;
  }
}
