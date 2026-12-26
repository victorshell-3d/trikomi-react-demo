import { onMount, Show, watch } from '@trikomi/core/ui';
import * as THREE from 'three/webgpu';
import { EnvironmentPlugin, FloorPlugin, OrbitControlsPlugin, ThreeViewer } from '@trikomi/core';
import { EyewearBuilder, eyewearStore } from '@trikomi/core/eyewear';
import { FaceMocapPlugin } from '@trikomi/core/face-mocap';
import { EighthWallSDK, type VideoColorGrade } from '@trikomi/core/8thwall';
import { PEDESTAL_TOP_Y, createShowcaseKiosk, disposeShowcaseKiosk, placeOnPedestal } from '../../../eyewear-builder/src/components/ShowcaseKiosk';
import { eyewearTryOnStore } from '../store';
import { viewerStore } from '../viewerStore';
import { CameraIcon, RotateIcon, ZoomIcon } from './Icons';
import { createTryOnStageStore } from './TryOnStage.store';

export type TrackingBackend = 'mediapipe' | '8thwall';

export interface TryOnStageProps {
  embedded?: boolean;
  trackingBackend?: TrackingBackend;
  onSnapshotCaptured: (message: string) => void;
}

const eyewearBuilder = new EyewearBuilder();

const ENV_MAP_URL = `${import.meta.env.BASE_URL}environments/eb628d46-c968-42e2-b343-198f28fe4b5d.webp`;
const HEAD_OCCLUDER_GLB_URL = `${import.meta.env.BASE_URL}models/head-occluder.glb`.replace(/\/+/g, '/');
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
    if (Math.abs(dk) < 1e-6) { m[i] = 0; m[i + 1] = 0; continue; }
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
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * (h * m0) + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * (h * m1);
  };
  const out: string[] = [];
  for (let i = 0; i < steps; i++) {
    const x = i / (steps - 1);
    const seg = Math.min(3, Math.floor(x * 4));
    const t = (x - seg * h) / h;
    out.push(clampNumber(hermite(curve[seg], curve[seg + 1], m[seg], m[seg + 1], t) * tint, 0, 1).toFixed(4));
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
    let sumR = 0, sumG = 0, sumB = 0;
    const lumas = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = data[i * 4] / 255;
      const g = data[i * 4 + 1] / 255;
      const b = data[i * 4 + 2] / 255;
      sumR += r; sumG += g; sumB += b;
      lumas[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const meanR = sumR / count, meanG = sumG / count, meanB = sumB / count;
    const meanLum = 0.2126 * meanR + 0.7152 * meanG + 0.0722 * meanB;
    let varSum = 0;
    for (let i = 0; i < count; i++) { const d = lumas[i] - meanLum; varSum += d * d; }
    const stdLum = Math.sqrt(varSum / count);
    const avgRgb = (meanR + meanG + meanB) / 3 || 1;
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
  const isDebugMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');
  const size = localBox.getSize(new THREE.Vector3());
  const center = localBox.getCenter(new THREE.Vector3());
  const w = Math.max(0.05, size.x * 0.88);
  const h = Math.max(0.05, size.y * 2.2);
  const frontZ = localBox.max.z - size.z * 0.22;
  const backZ = localBox.min.z;
  const d = Math.max(0.05, frontZ - backZ);
  const r = Math.min(w * 0.35, d * 0.35);
  const hw = w / 2, hd = d / 2;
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
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 10 });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, h / 2, 0);
  const mat = isDebugMode
    ? new THREE.MeshBasicMaterial({ color: 0xff9800, wireframe: true, transparent: true, opacity: 0.65, colorWrite: true, depthWrite: true, side: THREE.DoubleSide })
    : new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'EyewearOccluder';
  mesh.renderOrder = -1;
  mesh.position.set(center.x, center.y - size.y * 0.1, (frontZ + backZ) / 2);
  return mesh;
}

