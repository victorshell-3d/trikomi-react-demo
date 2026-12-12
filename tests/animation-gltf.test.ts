import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { AnimationPlugin } from '../../trikomi/packages/core/src/engine/plugins/AnimationPlugin';
import { GLTFPlugin } from '../../trikomi/packages/core/src/engine/plugins/GLTFPlugin';
import { runInAction } from 'mobx';

describe('GLTFPlugin + AnimationPlugin reactive integration', () => {
  it('loads /home/vijaykc/Desktop/suzanne.glb and populates AnimationPlugin.animations', async () => {
    const buffer = fs.readFileSync('/home/vijaykc/Desktop/suzanne.glb');
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    const loader = new GLTFLoader();
    const gltf = await new Promise<{ scene: import('three').Group; animations: import('three').AnimationClip[] }>(
      (resolve, reject) => {
        loader.parse(arrayBuffer, '', resolve, reject);
      }
    );

    const gltfPlugin = new GLTFPlugin();
    const animPlugin = new AnimationPlugin();

    const mockViewer = {
      store: { activeAnimationIndex: -1, animationTime: 0 },
      requestRender: () => {},
      getPlugin: (PluginClass: unknown) => {
        if (PluginClass === GLTFPlugin) return gltfPlugin;
        if (PluginClass === AnimationPlugin) return animPlugin;
        return undefined;
      },
    };

    // Attach both plugins (cast only in test mock boundary? No, use minimal typed mock)
    gltfPlugin.onAttach(mockViewer as never);
    animPlugin.onAttach(mockViewer as never);

    runInAction(() => {
      gltfPlugin.loadedModel = gltf.scene;
      gltfPlugin.loadedAnimations = gltf.animations;
    });

    console.log('suzanne.glb animations:', animPlugin.animations);
    expect(animPlugin.animations.length).toBe(gltf.animations.length);
  });
});
