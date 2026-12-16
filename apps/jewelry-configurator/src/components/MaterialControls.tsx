import React, { useEffect, useState } from 'react';
import * as THREE from 'three/webgpu';
import { observer } from 'mobx-react-lite';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { useViewerPlugins } from '../hooks/useViewerPlugins';

const AVAILABLE_RINGS = [
  { name: 'Classic Solitaire', url: `${import.meta.env.BASE_URL}models/ring.glb`, thumb: `${import.meta.env.BASE_URL}thumbs/ring1.png` },
  { name: 'Halo Setting', url: `${import.meta.env.BASE_URL}models/ring2.glb`, thumb: `${import.meta.env.BASE_URL}thumbs/ring2.png` },
];

interface MetalPreset {
  name: string;
  color: string;
  image: string;
  metalness: number;
  roughness: number;
}

interface GemPreset {
  name: string;
  color: string;
  image: string;
}

function isMetalPreset(preset: MetalPreset | GemPreset): preset is MetalPreset {
  return 'metalness' in preset && typeof preset.metalness === 'number';
}

const METAL_PRESETS: MetalPreset[] = [
  {
    name: '18K Yellow Gold',
    color: '#d4a238',
    image: `${import.meta.env.BASE_URL}swatches/yellow-gold.png`,
    metalness: 1.0,
    roughness: 0.05,
  },
  {
    name: '18K Rose Gold',
    color: '#c97864',
    image: `${import.meta.env.BASE_URL}swatches/rose-gold.png`,
    metalness: 1.0,
    roughness: 0.05,
  },
  {
    name: 'Platinum',
    color: '#b8bec8',
    image: `${import.meta.env.BASE_URL}swatches/platinum.png`,
    metalness: 1.0,
    roughness: 0.04,
  },
  {
    name: 'Satin Gold',
    color: '#b88a28',
    image: `${import.meta.env.BASE_URL}swatches/satin-gold.png`,
    metalness: 1.0,
    roughness: 0.22,
  },
  {
    name: 'Black Rhodium',
    color: '#16181d',
    image: `${import.meta.env.BASE_URL}swatches/black-rhodium.png`,
    metalness: 0.96,
    roughness: 0.12,
  },
];

const GEM_PRESETS: GemPreset[] = [
  {
    name: 'D-Color White',
    color: '#ffffff',
    image: `${import.meta.env.BASE_URL}swatches/diamond-white.png`,
  },
  {
    name: 'Champagne',
    color: '#f3dfc1',
    image: `${import.meta.env.BASE_URL}swatches/diamond-champagne.png`,
  },
  {
    name: 'Canary Yellow',
    color: '#fde047',
    image: `${import.meta.env.BASE_URL}swatches/diamond-canary.png`,
  },
  {
    name: 'Rose Pink',
    color: '#f9a8d4',
    image: `${import.meta.env.BASE_URL}swatches/diamond-pink.png`,
  },
  {
    name: 'Sapphire Blue',
    color: '#93c5fd',
    image: `${import.meta.env.BASE_URL}swatches/gem-sapphire.png`,
  },
  {
    name: 'Emerald',
    color: '#34d399',
    image: `${import.meta.env.BASE_URL}swatches/gem-emerald.png`,
  },
  {
    name: 'Ruby',
    color: '#fb7185',
    image: `${import.meta.env.BASE_URL}swatches/gem-ruby.png`,
  },
];

interface MaterialEntry {
  id: string;
  name: string;
  color: string;
  presetName?: string;
  mats: THREE.Material[];
  meshes: THREE.Mesh[];
  isDiamond: boolean;
}

function isUniformColor(val: unknown): val is { value: THREE.Color } {
  return (
    typeof val === 'object' &&
    val !== null &&
    'value' in val &&
    val.value instanceof THREE.Color
  );
}

function hasColorProp(mat: THREE.Material): mat is THREE.Material & { color: THREE.Color | { value: THREE.Color } } {
  return 'color' in mat && mat.color !== null && typeof mat.color === 'object';
}

