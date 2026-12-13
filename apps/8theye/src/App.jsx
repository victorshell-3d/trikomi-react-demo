import React, { useEffect, useRef } from 'react';
import { autorun } from 'mobx';
import store from './Store';
import MediaSelector, { AVAILABLE_MODELS } from './MediaSelector';
import { EyewearPlugin } from '@trikomi/core/eyewear';
import { EighthWallSDK } from '@trikomi/core/8thwall';
import { ThreeViewer, GLTFPlugin, useViewerStore } from '@trikomi/core';
import './index.css';

const App = () => {
    const viewerStore = useViewerStore();
    const viewerMountRef = useRef(null);

    useEffect(() => {
        if (!viewerMountRef.current) return;

        viewerStore.setIsArActive(true);
        viewerStore.setBackgroundColor('transparent');

        const viewer = new ThreeViewer(viewerMountRef.current, viewerStore);
        if (typeof viewer.pause === 'function') {
            viewer.pause();
        }

        if (!viewer.getPlugin(GLTFPlugin)) {
            viewer.addPlugin(new GLTFPlugin());
        }
        const eyewearPlugin = new EyewearPlugin();
        viewer.addPlugin(eyewearPlugin);

        const occluderUrl = (import.meta.env.BASE_URL + 'models/head-occluder.glb').replace('//', '/');
        const eighthWallSdk = new EighthWallSDK(occluderUrl);
        viewer.addPlugin(eighthWallSdk);

        viewerStore.viewer = viewer;

        let activeLoadId = 0;
        const loadEyewear = async (index) => {
            const loadId = ++activeLoadId;
            const modelDef = AVAILABLE_MODELS[index];
            if (!modelDef) return;
            try {
                const glassesNode = await eyewearPlugin.loadModel(modelDef.url, { alignToFace: false });
                if (loadId !== activeLoadId) return;
                eighthWallSdk.registerModel(glassesNode.nativeObject);
            } catch (err) {
                console.error('Failed to load eyewear model:', err);
            }
        };

        const waitForXR8 = setInterval(() => {
            if (window.XR8) {
                clearInterval(waitForXR8);
                eighthWallSdk.initialize().then(() => {
                    loadEyewear(store.modelIndex);
                });
            }
        }, 200);

        let isFirstRun = true;
        const modelAutorun = autorun(() => {
            const index = store.modelIndex;
            if (isFirstRun) {
                isFirstRun = false;
                return;
            }
            loadEyewear(index);
        });

        return () => {
            clearInterval(waitForXR8);
            modelAutorun();
            viewerStore.viewer = null;
            viewer.dispose();
        };
    }, []);

    return (
        <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', zIndex: 10, pointerEvents: 'none' }}>
            <div ref={viewerMountRef} style={{ display: 'none' }} />
            <div style={{ position: 'absolute', inset: 0, zIndex: 10, pointerEvents: 'none' }}>
                <MediaSelector />
            </div>
        </div>
    );
};

export default App;
