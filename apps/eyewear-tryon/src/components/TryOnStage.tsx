import React, { useCallback, useEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CenterModelPlugin, EnvironmentPlugin, FloorPlugin, ThreeViewer, useViewerStore } from '@trikomi/core';
import { EyewearBuilder, eyewearStore } from '@trikomi/core/eyewear';
import { FaceMocapPlugin } from '@trikomi/core/face-mocap';
import { PEDESTAL_TOP_Y, createShowcaseKiosk, disposeShowcaseKiosk } from '../../../eyewear-builder/src/components/ShowcaseKiosk';
import { EyewearProduct, FitAdjustments } from '../types/eyewear';
import {
  CameraIcon,
  CompareIcon,
  RotateIcon,
  SnapshotIcon,
  ZoomIcon,
} from './Icons';

export interface TryOnStageProps {
  product: EyewearProduct;
  fit: FitAdjustments;
  embedded?: boolean;
  onSnapshotCaptured: (message: string) => void;
}

const eyewearBuilder = new EyewearBuilder();

const ENV_MAP_URL = `${import.meta.env.BASE_URL}environments/eb628d46-c968-42e2-b343-198f28fe4b5d.webp`;
const HEAD_OCCLUDER_URL = `${import.meta.env.BASE_URL}models/head_occluder.obj`;
const WASM_BASE = `${import.meta.env.BASE_URL}assets/wasm`.replace(/\/+/g, '/').replace(':/', '://');
const MODEL_TASK_PATH = `${import.meta.env.BASE_URL}ml/face_landmarker.task`.replace(/\/+/g, '/').replace(':/', '://');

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

function buildCranialOccluderMesh(): THREE.Mesh {
  const headOcclusionMaterial = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: true,
  });

  const headShape = new THREE.Shape();
  const halfWidth = 6.45;
  const zBack = -11.0;
  const zSide = 0.5;
  const zPeak = 4.8;

  headShape.moveTo(-halfWidth, zBack);
  headShape.lineTo(halfWidth, zBack);
  headShape.lineTo(halfWidth, zSide);
  headShape.lineTo(0, zPeak);
  headShape.lineTo(-halfWidth, zSide);
  headShape.closePath();

  const cranialGeo = new THREE.ExtrudeGeometry(headShape, {
    depth: 17.0,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.2,
    bevelThickness: 0.2,
  });
  cranialGeo.rotateX(Math.PI / 2);
  cranialGeo.computeBoundingBox();
  const cbb = cranialGeo.boundingBox;
  if (cbb) {
    cranialGeo.translate(-(cbb.max.x + cbb.min.x) / 2, -0.55 - (cbb.max.y + cbb.min.y) / 2, 0);
  }
  cranialGeo.computeVertexNormals();

  const mesh = new THREE.Mesh(cranialGeo, headOcclusionMaterial);
  mesh.name = 'CranialVolumeOccluder';
  mesh.renderOrder = -1;
  return mesh;
}