export const MaterialControls: React.FC = observer(() => {
  const { viewer, gltfPlugin, orbitControlsPlugin, diamondPlugin } = useViewerPlugins();
  const isModelBusy = Boolean(gltfPlugin?.isLoading || diamondPlugin?.isProcessing);
  const loadedModel = gltfPlugin?.loadedModel ?? null;

  const [materials, setMaterials] = useState<MaterialEntry[]>([]);
  const [diamondThumbs, setDiamondThumbs] = useState<Record<string, string>>({});
  const [diamondGeometries, setDiamondGeometries] = useState<Record<string, THREE.BufferGeometry>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [activeShapes, setActiveShapes] = useState<Record<string, string>>({});
  const [activeRingIndex, setActiveRingIndex] = useState(0);

  const handleRingChange = async (index: number) => {
    if (isModelBusy || index === activeRingIndex) return;
    if (!gltfPlugin) return;

    setActiveRingIndex(index);
    setExpandedId(null);
    setActiveShapes({});

    try {
      const ring = AVAILABLE_RINGS[index];
      await gltfPlugin.loadModel(ring.url, `jewelry_model_${index}`);
      orbitControlsPlugin?.resetView();
    } catch (e) {
      console.error('Error switching rings:', e);
    }
  };

  // Fetch diamond cut thumbnails
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}json/diamond_map.json`)
      .then(res => res.json())
      .then(data => setDiamondThumbs(data))
      .catch(err => console.error('Failed to load diamond map', err));
  }, []);

  // Load diamond geometries in background
  useEffect(() => {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(`${import.meta.env.BASE_URL}draco/gltf/`);
    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    loader.load(`${import.meta.env.BASE_URL}models/diamonds.glb`, (gltf) => {
      const geos: Record<string, THREE.BufferGeometry> = {};
      gltf.scene.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          geos[child.name] = child.geometry;
        }
      });
      setDiamondGeometries(geos);
      dracoLoader.dispose();
    }, undefined, (err) => {
      console.error('Failed to load diamond geometries', err);
    });
  }, []);

  // Re-scan for material groups whenever the active model changes or DiamondPlugin finishes processing
  useEffect(() => {
    if (isModelBusy || !viewer || !loadedModel) return;

    const timeoutId = setTimeout(() => {
      const targetModel = loadedModel || viewer.runtimeRoot.children[0]?.nativeObject || viewer.scene;
      if (!targetModel) return;

      const uniqueMats = new Map<string, MaterialEntry>();

      targetModel.traverse((child: THREE.Object3D) => {
        if (child instanceof THREE.Mesh) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];

          if (!child.userData.originalSize && child.geometry) {
            child.geometry.computeBoundingBox();
            const size = new THREE.Vector3();
            if (child.geometry.boundingBox) {
              child.geometry.boundingBox.getSize(size);
              child.userData.originalSize = size;
            }
          }

          mats.forEach((mat: THREE.Material) => {
            if (!mat) return;
            let displayName = child.name;
            if (child.parent && child.parent.name && child.parent.name !== 'Scene') {
              displayName = child.parent.name;
            }
            if (!displayName) displayName = mat.name || 'Unnamed Material';

            const groupKey = displayName;
            const existing = uniqueMats.get(groupKey);
            if (!existing) {
              let hexColor = '#ffffff';
              let isDiamond = false;

              if (hasColorProp(mat)) {
                if (isUniformColor(mat.color)) {
                  hexColor = '#' + mat.color.value.getHexString();
                  isDiamond = true;
                } else if (mat.color instanceof THREE.Color) {
                  hexColor = '#' + mat.color.getHexString();
                  if (mat.name && mat.name.toLowerCase().includes('diamond')) isDiamond = true;
                }
              }

              uniqueMats.set(groupKey, {
                id: groupKey,
                name: displayName,
                color: hexColor,
                mats: [mat],
                meshes: [child],
                isDiamond,
              });
            } else {
              if (!existing.mats.includes(mat)) {
                existing.mats.push(mat);
              }
              if (!existing.meshes.includes(child)) {
                existing.meshes.push(child);
              }
            }
          });
        }
      });

      setMaterials(Array.from(uniqueMats.values()));
    }, 350);

    return () => clearTimeout(timeoutId);
  }, [viewer, loadedModel, isModelBusy]);

  const applyColorToGroup = (entryId: string, newColorStr: string, presetName?: string, metalness?: number, roughness?: number) => {
    setMaterials(prev => prev.map(entry => {
      if (entry.id !== entryId) return entry;

      for (const mat of entry.mats) {
        if (mat && hasColorProp(mat)) {
          if (isUniformColor(mat.color)) {
            mat.color.value.set(newColorStr);
          } else if (mat.color instanceof THREE.Color) {
            mat.color.set(newColorStr);
          }
          if (
            metalness !== undefined &&
            roughness !== undefined &&
            (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshStandardNodeMaterial)
          ) {
            mat.metalness = metalness;
            mat.roughness = roughness;
            mat.envMapIntensity = 1.5;
          }
          mat.needsUpdate = true;
        }
      }

      return { ...entry, color: newColorStr, presetName };
    }));
  };

  const handleShapeChange = async (matId: string, meshes: THREE.Mesh[], shapeName: string) => {
    const baseGeom = diamondGeometries[shapeName];
    if (!baseGeom) return;

    setActiveShapes(prev => ({ ...prev, [matId]: shapeName }));

    for (const mesh of meshes) {
      const cloned = baseGeom.clone();

      if (mesh.userData.originalSize instanceof THREE.Vector3) {
        cloned.computeBoundingBox();
        const currentSize = new THREE.Vector3();
        if (cloned.boundingBox) {
          cloned.boundingBox.getSize(currentSize);
          const targetSize = mesh.userData.originalSize;
          const targetFootprint = Math.max(targetSize.x, targetSize.z);
          const currentFootprint = Math.max(currentSize.x, currentSize.z);

          if (currentFootprint > 0) {
            const scale = targetFootprint / currentFootprint;
            cloned.scale(scale, scale, scale);
          }
        }
      }

      if (viewer && diamondPlugin && diamondPlugin.updateDiamondGeometry) {
        await diamondPlugin.updateDiamondGeometry(mesh as THREE.InstancedMesh, cloned);
      } else {
        mesh.geometry = cloned;
      }
    }
  };

  // Auto-select first material if none expanded
  useEffect(() => {
    if (!expandedId && materials.length > 0) {
      setExpandedId(materials[0].id);
    }
  }, [materials, expandedId]);

  if (materials.length === 0) return null;

  const activeMat = materials.find(m => m.id === expandedId) || materials[0];

  return (
    <>
      <style>{`
        .royal-scroll::-webkit-scrollbar { height: 4px; width: 4px; }
        .royal-scroll::-webkit-scrollbar-track { background: transparent; }
        .royal-scroll::-webkit-scrollbar-thumb { background: rgba(212, 175, 55, 0.32); border-radius: 10px; }
        .royal-scroll::-webkit-scrollbar-thumb:hover { background: rgba(243, 229, 171, 0.65); }
      `}</style>

      {/* Left Panel: Royal Atelier Material & Preset Selector */}
      <div style={{
        position: 'absolute',
        top: '20px',
        left: '20px',
        width: 'calc(100% - 40px)',
        maxWidth: '276px',
        maxHeight: 'calc(100dvh - 40px)',
        overflowY: 'auto',
        background: 'linear-gradient(165deg, rgba(16, 12, 26, 0.84) 0%, rgba(10, 8, 18, 0.78) 100%)',
        backdropFilter: 'blur(28px)',
        WebkitBackdropFilter: 'blur(28px)',
        border: '1px solid rgba(212, 175, 55, 0.24)',
        borderRadius: '18px',
        padding: '18px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        zIndex: 10,
        boxShadow: '0 24px 60px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(243, 229, 171, 0.12)',
        color: '#f7f3eb',
        fontFamily: "'Plus Jakarta Sans', sans-serif",
      }}>
        {/* Brand Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '10px',
            background: 'radial-gradient(circle at 30% 30%, rgba(212, 175, 55, 0.24), rgba(212, 175, 55, 0.05))',
            border: '1px solid rgba(212, 175, 55, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}>
            <img src={`${import.meta.env.BASE_URL}logos/jewel.png`} alt="Logo" style={{ width: '22px', height: '22px', objectFit: 'contain' }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <h2 style={{
              margin: 0,
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: '1.35rem',
              fontWeight: 700,
              letterSpacing: '0.6px',
              lineHeight: 1.1,
              background: 'linear-gradient(135deg, #fff9e6 10%, #f3e5ab 50%, #d4af37 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}>
              Trikomi Atelier
            </h2>
            <span style={{
              fontSize: '0.62rem',
              color: '#b8a98a',
              textTransform: 'uppercase',
              letterSpacing: '2.2px',
              fontWeight: 600,
              marginTop: '2px',
            }}>
              Haute Joaillerie
            </span>
          </div>
        </div>

        <div style={{ height: '1px', background: 'linear-gradient(90deg, rgba(212, 175, 55, 0.35), rgba(212, 175, 55, 0.05))' }} />

        {/* Component / Group Tabs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={{
            fontSize: '0.65rem',
            color: '#b8a98a',
            textTransform: 'uppercase',
            letterSpacing: '1.6px',
            fontWeight: 600,
          }}>
            Components
          </span>

          <div className="royal-scroll" style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '170px', overflowY: 'auto', paddingRight: '2px' }}>
            {materials.map((m) => {
              const isActive = activeMat.id === m.id;
              return (
                <div
                  key={m.id}
                  onClick={() => setExpandedId(m.id)}
                  style={{
                    background: isActive
                      ? 'linear-gradient(135deg, rgba(212, 175, 55, 0.16) 0%, rgba(212, 175, 55, 0.05) 100%)'
                      : 'rgba(255, 255, 255, 0.025)',
                    border: isActive
                      ? '1px solid rgba(212, 175, 55, 0.55)'
                      : '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: '11px',
                    padding: '9px 12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.22s ease',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                    <span style={{
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      color: isActive ? '#fdf8ec' : '#cbd5e1',
                      textTransform: 'capitalize',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {m.name.replace(/_/g, ' ')}
                    </span>
                    <span style={{
                      fontSize: '0.64rem',
                      color: isActive ? '#d4af37' : '#8b8378',
                      marginTop: '1px',
                    }}>
                      {m.presetName || (m.isDiamond ? 'Diamond / Gem' : 'Precious Metal')}
                    </span>
                  </div>

                  <span style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    flexShrink: 0,
                    background: m.color,
                    border: '1px solid rgba(243, 229, 171, 0.5)',
                    boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.4), 0 2px 6px rgba(0,0,0,0.45)',
                  }} />
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ height: '1px', background: 'linear-gradient(90deg, rgba(212, 175, 55, 0.3), rgba(212, 175, 55, 0.04))' }} />

        {/* Curated Presets for Active Group */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{
              fontSize: '0.65rem',
              color: '#b8a98a',
              textTransform: 'uppercase',
              letterSpacing: '1.6px',
              fontWeight: 600,
            }}>
              {activeMat.isDiamond ? 'Gemstone & Diamond' : 'Metal Finish'}
            </span>
            {activeMat.presetName && (
              <span style={{ fontSize: '0.68rem', color: '#f3e5ab', fontWeight: 500 }}>
                {activeMat.presetName}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '9px', alignItems: 'center' }}>
            {(activeMat.isDiamond ? GEM_PRESETS : METAL_PRESETS).map((preset) => {
              const isSelected = activeMat.color.toLowerCase() === preset.color.toLowerCase();
              const metalPreset = isMetalPreset(preset) ? preset : null;
              return (
                <button
                  key={preset.name}
                  type="button"
                  title={preset.name}
                  onClick={() =>
                    applyColorToGroup(
                      activeMat.id,
                      preset.color,
                      preset.name,
                      metalPreset?.metalness,
                      metalPreset?.roughness
                    )
                  }
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '50%',
                    padding: 0,
                    overflow: 'hidden',
                    cursor: 'pointer',
                    background: '#0a0812',
                    border: isSelected
                      ? '2px solid #f3e5ab'
                      : '1px solid rgba(255, 255, 255, 0.2)',
                    boxShadow: isSelected
                      ? '0 0 0 3px rgba(212, 175, 55, 0.28), 0 4px 12px rgba(0, 0, 0, 0.5)'
                      : '0 3px 8px rgba(0,0,0,0.45)',
                    transform: isSelected ? 'scale(1.08)' : 'scale(1)',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <img
                    src={preset.image}
                    alt={preset.name}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      transform: metalPreset ? 'scale(1.05)' : 'scale(1.18)',
                      pointerEvents: 'none',
                    }}
                  />
                </button>
              );
            })}

            {/* Optional Custom Bespoke Tint */}
            <label
              title="Custom Shade"
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                cursor: 'pointer',
                position: 'relative',
                overflow: 'hidden',
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px dashed rgba(212, 175, 55, 0.5)',
                color: '#d4af37',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <input
                type="color"
                value={activeMat.color}
                onChange={(e) => applyColorToGroup(activeMat.id, e.target.value, 'Custom')}
                style={{
                  position: 'absolute',
                  inset: -4,
                  opacity: 0,
                  cursor: 'pointer',
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Right Panel: Diamond Stone Cuts */}
      {activeMat.isDiamond && Object.keys(diamondThumbs).length > 0 && (
        <div style={{
          position: 'absolute',
          top: '76px',
          right: '20px',
          width: '84px',
          maxHeight: 'calc(100dvh - 180px)',
          background: 'linear-gradient(165deg, rgba(16, 12, 26, 0.84) 0%, rgba(10, 8, 18, 0.78) 100%)',
          backdropFilter: 'blur(28px)',
          WebkitBackdropFilter: 'blur(28px)',
          border: '1px solid rgba(212, 175, 55, 0.24)',
          borderRadius: '18px',
          padding: '14px 10px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '12px',
          zIndex: 10,
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(243, 229, 171, 0.12)',
        }}>
          <span style={{
            fontSize: '0.62rem',
            color: '#d4af37',
            textTransform: 'uppercase',
            letterSpacing: '1.6px',
            fontWeight: 600,
            textAlign: 'center',
          }}>
            Cuts
          </span>
          <div className="royal-scroll" style={{ display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto', width: '100%', alignItems: 'center', paddingRight: '2px' }}>
            {Object.entries(diamondThumbs).map(([shapeName, path]) => {
              const isActive = activeShapes[activeMat.id] === shapeName;
              return (
                <div
                  key={shapeName}
                  onClick={() => handleShapeChange(activeMat.id, activeMat.meshes, shapeName)}
                  title={shapeName}
                  style={{
                    flex: '0 0 auto',
                    width: '50px',
                    height: '50px',
                    background: isActive ? 'rgba(212, 175, 55, 0.18)' : 'rgba(255, 255, 255, 0.03)',
                    border: isActive ? '1px solid #d4af37' : '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: '11px',
                    cursor: 'pointer',
                    padding: '7px',
                    transition: 'all 0.2s ease',
                    boxShadow: isActive ? '0 0 14px rgba(212, 175, 55, 0.25)' : 'none',
                  }}
                >
                  <img
                    src={`${import.meta.env.BASE_URL}${path.startsWith('/') ? path.slice(1) : path}`}
                    alt={shapeName}
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom Center Panel: Royal Collection Carousel */}
      <div
        className="royal-scroll"
        style={{
          position: 'absolute',
          bottom: '26px',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'auto',
          maxWidth: '90vw',
          background: 'linear-gradient(165deg, rgba(16, 12, 26, 0.86) 0%, rgba(10, 8, 18, 0.80) 100%)',
          backdropFilter: 'blur(28px)',
          WebkitBackdropFilter: 'blur(28px)',
          border: '1px solid rgba(212, 175, 55, 0.26)',
          borderRadius: '18px',
          padding: '10px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          zIndex: 10,
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(243, 229, 171, 0.12)',
          overflowX: 'auto',
          whiteSpace: 'nowrap',
          fontFamily: "'Plus Jakarta Sans', sans-serif",
        }}
      >
        <button
          type="button"
          style={{ background: 'transparent', border: 'none', color: '#d4af37', cursor: 'pointer', padding: '4px', display: 'flex' }}
          onClick={() => {
            const len = AVAILABLE_RINGS.length;
            handleRingChange((activeRingIndex - 1 + len) % len);
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6" /></svg>
        </button>

        <div style={{ display: 'flex', gap: '14px', overflow: 'hidden', padding: '2px 0' }}>
          {AVAILABLE_RINGS.map((ring, idx) => {
            const isSelected = activeRingIndex === idx;
            return (
              <div
                key={ring.name + idx}
                onClick={() => handleRingChange(idx)}
                style={{
                  minWidth: '72px',
                  height: '64px',
                  padding: '6px 10px',
                  borderRadius: '12px',
                  background: isSelected
                    ? 'linear-gradient(135deg, rgba(212, 175, 55, 0.2) 0%, rgba(212, 175, 55, 0.06) 100%)'
                    : 'rgba(255, 255, 255, 0.03)',
                  border: isSelected ? '1.5px solid #d4af37' : '1px solid rgba(255, 255, 255, 0.07)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'column',
                  transition: 'all 0.22s ease',
                  boxShadow: isSelected ? '0 0 16px rgba(212, 175, 55, 0.25)' : 'none',
                  opacity: isModelBusy && !isSelected ? 0.5 : 1,
                }}
                title={ring.name}
              >
                <img src={ring.thumb} alt={ring.name} style={{ width: '30px', height: '30px', objectFit: 'contain', opacity: 0.9 }} />
                <span style={{
                  fontSize: '0.58rem',
                  color: isSelected ? '#f3e5ab' : '#cbd5e1',
                  marginTop: '4px',
                  fontWeight: isSelected ? 600 : 500,
                  letterSpacing: '0.4px',
                }}>
                  {ring.name.split(' ')[0]}
                </span>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          style={{ background: 'transparent', border: 'none', color: '#d4af37', cursor: 'pointer', padding: '4px', display: 'flex' }}
          onClick={() => {
            const len = AVAILABLE_RINGS.length;
            handleRingChange((activeRingIndex + 1) % len);
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6" /></svg>
        </button>
      </div>
    </>
  );
});
