import { For, onMount, Show, watch } from '@trikomi/core/ui';
import { createUVPatternEditorModalStore } from './UVPatternEditorModal.store';
import {
  buildPatternSVG,
  CURATED_PALETTES,
  ENGINE_CATALOG,
  LATTICE_SLOPES,
  STUDIO_PRESETS,
  svgToDataUrl,
  viewerStore,
  type EngineId,
  type GeneratorMode,
  type PatternConfig,
  type RhythmProfile,
  type SymmetryMode,
} from '@trikomi/core';
import { SportswearPlugin, UVPatternGPUViewport } from '@trikomi/core/sportswear';
import { configStore } from '../store/ConfiguratorStore';

interface UVPatternEditorModalProps {
  isOpen: () => boolean;
  onClose: () => void;
}

export interface UnifiedSvgLayer {
  id: string;
  name: string;
  kind: 'pattern' | 'image';
  dataUrl: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  flipX?: boolean;
  flipY?: boolean;
  opacity: number;
  patternConfig?: PatternConfig;
}

interface PatternZone {
  id: string;
  label: string;
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;
  color: string;
}

interface UVZonesManifest {
  top: { zones: Record<string, PatternZone>; meshZoneMap: Record<string, string> };
  bottom: { zones: Record<string, PatternZone>; meshZoneMap: Record<string, string> };
}

const uvEditorStore = createUVPatternEditorModalStore<PatternZone, UnifiedSvgLayer>();
const CANVAS_RES = 2048;
const ISLAND_COLORS = ['#2563eb', '#0891b2', '#7c3aed', '#db2777', '#ea580c', '#16a34a', '#ca8a04', '#4f46e5'];

const uvToPct = (val: number): number => ((val + 0.03) / 1.06) * 100;
const uvSpanPct = (val: number): number => (val / 1.06) * 100;
const zoneArea = (z: PatternZone): number => Math.max(0, z.uMax - z.uMin) * Math.max(0, z.vMax - z.vMin);
const meshBaseNameFromIslandId = (id: string): string => id.replace(/_\d+$/, '');
const getLayerCssTransform = (rotation: number, flipX?: boolean, flipY?: boolean): string =>
  `rotate(${rotation}deg) scale(${flipX ? -1 : 1}, ${flipY ? -1 : 1})`;

function hitTestZone(zones: PatternZone[], u: number, v: number): PatternZone | null {
  const ordered = [...zones].sort((a, b) => zoneArea(a) - zoneArea(b));
  for (const z of ordered) {
    if (u >= z.uMin && u <= z.uMax && v >= z.vMin && v <= z.vMax) return z;
  }
  return null;
}

function escapeXmlAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildUnifiedSvgDocument(layers: UnifiedSvgLayer[], bgColor: string, size = CANVAS_RES, baseSvgDataUrl?: string | null): string {
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`,
    `<rect x="0" y="0" width="${size}" height="${size}" fill="${escapeXmlAttr(bgColor)}" />`,
  ];
  if (baseSvgDataUrl) {
    parts.push(`<image href="${escapeXmlAttr(baseSvgDataUrl)}" x="0" y="0" width="${size}" height="${size}" preserveAspectRatio="none" />`);
  }
  for (const layer of layers) {
    const px = layer.x * size;
    const py = layer.y * size;
    const pw = Math.max(1, layer.width * size);
    const ph = Math.max(1, layer.height * size);
    const cx = px + pw * 0.5;
    const cy = py + ph * 0.5;
    const opacity = Math.max(0.05, Math.min(1, layer.opacity)).toFixed(3);
    const sx = layer.flipX ? -1 : 1;
    const sy = layer.flipY ? -1 : 1;
    const transform = Math.abs(layer.rotation) > 0.01 || sx !== 1 || sy !== 1
      ? ` transform="translate(${cx.toFixed(2)} ${cy.toFixed(2)}) rotate(${layer.rotation.toFixed(2)}) scale(${sx} ${sy}) translate(${(-cx).toFixed(2)} ${(-cy).toFixed(2)})"`
      : '';
    parts.push(`<image href="${escapeXmlAttr(layer.dataUrl)}" x="${px.toFixed(2)}" y="${py.toFixed(2)}" width="${pw.toFixed(2)}" height="${ph.toFixed(2)}" preserveAspectRatio="none" opacity="${opacity}"${transform} />`);
  }
  parts.push('</svg>');
  return parts.join('\n');
}

export const UVPatternEditorModal = ({ isOpen, onClose }: UVPatternEditorModalProps) => {
  const getPlugin = () => viewerStore.viewer?.getPlugin(SportswearPlugin) ?? null;

  let guideCanvas: HTMLCanvasElement | null = null;
  let stageEl: HTMLDivElement | null = null;
  let fileInput: HTMLInputElement | null = null;
  let snapGuideX: HTMLDivElement | null = null;
  let snapGuideY: HTMLDivElement | null = null;
  let viewport: UVPatternGPUViewport | null = null;
  let liveSyncTimer: number | null = null;
  let spaceHeld = false;
  let panDrag: { startX: number; startY: number; origX: number; origY: number } | null = null;
  let layerDrag: {
    mode: 'move' | 'resize' | 'rotate';
    layerId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origRot: number;
    centerClientX: number;
    centerClientY: number;
    startAngle: number;
    stageW: number;
    stageH: number;
  } | null = null;

  const syncUnifiedSvg = (nextLayers: UnifiedSvgLayer[], nextBg = uvEditorStore.bgColor) => {
    const plugin = getPlugin();
    if (!plugin) return;
    if (liveSyncTimer !== null) { window.clearTimeout(liveSyncTimer); liveSyncTimer = null; }
    plugin.applyUnifiedSvg(buildUnifiedSvgDocument(nextLayers, nextBg, CANVAS_RES, uvEditorStore.baseSvgPreviewUrl));
  };

  const scheduleLiveSync = () => {
    const plugin = getPlugin();
    if (!plugin || liveSyncTimer !== null) return;
    liveSyncTimer = window.setTimeout(() => {
      liveSyncTimer = null;
      plugin.applyUnifiedSvg(buildUnifiedSvgDocument(uvEditorStore.layers, uvEditorStore.bgColor, CANVAS_RES, uvEditorStore.baseSvgPreviewUrl));
    }, 120);
  };

  const commitLayers = (nextLayers: UnifiedSvgLayer[], nextBg = uvEditorStore.bgColor) => {
    uvEditorStore.setLayers(nextLayers);
    syncUnifiedSvg(nextLayers, nextBg);
  };

  const resetView = () => {
    uvEditorStore.setZoom(1);
    uvEditorStore.setPan({ x: 0, y: 0 });
  };

  onMount(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceHeld = true;
      if (e.key === 'Escape' && uvEditorStore.isFullscreen) uvEditorStore.setIsFullscreen(false);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceHeld = false;
    };
    const onMove = (e: PointerEvent) => {
      if (panDrag) {
        uvEditorStore.setPan({ x: panDrag.origX + (e.clientX - panDrag.startX), y: panDrag.origY + (e.clientY - panDrag.startY) });
        return;
      }
      const d = layerDrag;
      if (!d) return;
      e.preventDefault();
      const idx = uvEditorStore.layers.findIndex((l) => l.id === d.layerId);
      if (idx === -1) return;
      const target = uvEditorStore.layers[idx];
      const du = ((e.clientX - d.startClientX) / Math.max(1, d.stageW)) * 1.06;
      const dv = ((e.clientY - d.startClientY) / Math.max(1, d.stageH)) * 1.06;
      let nextX = d.origX, nextY = d.origY, nextW = d.origW, nextH = d.origH, nextRot = d.origRot;
      if (d.mode === 'move') {
        nextX = d.origX + du;
        nextY = d.origY + dv;
      } else if (d.mode === 'resize') {
        const rad = (-d.origRot * Math.PI) / 180;
        const cos = Math.cos(rad), sin = Math.sin(rad);
        nextW = Math.max(0.03, d.origW + (du * cos - dv * sin) * (target.flipX ? -1 : 1));
        nextH = Math.max(0.03, d.origH + (du * sin + dv * cos) * (target.flipY ? -1 : 1));
      } else {
        nextRot = d.origRot + ((Math.atan2(e.clientY - d.centerClientY, e.clientX - d.centerClientX) - d.startAngle) * 180) / Math.PI;
      }
      const dom = stageEl?.querySelector<HTMLDivElement>(`[data-layer-id="${d.layerId}"]`) ?? null;
      if (dom) {
        dom.style.left = `${uvToPct(nextX)}%`;
        dom.style.top = `${uvToPct(nextY)}%`;
        dom.style.width = `${uvSpanPct(nextW)}%`;
        dom.style.height = `${uvSpanPct(nextH)}%`;
        dom.style.transform = getLayerCssTransform(nextRot, target.flipX, target.flipY);
      }
      const copy = [...uvEditorStore.layers];
      copy[idx] = { ...target, x: nextX, y: nextY, width: nextW, height: nextH, rotation: nextRot };
      uvEditorStore.setLayers(copy);
      scheduleLiveSync();
    };
    const onUp = () => {
      if (panDrag) { panDrag = null; uvEditorStore.setIsPanning(false); }
      if (layerDrag) {
        layerDrag = null;
        if (snapGuideX) snapGuideX.style.display = 'none';
        if (snapGuideY) snapGuideY.style.display = 'none';
        commitLayers([...uvEditorStore.layers]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      if (liveSyncTimer !== null) window.clearTimeout(liveSyncTimer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  });

  // Mount GPU outline guide viewport when modal opens
  watch(
    isOpen,
    (open) => {
      if (!open) return;
      let ro: ResizeObserver | null = null;
      let vp: UVPatternGPUViewport | null = null;
      queueMicrotask(() => {
        if (!guideCanvas) return;
        vp = new UVPatternGPUViewport(guideCanvas);
        viewport = vp;
        const updateSize = () => {
          const rect = guideCanvas?.getBoundingClientRect();
          if (rect && rect.width > 0 && rect.height > 0) vp?.setSize(rect.width, rect.height);
        };
        updateSize();
        if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(updateSize); ro.observe(guideCanvas); }
      });
      return () => {
        ro?.disconnect();
        vp?.dispose();
        if (viewport === vp) viewport = null;
      };
    }
  );

  // Load UV zones manifest when modal opens or garment category changes
  watch(
    () => [isOpen(), configStore.garmentCategory] as const,
    ([open, category]) => {
      if (!open) return;
      let cancelled = false;
      const baseUrl = (typeof window !== 'undefined' && (window as { trikomi_config?: { baseUrl?: string } }).trikomi_config?.baseUrl) || './';
      fetch(`${baseUrl}models/uv_zones_manifest.json`)
        .then((r) => r.json())
        .then((data: UVZonesManifest) => {
          if (cancelled) return;
          const side = category === 'bottom' ? data.bottom : data.top;
          const list = Object.values(side.zones).filter((z) => z.id !== 'TRIMS');
          uvEditorStore.setZones(list);
          uvEditorStore.setMeshZoneMap(side.meshZoneMap || {});
          uvEditorStore.setActiveZoneId((prev) => (prev && list.some((z) => z.id === prev) ? prev : (list[0]?.id ?? null)));
        })
        .catch(() => {});
      return () => { cancelled = true; };
    }
  );

  watch(
    () => {
      const p = getPlugin();
      return [isOpen(), p?.isLoading, p?.t3dActivePresetId] as const;
    },
    ([open]) => {
      const p = getPlugin();
      if (!open || !p) return;
      const extracted = p.getUVIslands();
      uvEditorStore.setIslands(extracted);
      viewport?.setIslands(extracted, ISLAND_COLORS);
      viewport?.setWireframeVisible(uvEditorStore.showGuides);
      const svgText = p.getActiveSvgText();
      uvEditorStore.setBaseSvgPreviewUrl(svgText ? svgToDataUrl(svgText) : null);
    }
  );

  watch(() => [isOpen(), uvEditorStore.showGuides] as const, ([open, show]) => {
    if (open) viewport?.setWireframeVisible(show);
  });

  watch(
    () => [isOpen(), uvEditorStore.islands, uvEditorStore.zones, uvEditorStore.meshZoneMap, uvEditorStore.activeZoneId, uvEditorStore.hoveredZoneId] as const,
    ([open, islands, zones, map, activeId, hoveredId]) => {
      if (!open) return;
      const activeIds = new Set<string>();
      const hoveredIds = new Set<string>();
      for (const isl of islands) {
        const zId = map[meshBaseNameFromIslandId(isl.id)];
        if (activeId && zId === activeId) activeIds.add(isl.id);
        if (hoveredId && zId === hoveredId) hoveredIds.add(isl.id);
      }
      const az = zones.find((z) => z.id === activeId);
      viewport?.setZoneHighlight(activeIds, hoveredIds, az?.color);
    }
  );

  const startLayerDrag = (e: PointerEvent, layer: UnifiedSvgLayer, mode: 'move' | 'resize' | 'rotate') => {
    if (e.button !== 0 || !stageEl) return;
    e.stopPropagation();
    e.preventDefault();
    const rect = stageEl.getBoundingClientRect();
    uvEditorStore.setSelectedLayerId(layer.id);
    const cx = rect.left + ((layer.x + layer.width * 0.5 + 0.03) / 1.06) * rect.width;
    const cy = rect.top + ((layer.y + layer.height * 0.5 + 0.03) / 1.06) * rect.height;
    layerDrag = {
      mode, layerId: layer.id, startClientX: e.clientX, startClientY: e.clientY,
      origX: layer.x, origY: layer.y, origW: layer.width, origH: layer.height, origRot: layer.rotation,
      centerClientX: cx, centerClientY: cy, startAngle: Math.atan2(e.clientY - cy, e.clientX - cx),
      stageW: rect.width, stageH: rect.height,
    };
  };

  const generatePatternLayer = (target: 'zone' | 'full', config: PatternConfig = uvEditorStore.genConfig) => {
    const dataUrl = svgToDataUrl(buildPatternSVG(config, `svg-${Date.now()}-`));
    let x = 0, y = 0, width = 1, height = 1, name = `Full UV · ${config.engine}`;
    if (target === 'zone') {
      const z = uvEditorStore.zones.find((item) => item.id === uvEditorStore.activeZoneId);
      if (!z) return;
      x = z.uMin; y = 1 - z.vMax; width = z.uMax - z.uMin; height = z.vMax - z.vMin;
      name = `${z.label} · ${config.engine}`;
    }
    const newLayer: UnifiedSvgLayer = {
      id: `layer-${Date.now()}-${Math.floor(Math.random() * 1000)}`, name, kind: 'pattern', dataUrl,
      x, y, width, height, rotation: 0, opacity: 1,
      patternConfig: { ...config, colors: { ...config.colors }, frame: { ...config.frame } },
    };
    uvEditorStore.setSelectedLayerId(newLayer.id);
    commitLayers(target === 'full' ? [newLayer, ...uvEditorStore.layers] : [...uvEditorStore.layers, newLayer]);
  };

  const handleUploadGraphic = (e: Event) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = typeof ev.target?.result === 'string' ? ev.target.result : '';
      if (!dataUrl) return;
      const z = uvEditorStore.zones.find((item) => item.id === uvEditorStore.activeZoneId);
      const newLayer: UnifiedSvgLayer = {
        id: `layer-${Date.now()}-${Math.floor(Math.random() * 1000)}`, name: file.name, kind: 'image', dataUrl,
        x: z ? z.uMin : 0.25, y: z ? 1 - z.vMax : 0.25,
        width: z ? z.uMax - z.uMin : 0.5, height: z ? z.vMax - z.vMin : 0.5,
        rotation: 0, opacity: 1,
      };
      uvEditorStore.setSelectedLayerId(newLayer.id);
      commitLayers([...uvEditorStore.layers, newLayer]);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const getSelectedLayer = () => uvEditorStore.layers.find((l) => l.id === uvEditorStore.selectedLayerId) ?? null;
  const getActiveZone = () => uvEditorStore.zones.find((z) => z.id === uvEditorStore.activeZoneId) ?? null;

  const updateSelectedLayer = (patch: Partial<UnifiedSvgLayer>) => {
    if (!uvEditorStore.selectedLayerId) return;
    commitLayers(uvEditorStore.layers.map((l) => (l.id === uvEditorStore.selectedLayerId ? { ...l, ...patch } : l)));
  };

  const regenerateSelectedPattern = (nextCfg: PatternConfig) => {
    uvEditorStore.setGenConfig(nextCfg);
    const sel = getSelectedLayer();
    if (sel && sel.kind === 'pattern') {
      updateSelectedLayer({
        dataUrl: svgToDataUrl(buildPatternSVG(nextCfg, `svg-${Date.now()}-`)),
        patternConfig: { ...nextCfg, colors: { ...nextCfg.colors }, frame: { ...nextCfg.frame } },
      });
    }
  };

  const cloneLayer = (id: string) => {
    const src = uvEditorStore.layers.find((l) => l.id === id);
    if (!src) return;
    const cloned: UnifiedSvgLayer = {
      ...src, id: `layer-${Date.now()}-${Math.floor(Math.random() * 1000)}`, name: `${src.name} (Copy)`,
      x: Math.min(0.95, src.x + 0.03), y: Math.min(0.95, src.y + 0.03),
      patternConfig: src.patternConfig ? { ...src.patternConfig, colors: { ...src.patternConfig.colors }, frame: { ...src.patternConfig.frame } } : undefined,
    };
    uvEditorStore.setSelectedLayerId(cloned.id);
    commitLayers([...uvEditorStore.layers, cloned]);
  };

  const moveLayerOrder = (id: string, dir: -1 | 1) => {
    const idx = uvEditorStore.layers.findIndex((l) => l.id === id);
    const targetIdx = idx + dir;
    if (idx === -1 || targetIdx < 0 || targetIdx >= uvEditorStore.layers.length) return;
    const copy = [...uvEditorStore.layers];
    const [item] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, item);
    commitLayers(copy);
  };

  const deleteLayer = (id: string) => {
    if (uvEditorStore.selectedLayerId === id) uvEditorStore.setSelectedLayerId(null);
    commitLayers(uvEditorStore.layers.filter((l) => l.id !== id));
  };

  const handleDownloadSvg = () => {
    const svg = buildUnifiedSvgDocument(uvEditorStore.layers, uvEditorStore.bgColor, CANVAS_RES, uvEditorStore.baseSvgPreviewUrl);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'trikomi-custom-garment.svg';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Show when={isOpen}>
      <div class={() => `uv-split-dock ${uvEditorStore.isFullscreen ? 'uv-fullscreen' : ''}`}>
        <div class="uv-editor-modal uv-split-panel">
          <div class="uv-editor-header">
            <div>
              <h2 class="uv-editor-title">2D SVG Pattern Studio</h2>
              <p class="uv-editor-subtitle">Wheel to zoom · Middle / Alt+drag to pan · Click any zone to highlight its UVs.</p>
            </div>
            <div class="uv-editor-header-actions">
              <div class="uv-zoom-controls">
                <button type="button" class="uv-editor-secondary-btn" title="Zoom out" onClick={() => uvEditorStore.setZoom((z) => Math.max(0.6, Number((z / 1.2).toFixed(3))))}>−</button>
                <button type="button" class="uv-editor-secondary-btn" title="Reset zoom & pan" onClick={resetView}>{() => `${Math.round(uvEditorStore.zoom * 100)}%`}</button>
                <button type="button" class="uv-editor-secondary-btn" title="Zoom in" onClick={() => uvEditorStore.setZoom((z) => Math.min(5, Number((z * 1.2).toFixed(3))))}>+</button>
              </div>
              <button type="button" class="uv-editor-secondary-btn" onClick={() => uvEditorStore.setIsFullscreen((f) => !f)}>
                {() => (uvEditorStore.isFullscreen ? 'Exit Full' : 'Fullscreen')}
              </button>
              <label class="uv-editor-toggle" title="Canvas background color">
                BG
                <input type="color" class="pattern-gen-color" value={() => uvEditorStore.bgColor} onInput={(e) => { if (e.target instanceof HTMLInputElement) { uvEditorStore.setBgColor(e.target.value); syncUnifiedSvg(uvEditorStore.layers, e.target.value); } }} />
              </label>
              <label class="uv-editor-toggle" title="Hold Alt while dragging to bypass">
                <input type="checkbox" checked={() => uvEditorStore.snapEnabled} onChange={(e) => { if (e.target instanceof HTMLInputElement) uvEditorStore.setSnapEnabled(e.target.checked); }} />
                Snap
              </label>
              <label class="uv-editor-toggle">
                <input type="checkbox" checked={() => uvEditorStore.showGuides} onChange={(e) => { if (e.target instanceof HTMLInputElement) uvEditorStore.setShowGuides(e.target.checked); }} />
                UV Guides
              </label>
              <button type="button" class="uv-editor-secondary-btn" onClick={handleDownloadSvg}>Export SVG</button>
              <button type="button" class="uv-editor-close-btn" onClick={onClose}>Done</button>
            </div>
          </div>

          <div class="uv-editor-body">
            <div
              class={() => `uv-editor-canvas-wrap ${uvEditorStore.isPanning ? 'is-panning' : ''}`}
              onWheel={(e) => {
                e.preventDefault();
                if (e.ctrlKey || !e.shiftKey) {
                  const factor = e.deltaY < 0 ? 1.12 : 0.89;
                  uvEditorStore.setZoom((z) => Math.max(0.6, Math.min(5, Number((z * factor).toFixed(3)))));
                } else {
                  uvEditorStore.setPan((p) => ({ x: p.x - e.deltaY, y: p.y }));
                }
              }}
              onPointerDown={(e) => {
                if (e.button === 1 || (e.button === 0 && (e.altKey || spaceHeld))) {
                  e.preventDefault();
                  e.stopPropagation();
                  panDrag = { startX: e.clientX, startY: e.clientY, origX: uvEditorStore.pan.x, origY: uvEditorStore.pan.y };
                  uvEditorStore.setIsPanning(true);
                }
              }}
              onDoubleClick={resetView}
            >
              <div
                ref={(el) => { stageEl = el; }}
                class="uv-editor-canvas-stack uv-svg-stage"
                style={{
                  backgroundColor: () => uvEditorStore.bgColor,
                  transform: () => `translate(${uvEditorStore.pan.x}px, ${uvEditorStore.pan.y}px) scale(${uvEditorStore.zoom})`,
                  transformOrigin: 'center center',
                }}
                onPointerDown={(e) => {
                  const uv = viewport?.screenToUV(e.clientX, e.clientY);
                  if (!uv) return;
                  const hit = hitTestZone(uvEditorStore.zones, uv.u, uv.v);
                  uvEditorStore.setSelectedLayerId(null);
                  uvEditorStore.setActiveZoneId(hit ? hit.id : null);
                }}
                onPointerMove={(e) => {
                  if (layerDrag) return;
                  const uv = viewport?.screenToUV(e.clientX, e.clientY);
                  if (!uv) return;
                  const nextId = hitTestZone(uvEditorStore.zones, uv.u, uv.v)?.id ?? null;
                  uvEditorStore.setHoveredZoneId((prev) => (prev === nextId ? prev : nextId));
                }}
                onPointerLeave={() => uvEditorStore.setHoveredZoneId(null)}
              >
                <Show when={() => Boolean(uvEditorStore.baseSvgPreviewUrl)}>
                  <img
                    src={() => uvEditorStore.baseSvgPreviewUrl ?? ''}
                    alt="Active garment design"
                    draggable={false}
                    style={{ position: 'absolute', left: `${uvToPct(0)}%`, top: `${uvToPct(0)}%`, width: `${uvSpanPct(1)}%`, height: `${uvSpanPct(1)}%`, objectFit: 'fill', pointerEvents: 'none', zIndex: '0', opacity: '0.92' }}
                  />
                </Show>

                <For each={() => uvEditorStore.layers} key={(l) => l.id}>
                  {(layer, idx) => (
                    <div
                      data-layer-id={layer.id}
                      class={() => `uv-svg-layer ${layer.id === uvEditorStore.selectedLayerId ? 'selected' : ''}`}
                      style={{
                        left: `${uvToPct(layer.x)}%`,
                        top: `${uvToPct(layer.y)}%`,
                        width: `${uvSpanPct(layer.width)}%`,
                        height: `${uvSpanPct(layer.height)}%`,
                        transform: getLayerCssTransform(layer.rotation, layer.flipX, layer.flipY),
                        opacity: String(layer.opacity),
                        zIndex: String(idx + 1),
                      }}
                      onPointerDown={(e) => startLayerDrag(e, layer, 'move')}
                    >
                      <img src={layer.dataUrl} alt={layer.name} draggable={false} class="uv-svg-layer-img" />
                      <Show when={() => layer.id === uvEditorStore.selectedLayerId}>
                        <>
                          <div class="uv-svg-handle uv-svg-handle-rotate" title="Rotate" onPointerDown={(e) => startLayerDrag(e, layer, 'rotate')} />
                          <div class="uv-svg-handle uv-svg-handle-resize" title="Resize" onPointerDown={(e) => startLayerDrag(e, layer, 'resize')} />
                        </>
                      </Show>
                    </div>
                  )}
                </For>

                <canvas ref={(el) => { guideCanvas = el; }} class="uv-editor-canvas-layer" style={{ zIndex: () => String(uvEditorStore.layers.length + 10), opacity: () => (uvEditorStore.showGuides ? '1' : '0') }} />
                <div ref={(el) => { snapGuideX = el; }} class="uv-snap-guide-x" style={{ zIndex: () => String(uvEditorStore.layers.length + 12) }} />
                <div ref={(el) => { snapGuideY = el; }} class="uv-snap-guide-y" style={{ zIndex: () => String(uvEditorStore.layers.length + 12) }} />
              </div>
            </div>

            <div class="uv-editor-sidebar">
              <div class="uv-editor-section">
                <div class="uv-editor-section-title">{() => `Zones (${uvEditorStore.zones.length})`}</div>
                <div class="uv-editor-island-list" style={{ maxHeight: '132px' }}>
                  <For each={() => uvEditorStore.zones} key={(z) => z.id}>
                    {(z) => (
                      <button
                        type="button"
                        class={() => `uv-editor-island-item ${z.id === uvEditorStore.activeZoneId ? 'active' : ''}`}
                        onClick={() => uvEditorStore.setActiveZoneId(z.id)}
                        onPointerEnter={() => uvEditorStore.setHoveredZoneId(z.id)}
                        onPointerLeave={() => uvEditorStore.setHoveredZoneId((prev) => (prev === z.id ? null : prev))}
                      >
                        <span class="uv-editor-island-dot" style={{ background: () => z.color }} />
                        <span class="uv-editor-island-name">{z.label}</span>
                      </button>
                    )}
                  </For>
                </div>
              </div>

              <div class="uv-editor-section">
                <div class="uv-editor-section-title">Pattern Builder &amp; Infographics</div>
                <input ref={(el) => { fileInput = el; }} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={handleUploadGraphic} />
                <div class="uv-editor-btn-row">
                  <button type="button" class="uv-editor-primary-btn" onClick={() => generatePatternLayer('zone')} disabled={() => !getActiveZone()}>
                    {() => `Generate ${getActiveZone()?.label ?? 'Zone'}`}
                  </button>
                  <button type="button" class="uv-editor-secondary-btn" onClick={() => generatePatternLayer('full')}>Full UV Area</button>
                </div>
                <button type="button" class="uv-editor-ghost-btn" onClick={() => fileInput?.click()}>+ Upload Infographic / Image (SVG/PNG)</button>

                <div class="pattern-gen-panel" style={{ marginTop: '6px' }}>
                  <label class="pattern-gen-field" style={{ gridColumn: '1 / -1' }}>
                    <span class="pattern-gen-label">Preset</span>
                    <select class="pattern-gen-select" onChange={(e) => {
                      if (!(e.target instanceof HTMLSelectElement)) return;
                      const preset = STUDIO_PRESETS.find((p) => p.id === e.target.value);
                      if (!preset) return;
                      const g = uvEditorStore.genConfig;
                      regenerateSelectedPattern({ ...g, ...preset.patch, colors: { ...g.colors, ...(preset.patch.colors ?? {}) }, frame: { ...g.frame, ...(preset.patch.frame ?? {}) } });
                    }}>
                      <option value="">Choose Preset…</option>
                      <For each={() => STUDIO_PRESETS} key={(p) => p.id}>
                        {(p) => <option value={p.id}>{`${p.name} (${p.tag})`}</option>}
                      </For>
                    </select>
                  </label>
                  <label class="pattern-gen-field">
                    <span class="pattern-gen-label">Engine</span>
                    <select class="pattern-gen-select" value={() => uvEditorStore.genConfig.engine} onChange={(e) => { if (e.target instanceof HTMLSelectElement) regenerateSelectedPattern({ ...uvEditorStore.genConfig, engine: e.target.value as EngineId }); }}>
                      <For each={() => ENGINE_CATALOG} key={(eng) => eng.id}>
                        {(eng) => <option value={eng.id}>{eng.name}</option>}
                      </For>
                    </select>
                  </label>
                  <label class="pattern-gen-field">
                    <span class="pattern-gen-label">Mode</span>
                    <select class="pattern-gen-select" value={() => uvEditorStore.genConfig.mode} onChange={(e) => { if (e.target instanceof HTMLSelectElement) regenerateSelectedPattern({ ...uvEditorStore.genConfig, mode: e.target.value as GeneratorMode }); }}>
                      <option value="swatch">Seamless Swatch</option>
                      <option value="framed">Framed Split</option>
                    </select>
                  </label>
                  <label class="pattern-gen-field">
                    <span class="pattern-gen-label">Rhythm</span>
                    <select class="pattern-gen-select" value={() => uvEditorStore.genConfig.rhythm} onChange={(e) => { if (e.target instanceof HTMLSelectElement) regenerateSelectedPattern({ ...uvEditorStore.genConfig, rhythm: e.target.value as RhythmProfile }); }}>
                      <option value="uniform">Uniform</option>
                      <option value="taper">Taper</option>
                      <option value="cadence">Cadence</option>
                      <option value="cascade">Cascade</option>
                    </select>
                  </label>
                  <label class="pattern-gen-field">
                    <span class="pattern-gen-label">Symmetry</span>
                    <select class="pattern-gen-select" value={() => uvEditorStore.genConfig.symmetry} onChange={(e) => { if (e.target instanceof HTMLSelectElement) regenerateSelectedPattern({ ...uvEditorStore.genConfig, symmetry: e.target.value as SymmetryMode }); }}>
                      <option value="seamless">Seamless</option>
                      <option value="axis-mirror">Axis Mirror</option>
                      <option value="quad-mirror">Quad Mirror</option>
                      <option value="glide-shift">Glide Shift</option>
                    </select>
                  </label>
                  <label class="pattern-gen-field" style={{ gridColumn: '1 / -1' }}>
                    <span class="pattern-gen-label">Slope Angle</span>
                    <select class="pattern-gen-select" value={() => uvEditorStore.genConfig.slopeId} onChange={(e) => { if (e.target instanceof HTMLSelectElement) regenerateSelectedPattern({ ...uvEditorStore.genConfig, slopeId: e.target.value }); }}>
                      <For each={() => LATTICE_SLOPES} key={(s) => s.id}>
                        {(s) => <option value={s.id}>{`${s.label} (${s.angleDeg}°)`}</option>}
                      </For>
                    </select>
                  </label>
                  <label class="pattern-gen-field">
                    <span class="pattern-gen-label">{() => `Density: ${uvEditorStore.genConfig.density}`}</span>
                    <input class="pattern-gen-range" type="range" min="3" max="16" step="1" value={() => String(uvEditorStore.genConfig.density)} onInput={(e) => { if (e.target instanceof HTMLInputElement) regenerateSelectedPattern({ ...uvEditorStore.genConfig, density: Number(e.target.value) }); }} />
                  </label>
                  <label class="pattern-gen-field">
                    <span class="pattern-gen-label">{() => `Fill: ${Math.round(uvEditorStore.genConfig.fillRatio * 100)}%`}</span>
                    <input class="pattern-gen-range" type="range" min="0.18" max="0.92" step="0.02" value={() => String(uvEditorStore.genConfig.fillRatio)} onInput={(e) => { if (e.target instanceof HTMLInputElement) regenerateSelectedPattern({ ...uvEditorStore.genConfig, fillRatio: Number(e.target.value) }); }} />
                  </label>
                  <label class="pattern-gen-field">
                    <span class="pattern-gen-label">{() => `Wave: ${uvEditorStore.genConfig.waveBend}%`}</span>
                    <input class="pattern-gen-range" type="range" min="0" max="100" step="2" value={() => String(uvEditorStore.genConfig.waveBend)} onInput={(e) => { if (e.target instanceof HTMLInputElement) regenerateSelectedPattern({ ...uvEditorStore.genConfig, waveBend: Number(e.target.value) }); }} />
                  </label>
                  <label class="pattern-gen-field">
                    <span class="pattern-gen-label">{() => `Tone: ${uvEditorStore.genConfig.tonalStrength}%`}</span>
                    <input class="pattern-gen-range" type="range" min="0" max="100" step="2" value={() => String(uvEditorStore.genConfig.tonalStrength)} onInput={(e) => { if (e.target instanceof HTMLInputElement) regenerateSelectedPattern({ ...uvEditorStore.genConfig, tonalShading: Number(e.target.value) > 0, tonalStrength: Number(e.target.value) }); }} />
                  </label>
                  <div class="pattern-gen-palettes">
                    <For each={() => CURATED_PALETTES.slice(0, 5)} key={(p) => p.id}>
                      {(pal) => (
                        <button
                          type="button"
                          title={pal.name}
                          class={() => `pattern-gen-palette-btn ${uvEditorStore.genConfig.colors.base.toLowerCase() === pal.base.toLowerCase() && uvEditorStore.genConfig.colors.primary.toLowerCase() === pal.primary.toLowerCase() ? 'active' : ''}`}
                          onClick={() => regenerateSelectedPattern({ ...uvEditorStore.genConfig, colors: { base: pal.base, primary: pal.primary, accent: pal.accent } })}
                          style={{ background: `linear-gradient(110deg, ${pal.base} 0 38%, ${pal.primary} 38% 76%, ${pal.accent} 76% 100%)` }}
                        />
                      )}
                    </For>
                  </div>
                  <div class="pattern-gen-footer">
                    <input class="pattern-gen-color" type="color" value={() => uvEditorStore.genConfig.colors.base} onInput={(e) => { if (e.target instanceof HTMLInputElement) regenerateSelectedPattern({ ...uvEditorStore.genConfig, colors: { ...uvEditorStore.genConfig.colors, base: e.target.value } }); }} />
                    <input class="pattern-gen-color" type="color" value={() => uvEditorStore.genConfig.colors.primary} onInput={(e) => { if (e.target instanceof HTMLInputElement) regenerateSelectedPattern({ ...uvEditorStore.genConfig, colors: { ...uvEditorStore.genConfig.colors, primary: e.target.value } }); }} />
                    <input class="pattern-gen-color" type="color" value={() => uvEditorStore.genConfig.colors.accent} onInput={(e) => { if (e.target instanceof HTMLInputElement) regenerateSelectedPattern({ ...uvEditorStore.genConfig, colors: { ...uvEditorStore.genConfig.colors, accent: e.target.value } }); }} />
                    <button type="button" class="pattern-gen-seed-btn" onClick={() => regenerateSelectedPattern({ ...uvEditorStore.genConfig, seed: Math.floor(Math.random() * 99999) + 1 })}>Roll Seed</button>
                  </div>
                </div>
              </div>

              <div class="uv-editor-section">
                <div class="uv-editor-section-title">{() => `SVG Layers (${uvEditorStore.layers.length})`}</div>
                <Show when={() => uvEditorStore.layers.length > 0} fallback={() => <p class="uv-editor-subtitle" style={{ margin: '0' }}>No layers yet. Generate a pattern or upload an infographic.</p>}>
                  <div class="uv-editor-island-list" style={{ maxHeight: '130px' }}>
                    <For each={() => [...uvEditorStore.layers].reverse()} key={(l) => l.id}>
                      {(layer) => (
                        <div class={() => `uv-editor-island-item ${layer.id === uvEditorStore.selectedLayerId ? 'active' : ''}`} onClick={() => uvEditorStore.setSelectedLayerId(layer.id)}>
                          <span class="uv-editor-island-name" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{layer.name}</span>
                          <button type="button" class="uv-editor-icon-btn" title="Duplicate Layer" onClick={(e) => { e.stopPropagation(); cloneLayer(layer.id); }}>⧉</button>
                          <button type="button" class="uv-editor-icon-btn" title="Bring Forward" onClick={(e) => { e.stopPropagation(); moveLayerOrder(layer.id, 1); }}>↑</button>
                          <button type="button" class="uv-editor-icon-btn" title="Send Backward" onClick={(e) => { e.stopPropagation(); moveLayerOrder(layer.id, -1); }}>↓</button>
                          <button type="button" class="uv-editor-icon-btn danger" title="Delete" onClick={(e) => { e.stopPropagation(); deleteLayer(layer.id); }}>×</button>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>

                <Show when={() => getSelectedLayer() !== null}>
                  <>
                    <div class="uv-editor-btn-row" style={{ marginTop: '6px' }}>
                      <button type="button" class="uv-editor-chip" onClick={() => { const s = getSelectedLayer(); if (s) cloneLayer(s.id); }}>Clone</button>
                      <button type="button" class={() => `uv-editor-chip ${getSelectedLayer()?.flipX ? 'active' : ''}`} onClick={() => { const s = getSelectedLayer(); if (s) updateSelectedLayer({ flipX: !s.flipX }); }}>Flip H</button>
                      <button type="button" class={() => `uv-editor-chip ${getSelectedLayer()?.flipY ? 'active' : ''}`} onClick={() => { const s = getSelectedLayer(); if (s) updateSelectedLayer({ flipY: !s.flipY }); }}>Flip V</button>
                    </div>
                    <div class="uv-editor-btn-row">
                      <button type="button" class="uv-editor-chip" disabled={() => !getActiveZone()} onClick={() => {
                        const z = getActiveZone();
                        if (z) updateSelectedLayer({ x: z.uMin, y: 1 - z.vMax, width: z.uMax - z.uMin, height: z.vMax - z.vMin, rotation: 0 });
                      }}>Fit Zone</button>
                      <button type="button" class="uv-editor-chip" onClick={() => updateSelectedLayer({ x: 0, y: 0, width: 1, height: 1, rotation: 0 })}>Fill UV</button>
                    </div>
                    <label class="pattern-gen-field">
                      <span class="pattern-gen-label">{() => `Opacity: ${Math.round((getSelectedLayer()?.opacity ?? 1) * 100)}%`}</span>
                      <input class="pattern-gen-range" type="range" min="0.1" max="1" step="0.02" value={() => String(getSelectedLayer()?.opacity ?? 1)} onInput={(e) => { if (e.target instanceof HTMLInputElement) updateSelectedLayer({ opacity: Number(e.target.value) }); }} />
                    </label>
                  </>
                </Show>
              </div>

              <div class="uv-editor-footer">
                <button type="button" class="uv-editor-secondary-btn" disabled={() => uvEditorStore.layers.length === 0} onClick={() => { uvEditorStore.setSelectedLayerId(null); commitLayers([]); }}>
                  Clear All Layers
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Show>
  );
};
