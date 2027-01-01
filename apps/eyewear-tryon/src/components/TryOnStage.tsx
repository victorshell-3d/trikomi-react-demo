import React, { useCallback, useEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import * as THREE from 'three/webgpu';
import { EnvironmentPlugin, FloorPlugin, OrbitControlsPlugin, ThreeViewer, modelManager, useViewerStore } from '@trikomi/core';
import { EyewearBuilder, eyewearStore } from '@trikomi/core/eyewear';
import { FaceMocapPlugin } from '@trikomi/core/face-mocap';
import { EighthWallSDK, type VideoColorGrade } from '@trikomi/core/8thwall';
import { PEDESTAL_TOP_Y, createShowcaseKiosk, disposeShowcaseKiosk, placeOnPedestal } from '../../../eyewear-builder/src/components/ShowcaseKiosk';
import { EyewearProduct, FitAdjustments } from '../types/eyewear';
import {
  CameraIcon,
  RotateIcon,
  ZoomIcon,
} from './Icons';

export type TrackingBackend = 'mediapipe' | '8thwall';

export interface TryOnStageProps {
  product: EyewearProduct;
  fit: FitAdjustments;
  embedded?: boolean;
  trackingBackend?: TrackingBackend;
  onSnapshotCaptured: (message: string) => void;
}

const eyewearBuilder = new EyewearBuilder();

const ENV_MAP_URL = `${import.meta.env.BASE_URL}environments/eb628d46-c968-42e2-b343-198f28fe4b5d.webp`;
const STAGE_ELEVATION_Y = 2.43;
const WASM_BASE = `${import.meta.env.BASE_URL}assets/wasm`.replace(/\/+/g, '/').replace(':/', '://');
const MODEL_TASK_PATH = `${import.meta.env.BASE_URL}ml/face_landmarker.task`.replace(/\/+/g, '/').replace(':/', '://');

interface WindowWithXR8 extends Window {
  XR8?: {
    removeCameraPipelineModule?: (name: string) => void;
  };
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function sampleCurveTableValues(
  curve: [number, number, number, number, number],
  tint: number,
  steps = 17
): string {
  const h = 0.25;
  const d0 = (curve[1] - curve[0]) / h;
  const d1 = (curve[2] - curve[1]) / h;
  const d2 = (curve[3] - curve[2]) / h;
  const d3 = (curve[4] - curve[3]) / h;
  const avg = (a: number, b: number) => (a * b <= 0 ? 0 : 0.5 * (a + b));
  const m = [d0, avg(d0, d1), avg(d1, d2), avg(d2, d3), d3];
  const deltas = [d0, d1, d2, d3];
  for (let i = 0; i < 4; i++) {
    const dk = deltas[i];
    if (Math.abs(dk) < 1e-6) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const alpha = m[i] / dk;
    const beta = m[i + 1] / dk;
    const sumSq = alpha * alpha + beta * beta;
    if (sumSq > 9.0) {
      const tau = 3.0 / Math.sqrt(sumSq);
      m[i] = tau * alpha * dk;
      m[i + 1] = tau * beta * dk;
    }
  }
  const hermite = (y0: number, y1: number, m0: number, m1: number, t: number) => {
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * y0 +
      (t3 - 2 * t2 + t) * (h * m0) +
      (-2 * t3 + 3 * t2) * y1 +
      (t3 - t2) * (h * m1)
    );
  };
  const out: string[] = [];
  for (let i = 0; i < steps; i++) {
    const x = i / (steps - 1);
    const seg = Math.min(3, Math.floor(x * 4));
    const t = (x - seg * h) / h;
    const y = clampNumber(hermite(curve[seg], curve[seg + 1], m[seg], m[seg + 1], t) * tint, 0, 1);
    out.push(y.toFixed(4));
  }
  return out.join(' ');
}

function analyzeEnvMapGrade(tex: THREE.Texture): VideoColorGrade | null {
  const img = tex.image;
  if (!img || typeof document === 'undefined') return null;
  try {
    const w = 16;
    const h = 8;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    const count = w * h;
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    const lumas = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const r = data[i * 4] / 255;
      const g = data[i * 4 + 1] / 255;
      const b = data[i * 4 + 2] / 255;
      sumR += r;
      sumG += g;
      sumB += b;
      lumas[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }

    const meanR = sumR / count;
    const meanG = sumG / count;
    const meanB = sumB / count;
    const meanLum = 0.2126 * meanR + 0.7152 * meanG + 0.0722 * meanB;

    let varSum = 0;
    for (let i = 0; i < count; i++) {
      const d = lumas[i] - meanLum;
      varSum += d * d;
    }
    const stdLum = Math.sqrt(varSum / count);
    const avgRgb = (meanR + meanG + meanB) / 3 || 1;

    // Photoshop-style monotonic luminance curve: anchor blacks & whites, lift shadows/midtones, soft highlight shoulder
    const shadows = clampNumber(0.28 + (meanLum - 0.4) * 0.22, 0.24, 0.38);
    const midtones = clampNumber(0.56 + (meanLum - 0.4) * 0.24, 0.50, 0.66);
    const highlights = clampNumber(0.79 + (meanLum - 0.4) * 0.14, 0.74, 0.85);

    return {
      exposure: clampNumber(0.92 + (meanLum - 0.45) * 0.45, 0.85, 1.25),
      gamma: clampNumber(1.0 - (meanLum - 0.45) * 0.35, 0.82, 1.08),
      contrast: clampNumber(0.96 + (stdLum - 0.22) * 0.45, 0.92, 1.12),
      saturation: clampNumber(0.98 + (stdLum - 0.22) * 0.15, 0.90, 1.08),
      tintR: clampNumber(1 + (meanR / avgRgb - 1) * 0.2, 0.88, 1.12),
      tintG: clampNumber(1 + (meanG / avgRgb - 1) * 0.2, 0.88, 1.12),
      tintB: clampNumber(1 + (meanB / avgRgb - 1) * 0.2, 0.88, 1.12),
      curve: [0.0, shadows, midtones, highlights, 1.0],
    };
  } catch {
    return null;
  }
}

function buildRoundedBoxOccluder(localBox: THREE.Box3): THREE.Mesh {
  const isDebugMode =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');

  const size = localBox.getSize(new THREE.Vector3());
  const center = localBox.getCenter(new THREE.Vector3());

  // Keep X strictly narrower than outer temples and Z strictly inside [min.z, max.z]
  // so it never clips the front rim/lenses or skews model bounding-box scaling.
  const w = Math.max(0.05, size.x * 0.88);
  const h = Math.max(0.05, size.y * 2.2);
  const frontZ = localBox.max.z - size.z * 0.22;
  const backZ = localBox.min.z;
  const d = Math.max(0.05, frontZ - backZ);

  const r = Math.min(w * 0.35, d * 0.35);
  const hw = w / 2;
  const hd = d / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: false,
    curveSegments: 10,
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, h / 2, 0);

  const mat = isDebugMode
    ? new THREE.MeshBasicMaterial({
        color: 0xff9800,
        wireframe: true,
        transparent: true,
        opacity: 0.65,
        colorWrite: true,
        depthWrite: true,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshBasicMaterial({
        colorWrite: false,
        depthWrite: true,
        side: THREE.DoubleSide,
      });

  if (isDebugMode) {
    console.log('[EyewearOccluder] Debug rounded-box occluder enabled:', { w, h, d });
  }

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'EyewearOccluder';
  mesh.renderOrder = -1;
  mesh.position.set(center.x, center.y - size.y * 0.1, (frontZ + backZ) / 2);
  return mesh;
}

function prepareEighthWallModel(model: THREE.Group): THREE.Group {
  // Keep orientation as-is; EighthWallSDK.registerModel applies wrapper.rotation.y = Math.PI,
  // scales width to 1.0, and adds wrapper.position.z += size.z / 2 without centering box X/Y/Z.
  // Center X/Y/Z in local space and add +localSize.z * 0.5 (negated by rotation.y = PI) so the
  // model stays centered directly on the noseBridge anchor instead of shifted forward by +size.z / 2.
  model.position.set(0, 0, 0);
  model.updateMatrixWorld(true);

  const localBox = new THREE.Box3().setFromObject(model);
  if (!localBox.isEmpty()) {
    const localCenter = localBox.getCenter(new THREE.Vector3());
    const localSize = localBox.getSize(new THREE.Vector3());
    model.add(buildRoundedBoxOccluder(localBox));
    model.position.set(
      -localCenter.x,
      -localCenter.y,
      -localBox.max.z + localSize.z * 0.5
    );
  }

  const orientWrapper = new THREE.Group();
  orientWrapper.name = 'EyewearEighthWallOrientWrapper';
  orientWrapper.add(model);
  orientWrapper.updateMatrixWorld(true);
  return orientWrapper;
}

function disposeGroup(group: THREE.Object3D) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => {
          if (!m.userData?.isCached) m.dispose();
        });
      } else if (!obj.material.userData?.isCached) {
        obj.material.dispose();
      }
    }
  });
}


