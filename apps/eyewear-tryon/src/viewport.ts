import { reaction } from 'mobx';
import * as THREE from 'three/webgpu';
import {
  EnvironmentPlugin,
  FloorPlugin,
  OrbitControlsPlugin,
  ThreeViewer,
  viewerStore,
} from '@trikomi/core';
import { EyewearBuilder, eyewearStore } from '@trikomi/core/eyewear';

export interface EyewearTryOnViewportHandle {
  viewer: ThreeViewer;
  resetView: () => void;
  dispose: () => void;
}

export interface EyewearTryOnViewportOptions {
  envMapUrl: string;
  onAutoRotate?: (active: boolean) => void;
  getState?: () => { isAutoRotating: boolean; isZoomed: boolean; isTryOnActive: boolean; fitWidth: number; fitHeight: number };
}

function disposeGroup(group: THREE.Object3D): void {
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

/**
 * Pure 3D showcase controller for `eyewear-tryon` (zero React imports).
 * Tracks MobX reactions for geometry and material updates and disposes cleanly.
 */
export function mountEyewearTryOnViewport(
  mountEl: HTMLElement,
  options: EyewearTryOnViewportOptions
): EyewearTryOnViewportHandle {
  const viewer = new ThreeViewer(mountEl, viewerStore);
  const builder = new EyewearBuilder();

  const floorPlugin = new FloorPlugin();
  floorPlugin.reflectionOpacity = 0.35;
  floorPlugin.fresnelStrength = 0.22;
  floorPlugin.fadeDistance = 0.85;
  floorPlugin.fadePower = 1.8;
  viewer.addPlugin(floorPlugin);

  const envPlugin = new EnvironmentPlugin(false);
  envPlugin.useEnvAsBackground = true;
  envPlugin.intensity = 0.95;
  viewer.addPlugin(envPlugin);

  viewerStore.viewer = viewer;
  viewerStore.setBackgroundColor('transparent');

  new THREE.TextureLoader().load(options.envMapUrl, (tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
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

  const pivot = new THREE.Group();
  pivot.name = 'EyewearTryOnViewportPivot';
  viewer.scene.add(pivot);

  const orbitPlugin = new OrbitControlsPlugin();
  viewer.addPlugin(orbitPlugin);
  if (orbitPlugin.controls) {
    orbitPlugin.controls.dampingFactor = 0.08;
    orbitPlugin.controls.enablePan = false;
    orbitPlugin.controls.minDistance = 0.5;
    orbitPlugin.controls.maxDistance = 12;
  }

  let currentGroup: THREE.Group | null = null;
  let currentZoomed = false;

  const frameCamera = (zoomed = currentZoomed) => {
    currentZoomed = zoomed;
    const box = new THREE.Box3().setFromObject(pivot);
    const center = box.isEmpty() ? new THREE.Vector3(0, 0, 0) : box.getCenter(new THREE.Vector3());
    const size = box.isEmpty() ? new THREE.Vector3(1, 1, 1) : box.getSize(new THREE.Vector3());
    const radius = Math.max(size.x, size.y, size.z, 0.5);
    const dist = radius * (zoomed ? 1.15 : 1.65);
    viewer.camera.position.set(radius * 0.25, center.y + radius * 0.18, dist);
    viewer.camera.lookAt(center);
    viewer.camera.updateProjectionMatrix();
    if (orbitPlugin.controls) {
      orbitPlugin.controls.target.copy(center);
      orbitPlugin.controls.update();
    }
  };

  const rebuildGeometry = () => {
    if (currentGroup) {
      pivot.remove(currentGroup);
      disposeGroup(currentGroup);
      currentGroup = null;
    }
    const nextGroup = builder.build(eyewearStore);
    currentGroup = nextGroup;
    pivot.add(nextGroup);
    frameCamera();
  };

  rebuildGeometry();

  const disposers: Array<() => void> = [];
  disposers.push(
    reaction(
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
        eyewearStore.pointsVersion,
      ],
      () => rebuildGeometry()
    )
  );
  disposers.push(
    reaction(
      () => [
        eyewearStore.frameColor,
        eyewearStore.frameMaterialId,
        eyewearStore.templeMaterialId,
        eyewearStore.lensMaterialId,
        eyewearStore.lensTint,
        eyewearStore.lensOpacity,
        eyewearStore.wireframe,
      ],
      () => {
        if (currentGroup) {
          builder.updateMaterials(currentGroup, eyewearStore);
        }
      }
    )
  );

  if (options.getState) {
    const getState = options.getState;
    disposers.push(
      reaction(
        () => getState().isAutoRotating,
        (rotating) => {
          orbitPlugin.autoRotate = rotating;
          if (orbitPlugin.controls) {
            orbitPlugin.controls.autoRotate = rotating;
            orbitPlugin.controls.autoRotateSpeed = 2.4;
          }
        }
      )
    );
    disposers.push(
      reaction(
        () => getState().isZoomed,
        (zoomed) => frameCamera(zoomed)
      )
    );
    disposers.push(
      reaction(
        () => [getState().fitWidth, getState().fitHeight],
        ([w, h]) => {
          if (currentGroup) {
            currentGroup.scale.set(w / 138, h / 44, 1);
          }
        }
      )
    );
  }

  const resizeObserver = new ResizeObserver(() => {
    viewer.handleResize?.();
  });
  resizeObserver.observe(mountEl);

  return {
    viewer,
    resetView: frameCamera,
    dispose: () => {
      disposers.forEach((d) => d());
      resizeObserver.disconnect();
      if (currentGroup) {
        disposeGroup(currentGroup);
        currentGroup = null;
      }
      viewerStore.viewer = null;
      viewer.dispose();
    },
  };
}
