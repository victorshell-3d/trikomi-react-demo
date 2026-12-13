/* eslint-disable */
import _React, { useEffect, useRef } from 'react';
import { autorun } from 'mobx';
import * as THREE from 'three';
import store from "./Store";
import { ThreeViewer, useViewerStore, GLTFPlugin } from '@trikomi/core';
import { FaceMocapPlugin } from '@trikomi/core/face-mocap';
const glassesUrl = import.meta.env.BASE_URL + 'models/glasses.glb';
const raccoonUrl = import.meta.env.BASE_URL + 'models/raccoon_head_small.glb';
const headOccluderUrl = import.meta.env.BASE_URL + 'models/head_occluder.obj';

const wasmBase = `${import.meta.env.BASE_URL}assets/wasm`.replace(/\/+/g, '/').replace(':/', '://');
const modelTaskPath = `${import.meta.env.BASE_URL}ml/face_landmarker.task`.replace(/\/+/g, '/').replace(':/', '://');

const ThreeD = () => {
    const viewerStore = useViewerStore();
    const mountRef = useRef(null);
    const viewerRef = useRef(null);

    useEffect(() => {
        if (!mountRef.current) return;

        // 1. Initialize ThreeViewer from @trikomi/core
        const viewer = new ThreeViewer(mountRef.current, viewerStore);
        viewerRef.current = viewer;

        // 2. Attach GLTFPlugin and FaceMocapPlugin
        if (!viewer.getPlugin(GLTFPlugin)) {
            viewer.addPlugin(new GLTFPlugin());
        }

        const mocapPlugin = new FaceMocapPlugin(wasmBase, modelTaskPath);
        mocapPlugin.activeModelId = 'raccoon';
        mocapPlugin.smoothStep = 0.5;
        mocapPlugin.mirror = true;
        mocapPlugin.liveLinkUrl = 'ws://127.0.0.1:5000';
        viewer.addPlugin(mocapPlugin);

        viewerStore.viewer = viewer;

        viewer.camera.position.set(0, 0, 0);
        viewer.camera.rotation.set(0, 0, 0);
        viewer.camera.lookAt(0, 0, -1);

        // MediaPipe facial transformation assumes an ~63 degree vertical FOV
        viewer.camera.fov = 63;
        viewer.camera.updateProjectionMatrix();

        // Sync DOM video/canvas sources to the core plugin
        const videoAutorun = autorun(() => {
            if (store.camera) {
                mocapPlugin.setVideoSource(store.camera);
            }
            if (store.canvasElement && store.canvasElement !== mocapPlugin.debugCanvas) {
                mocapPlugin.setDebugCanvas(store.canvasElement);
            }
        });

        // Ensure transparent background so video underneath is visible
        viewerStore.setBackgroundColor('transparent');

        // 4. Load Avatars using the Core GLTFPlugin
        const gltfPlugin = viewer.getPlugin(GLTFPlugin);
        if (gltfPlugin) {

            // Load Glasses with Occluder
            gltfPlugin.gltfLoader.load(glassesUrl, (gltf) => {
                const glassesScene = gltf.scene;
                // Scale glasses natively here
                glassesScene.scale.set(100, 100, 100);

                const group = new THREE.Group();
                group.add(glassesScene);

                // Load face occluder via the plugin
                mocapPlugin.loadOccluder(headOccluderUrl);

                viewer.scene.add(group);
                mocapPlugin.registerModel({
                    id: 'glasses',
                    model: group,
                    scale: 1,
                    hasMorphTargets: false
                });
            });

            // Load Raccoon
            gltfPlugin.gltfLoader.load(raccoonUrl, (gltf) => {
                const model = gltf.scene;
                viewer.scene.add(model);

                if (model) {
                    mocapPlugin.registerModel({
                        id: 'raccoon',
                        model: model,
                        scale: 36,
                        hasMorphTargets: true
                    });
                }
            });
        }

        // 5. Sync Viewer with dynamic container resizing
        const resizeObserver = new ResizeObserver(() => {
            if (viewerRef.current && viewerRef.current.handleResize) {
                viewerRef.current.handleResize();
            }
        });
        resizeObserver.observe(mountRef.current);

        // Cleanup
        return () => {
            if (videoAutorun) videoAutorun();
            resizeObserver.disconnect();
            viewerStore.viewer = null;
            if (viewerRef.current) {
                viewerRef.current.dispose();
            }
        };
    }, []);

    // Pointer events none so it doesn't block UI
    return <div ref={mountRef} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 10 }} />;
};

export default ThreeD;