export const TryOnStage: React.FC<TryOnStageProps> = observer(({
  product,
  fit,
  embedded = false,
  onSnapshotCaptured,
}) => {
  const viewerStore = useViewerStore();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const viewerRef = useRef<ThreeViewer | null>(null);
  const floorPluginRef = useRef<FloorPlugin | null>(null);
  const centerPluginRef = useRef<CenterModelPlugin | null>(null);
  const envPluginRef = useRef<EnvironmentPlugin | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const stagePivotRef = useRef<THREE.Group | null>(null);
  const kioskRef = useRef<THREE.Group | null>(null);
  const eyewearGroupRef = useRef<THREE.Group | null>(null);
  const envTexRef = useRef<THREE.Texture | null>(null);
  const occluderMeshRef = useRef<THREE.Mesh | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const showcaseRadiusRef = useRef<number>(1.4);
  const hasInitialFrameRef = useRef<boolean>(false);
  const onSnapshotCapturedRef = useRef(onSnapshotCaptured);
  onSnapshotCapturedRef.current = onSnapshotCaptured;

  const [isTryOnActive, setIsTryOnActive] = useState<boolean>(false);
  const [isArInitializing, setIsArInitializing] = useState<boolean>(false);
  const [isAutoRotating, setIsAutoRotating] = useState<boolean>(false);
  const [isZoomed, setIsZoomed] = useState<boolean>(false);
  const [isCompareMode, setIsCompareMode] = useState<boolean>(false);
  const [isFlashing, setIsFlashing] = useState<boolean>(false);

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
    const controls = controlsRef.current;
    if (!viewer || !controls) return;

    pivot.scale.set(1, 1, 1);
    pivot.position.set(0, 0, 0);
    pivot.rotation.set(0, 0, 0);
    centerPluginRef.current?.center(pivot);
    pivot.position.y += PEDESTAL_TOP_Y;

    const box = new THREE.Box3().setFromObject(pivot);
    const lookTarget = box.isEmpty() ? new THREE.Vector3(0, 0.25, 0) : box.getCenter(new THREE.Vector3());
    if (!box.isEmpty()) {
      const size = box.getSize(new THREE.Vector3());
      showcaseRadiusRef.current = Math.max(size.x, size.y, size.z, 0.5);
    }

    const dist = showcaseRadiusRef.current * (zoomed ? 1.15 : 1.65);
    viewer.camera.fov = 38;
    viewer.camera.position.set(
      showcaseRadiusRef.current * 0.25,
      lookTarget.y + showcaseRadiusRef.current * 0.18,
      dist
    );
    viewer.camera.lookAt(lookTarget);
    viewer.camera.updateProjectionMatrix();

    controls.target.copy(lookTarget);
    controls.enabled = true;
    controls.update();
  }, []);

  const alignPivotForAr = useCallback((pivot: THREE.Group) => {
    pivot.scale.set(1, 1, 1);
    pivot.position.set(0, 0, 0);
    pivot.rotation.set(0, 0, 0);
    pivot.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(pivot);
    if (!box.isEmpty()) {
      const size = box.getSize(new THREE.Vector3());
      const targetWidthCm = 14.2;
      const scale = size.x > 0.001 ? targetWidthCm / size.x : 10;
      pivot.scale.setScalar(scale);
      pivot.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(pivot);
      const center = scaledBox.getCenter(new THREE.Vector3());
      // Align eyewear front at Z ~ 5.6cm, eye height Y ~ 2.5cm to match FaceMocapPlugin anchor
      pivot.position.set(-center.x, 2.5 - center.y, 5.2 - scaledBox.max.z);
    }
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
    const centerPlugin = new CenterModelPlugin({ center: true, floor: true, fitCamera: false });
    const envPlugin = new EnvironmentPlugin(false);
    envPlugin.useEnvAsBackground = false;
    envPlugin.intensity = 0.95;
    floorPluginRef.current = floorPlugin;
    centerPluginRef.current = centerPlugin;
    envPluginRef.current = envPlugin;
    viewer.addPlugin(floorPlugin);
    const reflectFloor = viewer.scene.getObjectByName('ReflectFloor');
    if (reflectFloor) {
      const kioskPadScale = 1.88 / 14;
      reflectFloor.scale.set(kioskPadScale, kioskPadScale, 1);
    }
    viewer.addPlugin(centerPlugin);
    viewer.addPlugin(envPlugin);

    viewerStore.viewer = viewer;
    viewerStore.setBackgroundColor('transparent');

    // Studio lighting & reflections
    const texLoader = new THREE.TextureLoader();
    texLoader.load(ENV_MAP_URL, (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      envTexRef.current = tex;
      envPlugin.changeMap(tex, false, true);
      viewer.scene.background = tex;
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
    viewer.scene.add(kiosk);
    kioskRef.current = kiosk;

    const pivot = new THREE.Group();
    pivot.name = 'EyewearStagePivot';
    viewer.scene.add(pivot);
    stagePivotRef.current = pivot;

    const controls = new OrbitControls(viewer.camera, viewer.renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 0.5;
    controls.maxDistance = 12;
    controlsRef.current = controls;

    let rafId = 0;
    const tick = () => {
      rafId = window.requestAnimationFrame(tick);
      if (controlsRef.current?.enabled) {
        controlsRef.current.update();
      }
    };
    rafId = window.requestAnimationFrame(tick);

    const resizeObserver = new ResizeObserver(() => {
      viewer.handleResize?.();
    });
    resizeObserver.observe(mountEl);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      controlsRef.current = null;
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

    if (isTryOnActive) {
      alignPivotForAr(pivot);
    } else if (!hasInitialFrameRef.current) {
      hasInitialFrameRef.current = true;
      frameShowcaseCamera(pivot, isZoomed);
    } else {
      centerPluginRef.current?.center(pivot);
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
    if (!eyewearGroupRef.current) return;
    eyewearBuilder.updateMaterials(eyewearGroupRef.current, eyewearStore);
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

  // Sync OrbitControls autoRotate in 3D Showcase mode without resetting camera
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || isTryOnActive) return;
    controls.autoRotate = isAutoRotating;
    controls.autoRotateSpeed = 2.4;
  }, [isAutoRotating, isTryOnActive]);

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

    if (!isTryOnActive) {
      setIsArInitializing(false);
      if (kioskRef.current) {
        kioskRef.current.visible = true;
      }
      viewer.scene.background = envTexRef.current ?? null;
      if (floorPluginRef.current) {
        floorPluginRef.current.enabled = true;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      if (viewer.getPlugin(FaceMocapPlugin)) {
        viewer.removePlugin(FaceMocapPlugin);
      }
      if (occluderMeshRef.current && occluderMeshRef.current.parent) {
        occluderMeshRef.current.parent.remove(occluderMeshRef.current);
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
        envPluginRef.current.backgroundColor = 'transparent';
      }
      if (floorPluginRef.current) {
        floorPluginRef.current.enabled = false;
      }

      if (controlsRef.current) {
        controlsRef.current.autoRotate = false;
        controlsRef.current.enabled = false;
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
        mocapPlugin.enableNaturalLighting = true;
        mocapPlugin.activeModelId = 'glasses';
        viewer.addPlugin(mocapPlugin);

        if (envTexRef.current) {
          mocapPlugin.setSyntheticEnvMap(envTexRef.current);
        }
        if (videoRef.current) {
          mocapPlugin.setVideoSource(videoRef.current);
        }

        viewer.camera.position.set(0, 0, 0);
        viewer.camera.rotation.set(0, 0, 0);
        viewer.camera.lookAt(0, 0, -1);
        viewer.camera.fov = 63;
        viewer.camera.updateProjectionMatrix();

        mocapPlugin.loadOccluder(HEAD_OCCLUDER_URL).catch(() => {});

        const arRoot = new THREE.Group();
        arRoot.name = 'BuilderEyewearArRoot';
        alignPivotForAr(pivot);
        arRoot.add(pivot);

        if (!occluderMeshRef.current) {
          occluderMeshRef.current = buildCranialOccluderMesh();
        }
        arRoot.add(occluderMeshRef.current);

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
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [alignPivotForAr, frameShowcaseCamera, isTryOnActive]);

  const handleCapture = (label: string) => {
    setIsFlashing(true);
    window.setTimeout(() => setIsFlashing(false), 260);

    const viewer = viewerRef.current;
    if (viewer?.renderer?.domElement) {
      try {
        const glCanvas = viewer.renderer.domElement;
        const outCanvas = document.createElement('canvas');
        outCanvas.width = glCanvas.width;
        outCanvas.height = glCanvas.height;
        const ctx = outCanvas.getContext('2d');
        if (ctx) {
          if (isTryOnActive && videoRef.current && videoRef.current.readyState >= 2) {
            ctx.save();
            ctx.translate(outCanvas.width, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(videoRef.current, 0, 0, outCanvas.width, outCanvas.height);
            ctx.drawImage(glCanvas, 0, 0, outCanvas.width, outCanvas.height);
            ctx.restore();
          } else {
            ctx.fillStyle = '#0c0d18';
            ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
            ctx.drawImage(glCanvas, 0, 0, outCanvas.width, outCanvas.height);
          }
          const link = document.createElement('a');
          link.download = `trikomi-${product.id}.png`;
          link.href = outCanvas.toDataURL('image/png');
          link.click();
        }
      } catch {
        // Fallback to toast notification if canvas export is blocked
      }
    }

    onSnapshotCaptured(`${label} saved — ${product.name} (${fit.width}mm)`);
  };

  return (
    <main
      className={`trikomi-stage ${embedded ? 'trikomi-stage--embedded' : ''}`}
      aria-label="Eyewear 3D Studio & Try-On Viewport"
    >
      <div
        className={`trikomi-stage__viewport ${isZoomed ? 'trikomi-stage__viewport--zoomed' : ''}`}
      >
        <div
          className={`trikomi-stage__layers ${embedded ? 'trikomi-stage__layers--embedded' : ''} ${isTryOnActive ? 'trikomi-stage__layers--mirrored' : ''}`}
        >
          {isTryOnActive && (
            <video
              ref={videoRef}
              className="trikomi-stage__video"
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

        {!embedded && (
          <div className="trikomi-tryon-bar">
            <button
              type="button"
              className={`trikomi-tryon-btn ${isTryOnActive ? 'trikomi-tryon-btn--active' : ''}`}
              onClick={() => setIsTryOnActive((prev) => !prev)}
            >
              <CameraIcon size={15} />
              <span>{isTryOnActive ? 'Back to 3D Model' : 'Try On'}</span>
            </button>
          </div>
        )}

        {isArInitializing && (
          <div className="trikomi-stage__loading">Starting AR Camera…</div>
        )}

        {isTryOnActive && (
          <div className="trikomi-viewfinder" aria-hidden="true">
            <span className="trikomi-viewfinder__corner trikomi-viewfinder__corner--tl" />
            <span className="trikomi-viewfinder__corner trikomi-viewfinder__corner--tr" />
            <span className="trikomi-viewfinder__corner trikomi-viewfinder__corner--bl" />
            <span className="trikomi-viewfinder__corner trikomi-viewfinder__corner--br" />
          </div>
        )}

        {isCompareMode && (
          <div className="trikomi-compare-divider" aria-hidden="true">
            <span className="trikomi-compare-divider__tag">BEFORE / AFTER</span>
          </div>
        )}

        {isFlashing && <div className="trikomi-stage__flash" aria-hidden="true" />}
      </div>

      {!embedded && (
        <div className="trikomi-dock" role="toolbar" aria-label="Studio Controls">
        <button
          type="button"
          className={`trikomi-dock__btn ${isAutoRotating ? 'trikomi-dock__btn--active' : ''}`}
          onClick={() => {
            if (isTryOnActive) {
              setIsTryOnActive(false);
              setIsAutoRotating(true);
            } else {
              setIsAutoRotating((prev) => !prev);
            }
          }}
        >
          <RotateIcon size={18} />
          <span>Rotate</span>
        </button>

        <button
          type="button"
          className={`trikomi-dock__btn ${isZoomed ? 'trikomi-dock__btn--active' : ''}`}
          onClick={() => setIsZoomed((z) => !z)}
        >
          <ZoomIcon size={18} />
          <span>Zoom</span>
        </button>

        <button
          type="button"
          className="trikomi-dock__shutter"
          aria-label="Capture studio photo"
          onClick={() => handleCapture('Studio capture')}
        >
          <CameraIcon size={20} />
        </button>

        <button
          type="button"
          className={`trikomi-dock__btn ${isCompareMode ? 'trikomi-dock__btn--active' : ''}`}
          onClick={() => setIsCompareMode((c) => !c)}
        >
          <CompareIcon size={18} />
          <span>Compare</span>
        </button>

        <button
          type="button"
          className="trikomi-dock__btn"
          onClick={() => handleCapture('Snapshot')}
        >
          <SnapshotIcon size={18} />
          <span>Snapshot</span>
        </button>
      </div>
      )}
    </main>
  );
});
