import * as THREE from 'three/webgpu';
import { createState, For, Show } from '@trikomi/core/ui';
import { ThreeViewer, TransformGizmoPlugin } from '@trikomi/core';
import { viewerStore } from '../store';

interface SceneGraphNodeProps {
  node: THREE.Object3D;
  depth?: number;
}

export const SceneGraphNode = ({ node, depth = 0 }: SceneGraphNodeProps) => {
  const state = createState({
    expanded: true,
    visible: node.visible,
  });

  if (node.name.includes('TransformControls') || node.name.includes('Helper')) {
    return null;
  }

  const isInstanced = node instanceof THREE.InstancedMesh;
  const instanceCount = isInstanced ? node.count : 0;
  const hasChildren = (node.children && node.children.length > 0) || (isInstanced && instanceCount > 0);

  let icon = '📦';
  if (node instanceof THREE.Mesh) icon = isInstanced ? '💠' : '🧊';
  if (node instanceof THREE.Light) icon = '💡';
  if (node instanceof THREE.Camera) icon = '🎥';
  if (node.type === 'Group') icon = '📁';
  if (node.type === 'Bone') icon = '🦴';

  const isSelected = () => {
    void viewerStore.sceneGraphVersion;
    const viewer = viewerStore.viewer as ThreeViewer | null;
    return viewer?.runtimeRoot?.selectedNode?.nativeObject?.uuid === node.uuid;
  };

  const instanceIndices = isInstanced ? Array.from({ length: instanceCount }, (_, i) => i) : [];

  return (
    <div style={{ paddingLeft: `${depth === 0 ? 0 : 12}px`, fontSize: '13px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: '4px 6px',
          background: () => (isSelected() ? 'rgba(79, 143, 255, 0.2)' : 'transparent'),
          borderLeft: () => (isSelected() ? '2px solid #4f8fff' : '2px solid transparent'),
          cursor: 'pointer',
          borderRadius: '0 4px 4px 0',
          opacity: () => (state.visible ? '1' : '0.4'),
        }}
        onClick={(e) => {
          e.stopPropagation();
          const viewer = viewerStore.viewer as ThreeViewer | null;
          if (node instanceof THREE.Mesh) {
            const gizmoPlugin = viewer?.getPlugin(TransformGizmoPlugin);
            if (gizmoPlugin && !gizmoPlugin.editingMode) {
              gizmoPlugin.editingMode = true;
            }
            const runtimeRoot = viewer?.runtimeRoot;
            if (runtimeRoot) {
              const trikomiNode = runtimeRoot.findNodeByObject(node);
              runtimeRoot.selectNode(trikomiNode);
            }
          }
        }}
      >
        <span
          style={{
            width: '16px',
            display: 'inline-block',
            textAlign: 'center',
            cursor: 'pointer',
            opacity: hasChildren ? '0.8' : '0',
          }}
          onClick={(e) => {
            e.stopPropagation();
            state.expanded = !state.expanded;
          }}
        >
          {() => (hasChildren ? (state.expanded ? '▼' : '▶') : '')}
        </span>
        <span style={{ marginRight: '6px' }}>{icon}</span>
        <span
          style={{
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            flex: '1',
          }}
        >
          {node.name || node.type}
        </span>

        <button
          onClick={(e) => {
            e.stopPropagation();
            node.visible = !node.visible;
            state.visible = node.visible;
          }}
          style={{
            background: 'none',
            border: 'none',
            color: '#888',
            cursor: 'pointer',
            padding: '0 4px',
          }}
        >
          {() => (state.visible ? '👁' : '🙈')}
        </button>
      </div>

      <Show when={() => state.expanded && hasChildren}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <Show
            when={() => isInstanced}
            fallback={() => (
              <For each={() => { void viewerStore.sceneGraphVersion; return node.children; }} key={(child) => child.uuid}>
                {(child) => <SceneGraphNode node={child} depth={depth + 1} />}
              </For>
            )}
          >
            <For each={() => instanceIndices} key={(idx) => `instance-${idx}`}>
              {(idx) => (
                <div style={{ paddingLeft: `${depth === 0 ? 0 : 12}px`, fontSize: '13px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', padding: '4px 6px', opacity: () => (state.visible ? '0.8' : '0.4') }}>
                    <span style={{ width: '16px', display: 'inline-block' }} />
                    <span style={{ marginRight: '6px' }}>🔹</span>
                    <span style={{ flex: '1' }}>{`Instance ${idx}`}</span>
                  </div>
                </div>
              )}
            </For>
          </Show>
        </div>
      </Show>
    </div>
  );
};