function prepareEighthWallModel(model: THREE.Group): THREE.Group {
  model.position.set(0, 0, 0);
  model.updateMatrixWorld(true);
  const localBox = new THREE.Box3().setFromObject(model);
  if (!localBox.isEmpty()) {
    const localCenter = localBox.getCenter(new THREE.Vector3());
    const localSize = localBox.getSize(new THREE.Vector3());
    model.add(buildRoundedBoxOccluder(localBox));
    model.position.set(-localCenter.x, -localCenter.y, -localBox.max.z + localSize.z * 0.5);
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
        obj.material.forEach((m) => { if (!m.userData?.isCached) m.dispose(); });
      } else if (!obj.material.userData?.isCached) {
        obj.material.dispose();
      }
    }
  });
}

export const TryOnStage = ({
  embedded = false,
  trackingBackend = 'mediapipe',
  onSnapshotCaptured,
}: TryOnStageProps) => {
  const isEighthWall = trackingBackend === '8thwall';
  const isDebugMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');
  const ui = createTryOnStageStore();

  let mountEl: HTMLDivElement | null = null;
  let videoEl: HTMLVideoElement | null = null;
  let viewer: ThreeViewer | null = null;
  let floorPlugin: FloorPlugin | null = null;
  let envPlugin: EnvironmentPlugin | null = null;
  let orbitPlugin: OrbitControlsPlugin | null = null;
  let stagePivot: THREE.Group | null = null;
  let arRoot: THREE.Group | null = null;
  let eighthWallModel: THREE.Group | null = null;
  let kiosk: THREE.Group | null = null;
  let eyewearGroup: THREE.Group | null = null;
  let envTex: THREE.Texture | null = null;
  let envGrade: VideoColorGrade | null = null;
  let occluderMesh: THREE.Mesh | null = null;
  let stream: MediaStream | null = null;
  let showcaseRadius = 1.4;
  let hasInitialFrame = false;

  const frameShowcaseCamera = (pivot: THREE.Group, zoomed: boolean) => {
    const controls = orbitPlugin?.controls;
    if (!viewer || !orbitPlugin || !controls) return;
    placeOnPedestal(pivot, PEDESTAL_TOP_Y + STAGE_ELEVATION_Y);
    const box = new THREE.Box3().setFromObject(pivot);
    const lookTarget = box.isEmpty() ? new THREE.Vector3(0, 0.25, 0) : box.getCenter(new THREE.Vector3());
    if (!box.isEmpty()) {
      const size = box.getSize(new THREE.Vector3());
      showcaseRadius = Math.max(size.x, size.y, size.z, 0.5);
    }
    const dist = showcaseRadius * (zoomed ? 1.15 : 1.65);
    viewer.camera.fov = 38;
    viewer.camera.position.set(showcaseRadius * 0.25, lookTarget.y + showcaseRadius * 0.18, dist);
    viewer.camera.lookAt(lookTarget);
    viewer.camera.updateProjectionMatrix();
    controls.target.copy(lookTarget);
    orbitPlugin.enabled = true;
    controls.enabled = true;
    controls.update();
  };

  const alignPivotForAr = (pivot: THREE.Group) => {
    if (occluderMesh) {
      occluderMesh.parent?.remove(occluderMesh);
      disposeGroup(occluderMesh);
      occluderMesh = null;
    }
    const savedParent = pivot.parent;
    savedParent?.remove(pivot);
    pivot.scale.set(1, 1, 1);
    pivot.position.set(0, 0, 0);
    pivot.rotation.set(0, 0, 0);
    pivot.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(pivot);
    if (!box.isEmpty()) {
      const size = box.getSize(new THREE.Vector3());
      const scale = size.x > 0.001 ? 15.2 / size.x : 10;
      pivot.scale.setScalar(scale);
      pivot.updateMatrixWorld(true);
      const scaledBox = new THREE.Box3().setFromObject(pivot);
      const center = scaledBox.getCenter(new THREE.Vector3());
      pivot.position.set(-center.x, 2.45 - center.y, 6.4 - scaledBox.max.z);
      occluderMesh = buildRoundedBoxOccluder(box);
      pivot.add(occluderMesh);
    }
    savedParent?.add(pivot);
    pivot.updateMatrixWorld(true);
  };

  const rebuildGeometry = () => {
    if (!viewer || !stagePivot) return;
    if (eyewearGroup) {
      stagePivot.remove(eyewearGroup);
      disposeGroup(eyewearGroup);
      eyewearGroup = null;
    }
    const nextGroup = eyewearBuilder.build(eyewearStore);
    eyewearGroup = nextGroup;
    stagePivot.add(nextGroup);
    if (ui.isTryOnActive) {
      if (isEighthWall) {
        const eighthWall = viewer.getPlugin(EighthWallSDK);
        if (eighthWall) {
          if (eighthWallModel) disposeGroup(eighthWallModel);
          const arModel = eyewearBuilder.build(eyewearStore);
          eighthWallModel = arModel;
          eighthWall.registerModel(prepareEighthWallModel(arModel));
        }
      } else {
        alignPivotForAr(stagePivot);
      }
    } else if (!hasInitialFrame) {
      hasInitialFrame = true;
      frameShowcaseCamera(stagePivot, ui.isZoomed);
    } else {
      placeOnPedestal(stagePivot, PEDESTAL_TOP_Y + STAGE_ELEVATION_Y);
    }
  };

  onMount(() => {
    if (!mountEl) return;
    const v = new ThreeViewer(mountEl, viewerStore);
    viewer = v;
    if (v.renderer && 'localClippingEnabled' in v.renderer) {
      (v.renderer as { localClippingEnabled: boolean }).localClippingEnabled = true;
    }

    floorPlugin = new FloorPlugin();
    floorPlugin.reflectionOpacity = 0.35;
    floorPlugin.fresnelStrength = 0.22;
    floorPlugin.fadeDistance = 0.85;
    floorPlugin.fadePower = 1.8;
    floorPlugin.maxBlur = 10.0;
    floorPlugin.blurCurve = 1.8;

    envPlugin = new EnvironmentPlugin(false);
    envPlugin.useEnvAsBackground = true;
    envPlugin.intensity = 0.95;
    v.addPlugin(floorPlugin);

    const reflectFloor = v.scene.getObjectByName('ReflectFloor');
    if (reflectFloor) {
      const s = 1.88 / 14;
      reflectFloor.scale.set(s, s, 1);
      reflectFloor.position.y = STAGE_ELEVATION_Y;
    }
    v.addPlugin(envPlugin);
    viewerStore.viewer = v;
    viewerStore.setBackgroundColor('transparent');

    new THREE.TextureLoader().load(ENV_MAP_URL, (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      envTex = tex;
      const grade = analyzeEnvMapGrade(tex);
      if (grade) { envGrade = grade; ui.setVideoGrade(grade); }
      envPlugin?.changeMap(tex, true, true);
    });

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(2, 3, 2.5);
    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.9);
    fillLight.position.set(-2.5, 1.5, 2);
    const rimLight = new THREE.DirectionalLight(0x8b6cff, 0.9);
    rimLight.position.set(-2, 1, -2);
    v.scene.add(new THREE.AmbientLight(0xffffff, 0.75), new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.9), keyLight, fillLight, rimLight);

    kiosk = createShowcaseKiosk();
    kiosk.position.y = 0;
    v.scene.add(kiosk);

    stagePivot = new THREE.Group();
    stagePivot.name = 'EyewearStagePivot';
    v.scene.add(stagePivot);

    orbitPlugin = new OrbitControlsPlugin();
    v.addPlugin(orbitPlugin);
    if (orbitPlugin.controls) {
      orbitPlugin.controls.dampingFactor = 0.08;
      orbitPlugin.controls.enablePan = false;
      orbitPlugin.controls.minDistance = 0.5;
      orbitPlugin.controls.maxDistance = 12;
      orbitPlugin.controls.autoRotateSpeed = 2.4;
    }

    const resizeObserver = new ResizeObserver(() => v.handleResize?.());
    resizeObserver.observe(mountEl);
    rebuildGeometry();

    return () => {
      resizeObserver.disconnect();
      orbitPlugin = null;
      if (eyewearGroup) { disposeGroup(eyewearGroup); eyewearGroup = null; }
      if (kiosk) { v.scene.remove(kiosk); disposeShowcaseKiosk(kiosk); kiosk = null; }
      if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
      viewerStore.viewer = null;
      v.dispose();
      viewer = null;
    };
  });

  // Geometry rebuild
  watch(
    () => [
      eyewearStore.lensWidth,
      eyewearStore.lensHeight,
      eyewearStore.bridgeWidth,
      eyewearStore.rimThickness,
      eyewearStore.templeLength,
      eyewearStore.cornerRadius,
      eyewearStore.frameCrop,
      eyewearStore.frameMode,
      eyewearStore.activeTempleId,
      eyewearStore.showNosePads,
      eyewearStore.showEndpieceLugs,
      eyewearStore.presetRimCenterX,
      eyewearStore.templeJoint,
      eyewearStore.upperBridgePoints,
      eyewearStore.pointsVersion,
    ],
    () => rebuildGeometry()
  );

  // In-place material updates
  watch(
    () => [
      eyewearStore.frameColor,
      eyewearStore.frameMaterialId,
      eyewearStore.gradientLens,
      eyewearStore.lensMaterialId,
      eyewearStore.lensOpacity,
      eyewearStore.lensTint,
      eyewearStore.templeMaterialId,
      eyewearStore.wireframe,
    ],
    () => {
      if (eyewearGroup) eyewearBuilder.updateMaterials(eyewearGroup, eyewearStore);
      if (eighthWallModel) {
        eyewearBuilder.updateMaterials(eighthWallModel, eyewearStore);
        viewer?.getPlugin(EighthWallSDK)?.adaptMaterialsForXr(eighthWallModel);
      }
    }
  );

  // Auto-rotate sync
  watch(
    () => [ui.isAutoRotating, ui.isTryOnActive] as const,
    ([rotating, ar]) => {
      if (!orbitPlugin || ar) return;
      orbitPlugin.autoRotate = rotating;
      if (orbitPlugin.controls) orbitPlugin.controls.autoRotateSpeed = 2.4;
    }
  );

  // Fit scale sync
  watch(
    () => [eyewearTryOnStore.fit.width, eyewearTryOnStore.fit.height, ui.isTryOnActive] as const,
    ([w, h, ar]) => {
      if (!eyewearGroup || ar) return;
      eyewearGroup.scale.set(w / 138, h / 44, 1);
    }
  );

  // Zoom sync
  watch(
    () => [ui.isZoomed, ui.isTryOnActive] as const,
    ([zoomed, ar]) => {
      if (!stagePivot || ar) return;
      frameShowcaseCamera(stagePivot, zoomed);
    }
  );

  // AR video grading
  watch(
    () => [ui.isTryOnActive, ui.isVideoFilterEnabled, ui.videoGrade] as const,
    ([ar, enabled]) => {
      if (!ar || !isEighthWall) return;
      viewer?.getPlugin(EighthWallSDK)?.setVideoColorGrade(enabled ? envGrade : null);
    }
  );

  // AR activation & teardown
  watch(
    () => ui.isTryOnActive,
    (active) => {
      const v = viewer;
      const pivot = stagePivot;
      if (!v || !pivot) return;

      let cancelled = false;
      let pollTimer = 0;
      let cleanupFovListeners: (() => void) | null = null;

      if (!active) {
        document.body.classList.remove('xr-tryon-active');
        ui.setArInitializing(false);
        if (isEighthWall) {
          const existing = v.getPlugin(EighthWallSDK);
          if (existing) v.removePlugin(existing.id);
          if (eighthWallModel) { disposeGroup(eighthWallModel); eighthWallModel = null; }
          if (v.renderer?.domElement) v.renderer.domElement.style.display = 'block';
        } else {
          if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
          if (videoEl) videoEl.srcObject = null;
          const existingMocap = v.getPlugin(FaceMocapPlugin);
          if (existingMocap) v.removePlugin(existingMocap.id);
          if (occluderMesh) { occluderMesh.parent?.remove(occluderMesh); disposeGroup(occluderMesh); occluderMesh = null; }
          if (arRoot) { v.scene.remove(arRoot); arRoot = null; }
        }
        if (kiosk) kiosk.visible = true;
        v.scene.background = null;
        if (envPlugin) envPlugin.useEnvAsBackground = true;
        if (floorPlugin) floorPlugin.enabled = true;
        if (pivot.parent !== v.scene) v.scene.add(pivot);
        frameShowcaseCamera(pivot, ui.isZoomed);
        return;
      }

      const startTryOn = async () => {
        ui.setArInitializing(true);
        if (kiosk) kiosk.visible = false;
        v.scene.background = null;
        if (envPlugin) { envPlugin.useEnvAsBackground = false; envPlugin.backgroundColor = 'transparent'; }
        if (floorPlugin) floorPlugin.enabled = false;
        if (orbitPlugin) {
          orbitPlugin.autoRotate = false;
          orbitPlugin.enabled = false;
          if (orbitPlugin.controls) orbitPlugin.controls.enabled = false;
        }

        if (isEighthWall) {
          document.body.classList.add('xr-tryon-active');
          try {
            const win = window as WindowWithXR8;
            if (!win.XR8) {
              await new Promise<void>((resolve, reject) => {
                let elapsed = 0;
                const waitTimer = window.setInterval(() => {
                  if (cancelled) { window.clearInterval(waitTimer); reject(new Error('Cancelled')); return; }
                  if (win.XR8) { window.clearInterval(waitTimer); resolve(); return; }
                  elapsed += 150;
                  if (elapsed >= 15000) { window.clearInterval(waitTimer); reject(new Error('8th Wall XR8 engine failed to load.')); }
                }, 150);
              });
            }
            if (cancelled) return;
            try { win.XR8?.removeCameraPipelineModule?.('customface'); } catch { /* noop */ }
            const sdk = new EighthWallSDK(HEAD_OCCLUDER_GLB_URL);
            v.addPlugin(sdk);
            if (envTex) sdk.setEnvironmentMap(envTex);
            if (envGrade) sdk.setVideoColorGrade(envGrade);
            await sdk.initialize();
            if (cancelled) { v.removePlugin(sdk.id); return; }
            if (v.renderer?.domElement) v.renderer.domElement.style.display = 'none';
            const arModel = eyewearBuilder.build(eyewearStore);
            eighthWallModel = arModel;
            sdk.registerModel(prepareEighthWallModel(arModel));
            let pollElapsed = 0;
            pollTimer = window.setInterval(() => {
              pollElapsed += 120;
              if (sdk.isLoaded || sdk.isTracking || pollElapsed >= 4000) {
                ui.setArInitializing(false);
                window.clearInterval(pollTimer);
              }
            }, 120);
          } catch (err) {
            if (cancelled) return;
            console.warn('Unable to start 8th Wall AR Try-On:', err);
            document.body.classList.remove('xr-tryon-active');
            ui.setArInitializing(false);
            ui.setTryOnActive(false);
            onSnapshotCaptured('8th Wall AR unavailable — staying in 3D Studio view');
          }
          return;
        }

        try {
          if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires HTTPS or localhost.');
          const mediaStream = await navigator.mediaDevices.getUserMedia({ video: true });
          if (cancelled) { mediaStream.getTracks().forEach((t) => t.stop()); return; }
          stream = mediaStream;
          if (videoEl) {
            videoEl.srcObject = mediaStream;
            await videoEl.play().catch(() => {});
          }
          const mocapPlugin = new FaceMocapPlugin(WASM_BASE, MODEL_TASK_PATH);
          mocapPlugin.smoothStep = 0.5;
          mocapPlugin.enableNaturalLighting = false;
          mocapPlugin.activeModelId = 'glasses';
          v.addPlugin(mocapPlugin);
          if (videoEl) mocapPlugin.setVideoSource(videoEl);
          v.camera.position.set(0, 0, 0);
          v.camera.rotation.set(0, 0, 0);
          v.camera.lookAt(0, 0, -1);

          const syncArCameraFov = () => {
            const baseFov = 63;
            if (videoEl && videoEl.videoWidth > 0 && videoEl.videoHeight > 0 && mountEl && mountEl.clientHeight > 0) {
              const videoAspect = videoEl.videoWidth / videoEl.videoHeight;
              const viewAspect = mountEl.clientWidth / mountEl.clientHeight;
              v.camera.fov =
                viewAspect > videoAspect
                  ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(baseFov / 2)) * (videoAspect / viewAspect)))
                  : baseFov;
            } else {
              v.camera.fov = baseFov;
            }
            v.camera.updateProjectionMatrix();
          };
          syncArCameraFov();
          const currentVideo = videoEl;
          currentVideo?.addEventListener('loadedmetadata', syncArCameraFov);
          window.addEventListener('resize', syncArCameraFov);
          cleanupFovListeners = () => {
            currentVideo?.removeEventListener('loadedmetadata', syncArCameraFov);
            window.removeEventListener('resize', syncArCameraFov);
          };

          mocapPlugin.occluderVisible = false;
          arRoot = new THREE.Group();
          arRoot.name = 'BuilderEyewearArRoot';
          alignPivotForAr(pivot);
          arRoot.add(pivot);
          v.scene.add(arRoot);
          mocapPlugin.registerModel({ id: 'glasses', model: arRoot, scale: 1, hasMorphTargets: false });

          pollTimer = window.setInterval(() => {
            if (mocapPlugin.isLoaded) {
              ui.setArInitializing(false);
              window.clearInterval(pollTimer);
            }
          }, 120);
        } catch (err) {
          console.warn('Unable to start AR Try-On:', err);
          ui.setArInitializing(false);
          ui.setTryOnActive(false);
          onSnapshotCaptured('Camera unavailable — staying in 3D Studio view');
        }
      };

      void startTryOn();

      return () => {
        cancelled = true;
        ui.setArInitializing(false);
        document.body.classList.remove('xr-tryon-active');
        if (pollTimer) window.clearInterval(pollTimer);
        cleanupFovListeners?.();
      };
    }
  );

  return (
    <main
      class={`trikomi-stage ${embedded ? 'trikomi-stage--embedded' : ''}`}
      aria-label="Eyewear 3D Studio & Try-On Viewport"
    >
      <div class={() => `trikomi-stage__viewport ${!ui.isTryOnActive && ui.isZoomed ? 'trikomi-stage__viewport--zoomed' : ''}`}>
        <div class={() => `trikomi-stage__layers ${embedded ? 'trikomi-stage__layers--embedded' : ''} ${ui.isTryOnActive ? 'trikomi-stage__layers--mirrored' : ''}`}>
          <Show when={() => ui.isTryOnActive && !isEighthWall && Boolean(ui.videoGrade)}>
            <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute', pointerEvents: 'none' }}>
              <defs>
                <filter id="trikomi-video-grade" color-interpolation-filters="sRGB">
                  <feComponentTransfer>
                    <feFuncR type="table" tableValues={() => (ui.videoGrade ? sampleCurveTableValues(ui.videoGrade.curve, ui.videoGrade.tintR) : '')} />
                    <feFuncG type="table" tableValues={() => (ui.videoGrade ? sampleCurveTableValues(ui.videoGrade.curve, ui.videoGrade.tintG) : '')} />
                    <feFuncB type="table" tableValues={() => (ui.videoGrade ? sampleCurveTableValues(ui.videoGrade.curve, ui.videoGrade.tintB) : '')} />
                  </feComponentTransfer>
                </filter>
              </defs>
            </svg>
          </Show>

          <Show when={() => ui.isTryOnActive && !isEighthWall}>
            <video
              ref={(el) => { videoEl = el; }}
              class="trikomi-stage__video"
              style={{
                filter: () =>
                  ui.isVideoFilterEnabled && ui.videoGrade
                    ? `url(#trikomi-video-grade) contrast(${ui.videoGrade.contrast.toFixed(3)}) saturate(${ui.videoGrade.saturation.toFixed(3)})`
                    : '',
              }}
              autoplay
              playsinline
              loop
              muted
            />
          </Show>

          <div
            ref={(el) => { mountEl = el; }}
            class={() => `trikomi-stage__canvas-wrap ${ui.isTryOnActive ? 'trikomi-stage__canvas-wrap--ar' : ''}`}
          />
        </div>

        <Show when={() => ui.isArInitializing}>
          <div class="trikomi-stage__loading">Starting AR Camera…</div>
        </Show>

        <Show when={() => ui.isTryOnActive && ui.isArInitializing}>
          <div class="trikomi-viewfinder" aria-hidden="true">
            <span class="trikomi-viewfinder__corner trikomi-viewfinder__corner--tl" />
            <span class="trikomi-viewfinder__corner trikomi-viewfinder__corner--tr" />
            <span class="trikomi-viewfinder__corner trikomi-viewfinder__corner--bl" />
            <span class="trikomi-viewfinder__corner trikomi-viewfinder__corner--br" />
          </div>
        </Show>

        <Show when={() => isDebugMode && ui.isTryOnActive}>
          <div
            style={{
              position: 'absolute',
              top: '16px',
              left: '16px',
              zIndex: '40',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '6px 10px',
              borderRadius: '10px',
              background: 'rgba(15, 23, 42, 0.82)',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              color: '#f8fafc',
              fontSize: '12px',
              fontFamily: 'Inter, system-ui, sans-serif',
              pointerEvents: 'auto',
            }}
          >
            <button
              type="button"
              onClick={() => ui.toggleVideoFilter()}
              style={{
                padding: '4px 10px',
                borderRadius: '6px',
                border: '1px solid rgba(255, 255, 255, 0.25)',
                background: () => (ui.isVideoFilterEnabled ? '#0ea5e9' : 'rgba(255, 255, 255, 0.08)'),
                color: '#fff',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              {() => `Video Grade: ${ui.isVideoFilterEnabled ? 'ON' : 'OFF'}`}
            </button>
            <Show when={() => Boolean(ui.videoGrade)}>
              <span style={{ opacity: '0.85', fontVariantNumeric: 'tabular-nums' }}>
                {() =>
                  ui.videoGrade
                    ? `S ${ui.videoGrade.curve[1].toFixed(2)} · M ${ui.videoGrade.curve[2].toFixed(2)} · H ${ui.videoGrade.curve[3].toFixed(2)} · sat ${ui.videoGrade.saturation.toFixed(2)}`
                    : ''
                }
              </span>
            </Show>
          </div>
        </Show>
      </div>

      <Show when={() => !embedded}>
        <div class="trikomi-dock" role="toolbar" aria-label="Studio Controls">
          <Show when={() => !ui.isTryOnActive}>
            <button
              type="button"
              class={() => `trikomi-dock__btn ${ui.isAutoRotating ? 'trikomi-dock__btn--active' : ''}`}
              onClick={() => ui.toggleAutoRotate()}
            >
              <RotateIcon size={18} />
              <span>Rotate</span>
            </button>
          </Show>

          <button
            type="button"
            class={() => `trikomi-tryon-btn ${ui.isTryOnActive ? 'trikomi-tryon-btn--active' : ''}`}
            onClick={() => ui.toggleTryOn()}
          >
            <CameraIcon size={15} />
            <span>{() => (ui.isTryOnActive ? 'Back to 3D Model' : 'Try On')}</span>
          </button>

          <Show when={() => !ui.isTryOnActive}>
            <button
              type="button"
              class={() => `trikomi-dock__btn ${ui.isZoomed ? 'trikomi-dock__btn--active' : ''}`}
              onClick={() => ui.toggleZoom()}
            >
              <ZoomIcon size={18} />
              <span>Zoom</span>
            </button>
          </Show>
        </div>
      </Show>
    </main>
  );
};
