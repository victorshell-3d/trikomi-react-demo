import React, { useCallback, useEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import * as THREE from 'three/webgpu';
import { ThreeViewer, OrbitControlsPlugin, GridHelperPlugin, FloorPlugin, EnvironmentPlugin, viewerStore } from '@trikomi/core';
import { eyewearStore, EyewearBuilder } from '@trikomi/core/eyewear';
import { FaceMocapPlugin } from '@trikomi/core/face-mocap';
import { createShowcaseKiosk, disposeShowcaseKiosk, placeOnPedestal } from './ShowcaseKiosk';

const eyewearBuilder = new EyewearBuilder();

const ENV_MAP_URL = `${import.meta.env.BASE_URL}environments/eb628d46-c968-42e2-b343-198f28fe4b5d.webp`;
const HEAD_OCCLUDER_URL = `${import.meta.env.BASE_URL}models/head_occluder.obj`;
const WASM_BASE = `${import.meta.env.BASE_URL}assets/wasm`.replace(/\/+/g, '/').replace(':/', '://');
const MODEL_TASK_PATH = `${import.meta.env.BASE_URL}ml/face_landmarker.task`.replace(/\/+/g, '/').replace(':/', '://');

const MAX_CACHED_GROUPS = 24;

const nextTwoFrames = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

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

export interface Eyewear3DViewProps {
  studioMode?: boolean;
  onToast?: (msg: string) => void;
}

export const Eyewear3DView: React.FC<Eyewear3DViewProps> = observer(({ studioMode = false, onToast }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const viewerRef = useRef<ThreeViewer | null>(null);
  const gridPluginRef = useRef<GridHelperPlugin | null>(null);
  const floorPluginRef = useRef<FloorPlugin | null>(null);
  const envPluginRef = useRef<EnvironmentPlugin | null>(null);
  const orbitPluginRef = useRef<OrbitControlsPlugin | null>(null);
  const pivotRef = useRef<THREE.Group | null>(null);
  const arRootRef = useRef<THREE.Group | null>(null);
  const kioskRef = useRef<THREE.Group | null>(null);
  const eyewearGroupRef = useRef<THREE.Group | null>(null);
  const groupCacheRef = useRef<Map<string, THREE.Group>>(new Map());
  const buildTokenRef = useRef<number>(0);
  const hasBuiltOnceRef = useRef<boolean>(false);
  const [isBuilding, setIsBuilding] = useState(false);
  const envTexRef = useRef<THREE.Texture | null>(null);
  const occluderMeshRef = useRef<THREE.Mesh | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const hasInitialFrameRef = useRef<boolean>(false);
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;

  const [isTryOnActive, setIsTryOnActive] = useState(false);
  const isTryOnActiveRef = useRef(false);
  isTryOnActiveRef.current = isTryOnActive;
  const [isArInitializing, setIsArInitializing] = useState(false);
  const [isAutoRotating, setIsAutoRotating] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isCompareMode, setIsCompareMode] = useState(false);
  const [isFlashing, setIsFlashing] = useState(false);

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

  const frameCamera = useCallback((zoomed: boolean) => {
    const viewer = viewerRef.current;
    const pivot = pivotRef.current;
    if (!viewer || !pivot) return;

    placeOnPedestal(pivot);

    const box = new THREE.Box3().setFromObject(pivot);
    const lookTarget = box.isEmpty() ? new THREE.Vector3(0, 0.25, 0) : box.getCenter(new THREE.Vector3());
    const size = box.isEmpty() ? new THREE.Vector3(1.5, 0.5, 1.5) : box.getSize(new THREE.Vector3());

    const fovDeg = 40;
    const vFov = THREE.MathUtils.degToRad(fovDeg);
    const aspect = Math.max(0.5, viewer.camera.aspect || 1.33);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const fitW = size.x / (2 * Math.tan(hFov / 2));
    const fitH = size.y / (2 * Math.tan(vFov / 2));
    const baseDist = Math.max(fitW, fitH, size.z * 0.5) * 1.45 + size.z * 0.35;
    const dist = zoomed ? baseDist * 0.68 : Math.max(2.35, baseDist);
    const dir = new THREE.Vector3(0.42, 0.22, 1.0).normalize();

    viewer.camera.fov = fovDeg;
    viewer.camera.position.copy(lookTarget).addScaledVector(dir, dist);
    viewer.camera.lookAt(lookTarget);
    viewer.camera.updateProjectionMatrix();

    if (orbitPluginRef.current?.controls) {
      orbitPluginRef.current.controls.target.copy(lookTarget);
      orbitPluginRef.current.controls.enabled = true;
      orbitPluginRef.current.controls.update();
    }
  }, []);

  const alignPivotForAr = useCallback((pivot: THREE.Group) => {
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
      pivot.position.set(-center.x, 2.45 - center.y, 6.4 - scaledBox.max.z);
    }

    if (savedParent) {
      savedParent.add(pivot);
    }
    pivot.updateMatrixWorld(true);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const viewer = new ThreeViewer(container, viewerStore);
    viewerRef.current = viewer;
    if (viewer.renderer && 'localClippingEnabled' in viewer.renderer) {
      (viewer.renderer as { localClippingEnabled: boolean }).localClippingEnabled = true;
    }

    const orbitPlugin = new OrbitControlsPlugin();
    const gridPlugin = new GridHelperPlugin();
    const floorPlugin = new FloorPlugin();
    floorPlugin.reflectionOpacity = 0.35;
    floorPlugin.fresnelStrength = 0.22;
    floorPlugin.fadeDistance = 0.85;
    floorPlugin.fadePower = 1.8;
    floorPlugin.maxBlur = 10.0;
    floorPlugin.blurCurve = 1.8;
    
    const envPlugin = new EnvironmentPlugin(false);
    envPlugin.useEnvAsBackground = false;
    envPlugin.intensity = 0.95;
    orbitPluginRef.current = orbitPlugin;
    gridPluginRef.current = gridPlugin;
    floorPluginRef.current = floorPlugin;
    envPluginRef.current = envPlugin;
    viewer.addPlugin(orbitPlugin);
    viewer.addPlugin(gridPlugin);
    viewer.addPlugin(floorPlugin);
    const reflectFloor = viewer.scene.getObjectByName('ReflectFloor');
    if (reflectFloor) {
      const kioskPadScale = 1.88 / 14;
      reflectFloor.scale.set(kioskPadScale, kioskPadScale, 1);
    }
    viewer.addPlugin(envPlugin);

    viewerStore.setBackgroundColor('transparent');
    viewer.camera.position.set(0.65, 0.35, 1.55);

    const ambient = new THREE.AmbientLight(0xffffff, 0.75);
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.9);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(2, 3, 2.5);
    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.9);
    fillLight.position.set(-2.5, 1.5, 2);
    const rimLight = new THREE.DirectionalLight(0x8b6cff, 0.95);
    rimLight.position.set(-2, 1, -2);
    viewer.scene.add(ambient, hemi, keyLight, fillLight, rimLight);

    const kiosk = createShowcaseKiosk();
    viewer.scene.add(kiosk);
    kioskRef.current = kiosk;

    const pivot = new THREE.Group();
    pivot.name = 'BuilderEyewearPivot';
    viewer.scene.add(pivot);
    pivotRef.current = pivot;

    let disposed = false;
    const texLoader = new THREE.TextureLoader();
    texLoader.load(
      ENV_MAP_URL,
      (texture) => {
        if (disposed) {
          texture.dispose();
          return;
        }
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        envTexRef.current = texture;
        envPlugin.changeMap(texture, false, true);
        viewer.scene.background = texture;
      },
      undefined,
      (err) => {
        console.warn('Could not load environment map:', err);
      }
    );

    return () => {
      disposed = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (envTexRef.current) {
        viewer.scene.environment = null;
        envTexRef.current.dispose();
        envTexRef.current = null;
      }
      if (kioskRef.current) {
        viewer.scene.remove(kioskRef.current);
        disposeShowcaseKiosk(kioskRef.current);
        kioskRef.current = null;
      }
      buildTokenRef.current += 1;
      groupCacheRef.current.forEach((cachedGroup) => {
        if (cachedGroup.parent) cachedGroup.parent.remove(cachedGroup);
        disposeGroup(cachedGroup);
      });
      groupCacheRef.current.clear();
      eyewearGroupRef.current = null;
      viewer.dispose();
      viewerRef.current = null;
    };
  }, []);

  // Toggle grid & floor visibility & exit AR if leaving Studio mode
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    if (gridPluginRef.current) {
      gridPluginRef.current.enabled = !studioMode;
    }
    if (floorPluginRef.current) {
      floorPluginRef.current.enabled = !isTryOnActive;
    }
    if (!studioMode && isTryOnActive) {
      setIsTryOnActive(false);
    }
    if (!studioMode && isAutoRotating) {
      setIsAutoRotating(false);
    }
  }, [isAutoRotating, isTryOnActive, studioMode]);

  // Rebuild geometry only on shape/dimension/topology changes (paint-first loader + LRU cache)
  useEffect(() => {
    const viewer = viewerRef.current;
    const pivot = pivotRef.current;
    if (!viewer || !pivot) return;

    const cacheKey = JSON.stringify([
      lensWidth,
      lensHeight,
      bridgeWidth,
      rimThickness,
      templeLength,
      cornerRadius,
      frameCrop,
      frameMode,
      activeTempleId,
      showNosePads,
      showEndpieceLugs,
      presetRimCenterX,
      templeJoint,
      upperBridgePoints,
      pointsVersion,
    ]);

    const token = ++buildTokenRef.current;

    const applyGroup = (nextGroup: THREE.Group): void => {
      if (eyewearGroupRef.current && eyewearGroupRef.current !== nextGroup) {
        pivot.remove(eyewearGroupRef.current);
      }
      eyewearGroupRef.current = nextGroup;
      if (nextGroup.parent !== pivot) {
        pivot.add(nextGroup);
      }
      eyewearBuilder.updateMaterials(nextGroup, eyewearStore);

      if (isTryOnActiveRef.current) {
        alignPivotForAr(pivot);
      } else if (!hasInitialFrameRef.current) {
        hasInitialFrameRef.current = true;
        frameCamera(isZoomed);
      } else {
        placeOnPedestal(pivot);
      }
    };

    const cached = groupCacheRef.current.get(cacheKey);
    if (cached) {
      // Refresh LRU order
      groupCacheRef.current.delete(cacheKey);
      groupCacheRef.current.set(cacheKey, cached);
      applyGroup(cached);
      setIsBuilding(false);
      hasBuiltOnceRef.current = true;
      return;
    }

    let cancelled = false;
    const runBuild = async (): Promise<void> => {
      if (hasBuiltOnceRef.current) {
        setIsBuilding(true);
        await nextTwoFrames();
        if (cancelled || buildTokenRef.current !== token || !pivotRef.current) return;
      }

      const nextGroup = eyewearBuilder.build(eyewearStore);
      hasBuiltOnceRef.current = true;

      if (groupCacheRef.current.size >= MAX_CACHED_GROUPS) {
        const oldestKey = groupCacheRef.current.keys().next().value;
        if (oldestKey !== undefined) {
          const oldest = groupCacheRef.current.get(oldestKey);
          groupCacheRef.current.delete(oldestKey);
          if (oldest && oldest !== eyewearGroupRef.current) {
            if (oldest.parent) oldest.parent.remove(oldest);
            disposeGroup(oldest);
          }
        }
      }
      groupCacheRef.current.set(cacheKey, nextGroup);

      if (cancelled || buildTokenRef.current !== token || !pivotRef.current) return;
      applyGroup(nextGroup);
      setIsBuilding(false);
    };

    void runBuild();

    return () => {
      cancelled = true;
    };
  }, [
    alignPivotForAr,
    lensWidth,
    lensHeight,
    bridgeWidth,
    rimThickness,
    templeLength,
    cornerRadius,
    frameCrop,
    frameMode,
    activeTempleId,
    showNosePads,
    showEndpieceLugs,
    presetRimCenterX,
    templeJoint,
    upperBridgePoints,
    pointsVersion,
  ]);

  // Swap materials in-place without rebuilding geometry
  useEffect(() => {
    if (!eyewearGroupRef.current) return;
    eyewearBuilder.updateMaterials(eyewearGroupRef.current, eyewearStore);
  }, [frameColor, lensTint, lensOpacity, frameMaterialId, templeMaterialId, lensMaterialId, gradientLens, wireframe]);

  // Sync OrbitControls autoRotate
  useEffect(() => {
    const controls = orbitPluginRef.current?.controls;
    if (!controls || isTryOnActive) return;
    controls.autoRotate = studioMode && isAutoRotating;
    controls.autoRotateSpeed = 2.4;
  }, [isAutoRotating, isTryOnActive, studioMode]);

  // Adjust camera zoom in Studio mode
  useEffect(() => {
    if (!studioMode || isTryOnActive) return;
    frameCamera(isZoomed);
  }, [frameCamera, isTryOnActive, isZoomed, studioMode]);

  // On-demand AR Try-On in Studio mode
  useEffect(() => {
    const viewer = viewerRef.current;
    const pivot = pivotRef.current;
    if (!viewer || !pivot) return;

    let cancelled = false;
    let pollTimer = 0;

    if (!isTryOnActive) {
      setIsArInitializing(false);
      if (kioskRef.current) {
        kioskRef.current.visible = true;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      const existingMocap = viewer.getPlugin(FaceMocapPlugin);
      if (existingMocap) {
        viewer.removePlugin(existingMocap.id);
      }
      if (occluderMeshRef.current && occluderMeshRef.current.parent) {
        occluderMeshRef.current.parent.remove(occluderMeshRef.current);
      }
      if (pivot.parent !== viewer.scene) {
        viewer.scene.add(pivot);
      }
      if (arRootRef.current) {
        viewer.scene.remove(arRootRef.current);
        arRootRef.current = null;
      }
      viewer.scene.background = envTexRef.current ?? null;
      frameCamera(isZoomed);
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
      if (orbitPluginRef.current?.controls) {
        orbitPluginRef.current.controls.autoRotate = false;
        orbitPluginRef.current.controls.enabled = false;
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
        onToastRef.current?.('Camera unavailable — staying in 3D Studio view');
      }
    };

    startTryOn();

    return () => {
      cancelled = true;
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [alignPivotForAr, frameCamera, isTryOnActive, isZoomed]);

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
            ctx.fillStyle = '#06060b';
            ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
            ctx.drawImage(glCanvas, 0, 0, outCanvas.width, outCanvas.height);
          }
          const link = document.createElement('a');
          link.download = `trikomi-studio-${Date.now()}.png`;
          link.href = outCanvas.toDataURL('image/png');
          link.click();
        }
      } catch {
        // Fallback to toast notification
      }
    }
    onToastRef.current?.(`${label} saved`);
  };

  return (
    <div className={`pane pane-right ${studioMode ? 'pane-studio' : ''}`}>
      {!studioMode && <div className="pane-label">3D Procedural Eyewear View (@trikomi/core)</div>}

      <div className={`studio-canvas-layers ${isTryOnActive ? 'studio-canvas-layers--mirrored' : ''}`}>
        {studioMode && isTryOnActive && (
          <video ref={videoRef} className="studio-ar-video" autoPlay playsInline loop muted />
        )}
        <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      </div>

      {isBuilding && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 25,
          }}
        >
          <div
            style={{
              padding: '8px 14px',
              borderRadius: '999px',
              background: 'rgba(15, 23, 42, 0.72)',
              color: '#f8fafc',
              fontSize: '12px',
              fontWeight: 500,
              letterSpacing: '0.04em',
              backdropFilter: 'blur(8px)',
              boxShadow: '0 8px 24px rgba(0,0,0,0.22)',
            }}
          >
            Building frame…
          </div>
        </div>
      )}

      {studioMode && (
        <>
          <div className="studio-tryon-bar">
            <button
              type="button"
              className={`studio-tryon-btn ${isTryOnActive ? 'studio-tryon-btn--active' : ''}`}
              onClick={() => setIsTryOnActive((v) => !v)}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              <span>{isTryOnActive ? 'Back to 3D Model' : 'Try On'}</span>
            </button>
          </div>

          {isArInitializing && <div className="studio-ar-loading">Starting AR Camera…</div>}

          {isCompareMode && (
            <div className="studio-compare-divider" aria-hidden="true">
              <span className="studio-compare-divider__tag">BEFORE / AFTER</span>
            </div>
          )}

          {isFlashing && <div className="studio-flash" aria-hidden="true" />}

          <div className="studio-dock" role="toolbar" aria-label="Studio Controls">
            <button
              type="button"
              className={`studio-dock__btn ${isAutoRotating ? 'active' : ''}`}
              onClick={() => {
                if (isTryOnActive) {
                  setIsTryOnActive(false);
                  setIsAutoRotating(true);
                } else {
                  setIsAutoRotating((v) => !v);
                }
              }}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <polyline points="21 3 21 9 15 9" />
              </svg>
              <span>Rotate</span>
            </button>

            <button
              type="button"
              className={`studio-dock__btn ${isZoomed ? 'active' : ''}`}
              onClick={() => setIsZoomed((z) => !z)}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                <line x1="11" y1="8" x2="11" y2="14" />
                <line x1="8" y1="11" x2="14" y2="11" />
              </svg>
              <span>Zoom</span>
            </button>

            <button
              type="button"
              className="studio-dock__shutter"
              aria-label="Capture Studio Photo"
              onClick={() => handleCapture('Studio capture')}
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </button>

            <button
              type="button"
              className={`studio-dock__btn ${isCompareMode ? 'active' : ''}`}
              onClick={() => setIsCompareMode((c) => !c)}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <line x1="12" y1="4" x2="12" y2="20" />
              </svg>
              <span>Compare</span>
            </button>

            <button
              type="button"
              className="studio-dock__btn"
              onClick={() => handleCapture('Snapshot')}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                <path d="M4 7V5a2 2 0 0 1 2-2h2M16 3h2a2 2 0 0 1 2 2v2M20 17v2a2 2 0 0 1-2 2h-2M8 21H6a2 2 0 0 1-2-2v-2" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span>Snapshot</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
});