export const TryOnStage: React.FC<TryOnStageProps> = observer(({
  product,
  fit,
  embedded = false,
  trackingBackend = 'mediapipe',
  onSnapshotCaptured,
}) => {
  const isEighthWall = trackingBackend === '8thwall';
  const isDebugMode =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');
  const viewerStore = useViewerStore();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const viewerRef = useRef<ThreeViewer | null>(null);
  const floorPluginRef = useRef<FloorPlugin | null>(null);
  const envPluginRef = useRef<EnvironmentPlugin | null>(null);
  const orbitPluginRef = useRef<OrbitControlsPlugin | null>(null);
  const stagePivotRef = useRef<THREE.Group | null>(null);
  const arRootRef = useRef<THREE.Group | null>(null);
  const eighthWallModelRef = useRef<THREE.Group | null>(null);
  const kioskRef = useRef<THREE.Group | null>(null);
  const eyewearGroupRef = useRef<THREE.Group | null>(null);
  const envTexRef = useRef<THREE.Texture | null>(null);
  const envGradeRef = useRef<VideoColorGrade | null>(null);
  const [videoGrade, setVideoGrade] = useState<VideoColorGrade | null>(null);
  const [isVideoFilterEnabled, setIsVideoFilterEnabled] = useState<boolean>(true);
  const occluderMeshRef = useRef<THREE.Mesh | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const showcaseRadiusRef = useRef<number>(1.4);
  const hasInitialFrameRef = useRef<boolean>(false);
  const onSnapshotCapturedRef = useRef(onSnapshotCaptured);
  onSnapshotCapturedRef.current = onSnapshotCaptured;

  const [isTryOnActive, setIsTryOnActive] = useState<boolean>(false);
  const isTryOnActiveRef = useRef<boolean>(false);
  isTryOnActiveRef.current = isTryOnActive;
  const [isArInitializing, setIsArInitializing] = useState<boolean>(false);
  const [isAutoRotating, setIsAutoRotating] = useState<boolean>(false);
  const [isZoomed, setIsZoomed] = useState<boolean>(false);

  // Track builder observables so MobX triggers rebuilds on every preset/material/fit edit
  const {
    lensWidth,
    lensHeight,
    bridgeWidth,
    rimThickness,
    templeLength,
    cornerRadius,
    frameColor,
    lensTint,
    lensOpacity,
    frameMaterialId,
    templeMaterialId,
    lensMaterialId,
    frameCrop,
    wireframe,
    frameMode,
    activeTempleId,
    showNosePads,
    showEndpieceLugs,
    gradientLens,
    presetRimCenterX,
    templeJoint,
    upperBridgePoints,
    pointsVersion,
  } = eyewearStore;

  const frameShowcaseCamera = useCallback((pivot: THREE.Group, zoomed: boolean) => {
    const viewer = viewerRef.current;
    const orbitPlugin = orbitPluginRef.current;
    const controls = orbitPlugin?.controls;
    if (!viewer || !orbitPlugin || !controls) return;

    placeOnPedestal(pivot, PEDESTAL_TOP_Y + STAGE_ELEVATION_Y);

    if (!zoomed && viewer.runtimeRoot?.children?.[0]?.nativeObject) {
      orbitPlugin.resetView();
      orbitPlugin.enabled = true;
      controls.enabled = true;
      controls.update();
      return;
    }

    const box = new THREE.Box3().setFromObject(pivot);
    const lookTarget = box.isEmpty() ? new THREE.Vector3(0, 0.25, 0) : box.getCenter(new THREE.Vector3());
    if (!box.isEmpty()) {
      const size = box.getSize(new THREE.Vector3());
      showcaseRadiusRef.current = Math.max(size.x, size.y, size.z, 0.5);
    }

    const aspect = Math.max(viewer.camera.aspect || 1, 0.35);
    const aspectFactor = aspect < 1 ? Math.min(1 / aspect, 2.2) : 1;
    const dist = showcaseRadiusRef.current * (zoomed ? 1.15 : 1.65) * aspectFactor;
    viewer.camera.fov = 38;
    viewer.camera.position.set(
      showcaseRadiusRef.current * 0.25,
      lookTarget.y + showcaseRadiusRef.current * 0.18,
      dist
    );
    viewer.camera.lookAt(lookTarget);
    viewer.camera.updateProjectionMatrix();

    controls.target.copy(lookTarget);
    orbitPlugin.enabled = true;
    controls.enabled = true;
    controls.update();
  }, []);

  const alignPivotForAr = useCallback((pivot: THREE.Group) => {
    // Measure in pure local space by detaching from arRoot (and removing any previous
    // child occluder) so neither the live face trackingMatrix nor the occluder skews
    // bounding-box width, center, or Z offset when switching models mid-tracking.
    if (occluderMeshRef.current) {
      if (occluderMeshRef.current.parent) {
        occluderMeshRef.current.parent.remove(occluderMeshRef.current);
      }
      disposeGroup(occluderMeshRef.current);
      occluderMeshRef.current = null;
    }

    const savedParent = pivot.parent;
    if (savedParent) {
      savedParent.remove(pivot);
    }

    pivot.scale.set(1, 1, 1);
    pivot.position.set(0, 0, 0);
    pivot.rotation.set(0, 0, 0);
    pivot.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(pivot);
    if (!box.isEmpty()) {
      const size = box.getSize(new THREE.Vector3());
      const targetWidthCm = 15.2;
      const scale = size.x > 0.001 ? targetWidthCm / size.x : 10;
      pivot.scale.setScalar(scale);
      pivot.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(pivot);
      const center = scaledBox.getCenter(new THREE.Vector3());
      // Match verified EyewearPlugin facial frame bounds (pupil Y = 2.45cm, front Z = 6.4cm)
      pivot.position.set(-center.x, 2.45 - center.y, 6.4 - scaledBox.max.z);

      const occluder = buildRoundedBoxOccluder(box);
      pivot.add(occluder);
      occluderMeshRef.current = occluder;
    }

    if (savedParent) {
      savedParent.add(pivot);
    }
    pivot.updateMatrixWorld(true);
  }, []);

  // Initialize ThreeViewer once in 3D Showcase mode (no FaceMocap / no webcam)
  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;

    const viewer = new ThreeViewer(mountEl, viewerStore);
    viewerRef.current = viewer;

    if (viewer.renderer && 'localClippingEnabled' in viewer.renderer) {
      (viewer.renderer as { localClippingEnabled: boolean }).localClippingEnabled = true;
    }

    const floorPlugin = new FloorPlugin();
    floorPlugin.reflectionOpacity = 0.35;
    floorPlugin.fresnelStrength = 0.22;
    floorPlugin.fadeDistance = 0.85;
    floorPlugin.fadePower = 1.8;
    floorPlugin.maxBlur = 10.0;
    floorPlugin.blurCurve = 1.8;
    const envPlugin = new EnvironmentPlugin(false);
    envPlugin.useEnvAsBackground = true;
    envPlugin.intensity = 0.95;
    floorPluginRef.current = floorPlugin;
    envPluginRef.current = envPlugin;
    viewer.addPlugin(floorPlugin);
    const reflectFloor = viewer.scene.getObjectByName('ReflectFloor');
    if (reflectFloor) {
      const kioskPadScale = 1.88 / 14;
      reflectFloor.scale.set(kioskPadScale, kioskPadScale, 1);
      reflectFloor.position.y = STAGE_ELEVATION_Y;
    }
    viewer.addPlugin(envPlugin);

    viewerStore.viewer = viewer;
    viewerStore.setBackgroundColor('transparent');

    // Studio lighting & reflections
    const texLoader = new THREE.TextureLoader();
    texLoader.load(ENV_MAP_URL, (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      envTexRef.current = tex;
      const grade = analyzeEnvMapGrade(tex);
      if (grade) {
        envGradeRef.current = grade;
        setVideoGrade(grade);
      }
      envPlugin.changeMap(tex, true, true);
    });

    const ambient = new THREE.AmbientLight(0xffffff, 0.75);
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.9);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(2, 3, 2.5);
    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.9);
    fillLight.position.set(-2.5, 1.5, 2);
    const rimLight = new THREE.DirectionalLight(0x8b6cff, 0.9);
    rimLight.position.set(-2, 1, -2);
    viewer.scene.add(ambient, hemi, keyLight, fillLight, rimLight);

    const kiosk = createShowcaseKiosk();
    kiosk.position.y = 0;
    viewer.scene.add(kiosk);
    kioskRef.current = kiosk;

    const pivot = new THREE.Group();
    pivot.name = 'EyewearStagePivot';
    viewer.runtimeRoot.clear();
    viewer.runtimeRoot.add(modelManager.convert(pivot));
    stagePivotRef.current = pivot;

    const orbitPlugin = new OrbitControlsPlugin();
    viewer.addPlugin(orbitPlugin);
    orbitPluginRef.current = orbitPlugin;
    if (orbitPlugin.controls) {
      orbitPlugin.controls.dampingFactor = 0.08;
      orbitPlugin.controls.enablePan = false;
      orbitPlugin.controls.minDistance = 0.5;
      orbitPlugin.controls.maxDistance = 12;
      orbitPlugin.controls.autoRotateSpeed = 2.4;
    }

    const resizeObserver = new ResizeObserver(() => {
      viewer.handleResize?.();
    });
    resizeObserver.observe(mountEl);

    return () => {
      resizeObserver.disconnect();
      orbitPluginRef.current = null;
      if (eyewearGroupRef.current) {
        disposeGroup(eyewearGroupRef.current);
        eyewearGroupRef.current = null;
      }
      if (kioskRef.current) {
        viewer.scene.remove(kioskRef.current);
        disposeShowcaseKiosk(kioskRef.current);
        kioskRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      viewerStore.viewer = null;
      viewer.dispose();
      viewerRef.current = null;
    };
  }, [viewerStore]);

  // Rebuild procedural geometry ONLY when shape, dimensions, or topology params change
  useEffect(() => {
    const viewer = viewerRef.current;
    const pivot = stagePivotRef.current;
    if (!viewer || !pivot) return;

    if (eyewearGroupRef.current) {
      pivot.remove(eyewearGroupRef.current);
      disposeGroup(eyewearGroupRef.current);
      eyewearGroupRef.current = null;
    }

    const nextGroup = eyewearBuilder.build(eyewearStore);
    eyewearGroupRef.current = nextGroup;
    pivot.add(nextGroup);

    if (isTryOnActiveRef.current) {
      if (isEighthWall) {
        const eighthWall = viewer.getPlugin(EighthWallSDK);
        if (eighthWall) {
          if (eighthWallModelRef.current) {
            disposeGroup(eighthWallModelRef.current);
          }
          const arModel = eyewearBuilder.build(eyewearStore);
          eighthWallModelRef.current = arModel;
          eighthWall.registerModel(prepareEighthWallModel(arModel));
        }
      } else {
        alignPivotForAr(pivot);
      }
    } else if (!hasInitialFrameRef.current) {
      hasInitialFrameRef.current = true;
      frameShowcaseCamera(pivot, isZoomed);
    } else {
      placeOnPedestal(pivot, PEDESTAL_TOP_Y + STAGE_ELEVATION_Y);
    }
  }, [
    alignPivotForAr,
    bridgeWidth,
    cornerRadius,
    frameCrop,
    frameMode,
    frameShowcaseCamera,
    lensHeight,
    lensWidth,
    pointsVersion,
    presetRimCenterX,
    rimThickness,
    showEndpieceLugs,
    showNosePads,
    templeJoint,
    templeLength,
    upperBridgePoints,
    activeTempleId,
  ]);

  // Swap materials in-place without rebuilding geometry
  useEffect(() => {
    if (eyewearGroupRef.current) {
      eyewearBuilder.updateMaterials(eyewearGroupRef.current, eyewearStore);
    }
    if (eighthWallModelRef.current) {
      eyewearBuilder.updateMaterials(eighthWallModelRef.current, eyewearStore);
      viewerRef.current?.getPlugin(EighthWallSDK)?.adaptMaterialsForXr(eighthWallModelRef.current);
    }
  }, [
    frameColor,
    frameMaterialId,
    gradientLens,
    lensMaterialId,
    lensOpacity,
    lensTint,
    templeMaterialId,
    wireframe,
  ]);

  // Sync OrbitControlsPlugin autoRotate in 3D Showcase mode without resetting camera
  useEffect(() => {
    const orbitPlugin = orbitPluginRef.current;
    if (!orbitPlugin || isTryOnActive) return;
    orbitPlugin.autoRotate = isAutoRotating;
    if (orbitPlugin.controls) {
      orbitPlugin.controls.autoRotateSpeed = 2.4;
    }
  }, [isAutoRotating, isTryOnActive]);

  // Toggle live camera color grading in 8th Wall AR without restarting the camera
  useEffect(() => {
    if (!isTryOnActive || !isEighthWall) return;
    const sdk = viewerRef.current?.getPlugin(EighthWallSDK);
    if (!sdk) return;
    sdk.setVideoColorGrade(isVideoFilterEnabled ? envGradeRef.current : null);
  }, [isEighthWall, isTryOnActive, isVideoFilterEnabled, videoGrade]);

  // Apply Width / Height fit sliders smoothly to the 3D eyewear without rebuilding geometry
  useEffect(() => {
    const group = eyewearGroupRef.current;
    if (!group || isTryOnActive) return;
    group.scale.set(fit.width / 138, fit.height / 44, 1);
  }, [fit.height, fit.width, isTryOnActive]);

  // Adjust camera distance when Zoom is toggled without rebuilding geometry
  useEffect(() => {
    const pivot = stagePivotRef.current;
    if (!pivot || isTryOnActive) return;
    frameShowcaseCamera(pivot, isZoomed);
  }, [frameShowcaseCamera, isTryOnActive, isZoomed]);

  // Handle on-demand AR Try-On activation & teardown
  useEffect(() => {
    const viewer = viewerRef.current;
    const pivot = stagePivotRef.current;
    if (!viewer || !pivot) return;

    let cancelled = false;
    let pollTimer = 0;
    let cleanupFovListeners: (() => void) | null = null;

    if (!isTryOnActive) {
      document.body.classList.remove('xr-tryon-active');
      setIsArInitializing(false);
      if (isEighthWall) {
        const existingEighthWall = viewer.getPlugin(EighthWallSDK);
        if (existingEighthWall) {
          viewer.removePlugin(EighthWallSDK);
        }
        if (eighthWallModelRef.current) {
          disposeGroup(eighthWallModelRef.current);
          eighthWallModelRef.current = null;
        }
        if (viewer.renderer?.domElement) {
          viewer.renderer.domElement.style.display = 'block';
        }
      } else {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = null;
        }
        const existingMocap = viewer.getPlugin(FaceMocapPlugin);
        if (existingMocap) {
          viewer.removePlugin(FaceMocapPlugin);
        }
        if (occluderMeshRef.current) {
          if (occluderMeshRef.current.parent) {
            occluderMeshRef.current.parent.remove(occluderMeshRef.current);
          }
          disposeGroup(occluderMeshRef.current);
          occluderMeshRef.current = null;
        }
        if (arRootRef.current) {
          viewer.scene.remove(arRootRef.current);
          arRootRef.current = null;
        }
      }
      if (kioskRef.current) {
        kioskRef.current.visible = true;
      }
      viewer.scene.background = null;
      if (envPluginRef.current) {
        envPluginRef.current.useEnvAsBackground = true;
      }
      if (floorPluginRef.current) {
        floorPluginRef.current.enabled = true;
      }
      if (pivot.parent !== viewer.scene) {
        viewer.scene.add(pivot);
      }
      frameShowcaseCamera(pivot, isZoomed);
      return;
    }

    const startTryOn = async () => {
      setIsArInitializing(true);
      if (kioskRef.current) {
        kioskRef.current.visible = false;
      }
      viewer.scene.background = null;
      if (envPluginRef.current) {
        envPluginRef.current.useEnvAsBackground = false;
        envPluginRef.current.backgroundColor = 'transparent';
      }
      if (floorPluginRef.current) {
        floorPluginRef.current.enabled = false;
      }

      if (orbitPluginRef.current) {
        orbitPluginRef.current.autoRotate = false;
        orbitPluginRef.current.enabled = false;
        if (orbitPluginRef.current.controls) {
          orbitPluginRef.current.controls.enabled = false;
        }
      }

      if (isEighthWall) {
        document.body.classList.add('xr-tryon-active');
        try {
          const win = window as WindowWithXR8;
          if (!win.XR8) {
            await new Promise<void>((resolve, reject) => {
              let elapsed = 0;
              const waitTimer = window.setInterval(() => {
                if (cancelled) {
                  window.clearInterval(waitTimer);
                  reject(new Error('Cancelled'));
                  return;
                }
                if (win.XR8) {
                  window.clearInterval(waitTimer);
                  resolve();
                  return;
                }
                elapsed += 150;
                if (elapsed >= 15000) {
                  window.clearInterval(waitTimer);
                  reject(new Error('8th Wall XR8 engine failed to load.'));
                }
              }, 150);
            });
          }
          if (cancelled) return;

          try {
            win.XR8?.removeCameraPipelineModule?.('customface');
          } catch {
            // Ignore if module was not yet registered
          }

          const eighthWallSdk = new EighthWallSDK();
          viewer.addPlugin(eighthWallSdk);
          if (envTexRef.current) {
            eighthWallSdk.setEnvironmentMap(envTexRef.current);
          }
          if (envGradeRef.current) {
            eighthWallSdk.setVideoColorGrade(envGradeRef.current);
          }
          await eighthWallSdk.initialize();
          if (cancelled) {
            viewer.removePlugin(EighthWallSDK);
            return;
          }

          if (viewer.renderer?.domElement) {
            viewer.renderer.domElement.style.display = 'none';
          }

          const arModel = eyewearBuilder.build(eyewearStore);
          eighthWallModelRef.current = arModel;
          eighthWallSdk.registerModel(prepareEighthWallModel(arModel));

          let pollElapsed = 0;
          pollTimer = window.setInterval(() => {
            pollElapsed += 120;
            if (eighthWallSdk.isLoaded || eighthWallSdk.isTracking || pollElapsed >= 4000) {
              setIsArInitializing(false);
              window.clearInterval(pollTimer);
            }
          }, 120);
        } catch (err) {
          if (cancelled) return;
          console.warn('Unable to start 8th Wall AR Try-On:', err);
          document.body.classList.remove('xr-tryon-active');
          setIsArInitializing(false);
          setIsTryOnActive(false);
          onSnapshotCapturedRef.current('8th Wall AR unavailable — staying in 3D Studio view');
        }
        return;
      }

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera access requires HTTPS or localhost.');
        }

        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        const mocapPlugin = new FaceMocapPlugin(WASM_BASE, MODEL_TASK_PATH);
        mocapPlugin.smoothStep = 0.5;
        mocapPlugin.enableNaturalLighting = false;
        mocapPlugin.activeModelId = 'glasses';
        viewer.addPlugin(mocapPlugin);

        if (videoRef.current) {
          mocapPlugin.setVideoSource(videoRef.current);
        }

        viewer.camera.position.set(0, 0, 0);
        viewer.camera.rotation.set(0, 0, 0);
        viewer.camera.lookAt(0, 0, -1);
        if (orbitPluginRef.current?.controls) {
          orbitPluginRef.current.controls.target.set(0, 0, -1);
          orbitPluginRef.current.controls.update();
        }

        const syncArCameraFov = () => {
          const baseFov = 63;
          const video = videoRef.current;
          const mount = mountRef.current;
          if (video && video.videoWidth > 0 && video.videoHeight > 0 && mount && mount.clientHeight > 0) {
            const videoAspect = video.videoWidth / video.videoHeight;
            const viewAspect = mount.clientWidth / mount.clientHeight;
            if (viewAspect > videoAspect) {
              const halfBaseRad = THREE.MathUtils.degToRad(baseFov / 2);
              viewer.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfBaseRad) * (videoAspect / viewAspect)));
            } else {
              viewer.camera.fov = baseFov;
            }
          } else {
            viewer.camera.fov = baseFov;
          }
          viewer.camera.updateProjectionMatrix();
        };

        syncArCameraFov();
        const videoEl = videoRef.current;
        if (videoEl) {
          videoEl.addEventListener('loadedmetadata', syncArCameraFov);
        }
        window.addEventListener('resize', syncArCameraFov);
        cleanupFovListeners = () => {
          if (videoEl) {
            videoEl.removeEventListener('loadedmetadata', syncArCameraFov);
          }
          window.removeEventListener('resize', syncArCameraFov);
        };

        mocapPlugin.occluderVisible = false;

        const arRoot = new THREE.Group();
        arRoot.name = 'BuilderEyewearArRoot';
        alignPivotForAr(pivot);
        arRoot.add(pivot);
        viewer.scene.add(arRoot);
        arRootRef.current = arRoot;

        mocapPlugin.registerModel({
          id: 'glasses',
          model: arRoot,
          scale: 1,
          hasMorphTargets: false,
        });

        pollTimer = window.setInterval(() => {
          if (mocapPlugin.isLoaded) {
            setIsArInitializing(false);
            window.clearInterval(pollTimer);
          }
        }, 120);
      } catch (err) {
        console.warn('Unable to start AR Try-On:', err);
        setIsArInitializing(false);
        setIsTryOnActive(false);
        onSnapshotCapturedRef.current('Camera unavailable — staying in 3D Studio view');
      }
    };

    startTryOn();

    return () => {
      cancelled = true;
      setIsArInitializing(false);
      document.body.classList.remove('xr-tryon-active');
      if (pollTimer) window.clearInterval(pollTimer);
      if (cleanupFovListeners) cleanupFovListeners();
    };
  }, [alignPivotForAr, frameShowcaseCamera, isEighthWall, isTryOnActive, isZoomed]);

  return (
    <main
      className={`trikomi-stage ${embedded ? 'trikomi-stage--embedded' : ''}`}
      aria-label="Eyewear 3D Studio & Try-On Viewport"
    >
      <div
        className={`trikomi-stage__viewport ${!isTryOnActive && isZoomed ? 'trikomi-stage__viewport--zoomed' : ''}`}
      >
        <div
          className={`trikomi-stage__layers ${embedded ? 'trikomi-stage__layers--embedded' : ''} ${isTryOnActive ? 'trikomi-stage__layers--mirrored' : ''}`}
        >
          {isTryOnActive && !isEighthWall && videoGrade && (
            <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute', pointerEvents: 'none' }}>
              <defs>
                <filter id="trikomi-video-grade" colorInterpolationFilters="sRGB">
                  <feComponentTransfer>
                    <feFuncR
                      type="table"
                      tableValues={sampleCurveTableValues(videoGrade.curve, videoGrade.tintR)}
                    />
                    <feFuncG
                      type="table"
                      tableValues={sampleCurveTableValues(videoGrade.curve, videoGrade.tintG)}
                    />
                    <feFuncB
                      type="table"
                      tableValues={sampleCurveTableValues(videoGrade.curve, videoGrade.tintB)}
                    />
                  </feComponentTransfer>
                </filter>
              </defs>
            </svg>
          )}
          {isTryOnActive && !isEighthWall && (
            <video
              ref={videoRef}
              className="trikomi-stage__video"
              style={
                isVideoFilterEnabled && videoGrade
                  ? {
                      filter: `url(#trikomi-video-grade) contrast(${videoGrade.contrast.toFixed(3)}) saturate(${videoGrade.saturation.toFixed(3)})`,
                    }
                  : undefined
              }
              autoPlay
              playsInline
              loop
              muted
            />
          )}
          <div
            ref={mountRef}
            className={`trikomi-stage__canvas-wrap ${isTryOnActive ? 'trikomi-stage__canvas-wrap--ar' : ''}`}
          />
        </div>

        {isArInitializing && (
          <div className="trikomi-stage__loading">Starting AR Camera…</div>
        )}

        {isTryOnActive && isArInitializing && (
          <div className="trikomi-viewfinder" aria-hidden="true">
            <span className="trikomi-viewfinder__corner trikomi-viewfinder__corner--tl" />
            <span className="trikomi-viewfinder__corner trikomi-viewfinder__corner--tr" />
            <span className="trikomi-viewfinder__corner trikomi-viewfinder__corner--bl" />
            <span className="trikomi-viewfinder__corner trikomi-viewfinder__corner--br" />
          </div>
        )}

        {isDebugMode && isTryOnActive && (
          <div
            style={{
              position: 'absolute',
              top: 16,
              left: 16,
              zIndex: 40,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '6px 10px',
              borderRadius: 10,
              background: 'rgba(15, 23, 42, 0.82)',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              color: '#f8fafc',
              fontSize: 12,
              fontFamily: 'Inter, system-ui, sans-serif',
              pointerEvents: 'auto',
            }}
          >
            <button
              type="button"
              onClick={() => setIsVideoFilterEnabled((prev) => !prev)}
              style={{
                padding: '4px 10px',
                borderRadius: 6,
                border: '1px solid rgba(255, 255, 255, 0.25)',
                background: isVideoFilterEnabled ? '#0ea5e9' : 'rgba(255, 255, 255, 0.08)',
                color: '#fff',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Video Grade: {isVideoFilterEnabled ? 'ON' : 'OFF'}
            </button>
            {videoGrade && (
              <span style={{ opacity: 0.85, fontVariantNumeric: 'tabular-nums' }}>
                S {videoGrade.curve[1].toFixed(2)} · M {videoGrade.curve[2].toFixed(2)} · H {videoGrade.curve[3].toFixed(2)} · sat {videoGrade.saturation.toFixed(2)}
              </span>
            )}
          </div>
        )}

      </div>

      {!embedded && (
        <div className="trikomi-dock" role="toolbar" aria-label="Studio Controls">
          {!isTryOnActive && (
            <button
              type="button"
              className={`trikomi-dock__btn ${isAutoRotating ? 'trikomi-dock__btn--active' : ''}`}
              onClick={() => setIsAutoRotating((prev) => !prev)}
            >
              <RotateIcon size={18} />
              <span>Rotate</span>
            </button>
          )}

          <button
            type="button"
            className={`trikomi-tryon-btn ${isTryOnActive ? 'trikomi-tryon-btn--active' : ''}`}
            onClick={() => setIsTryOnActive((prev) => !prev)}
          >
            <CameraIcon size={15} />
            <span>{isTryOnActive ? 'Back to 3D Model' : 'Try On'}</span>
          </button>

          {!isTryOnActive && (
            <button
              type="button"
              className={`trikomi-dock__btn ${isZoomed ? 'trikomi-dock__btn--active' : ''}`}
              onClick={() => setIsZoomed((z) => !z)}
            >
              <ZoomIcon size={18} />
              <span>Zoom</span>
            </button>
          )}
        </div>
      )}
    </main>
  );
});
