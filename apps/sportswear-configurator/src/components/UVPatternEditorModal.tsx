import React, { useEffect, useRef, useState, useCallback } from 'react';
import { observer } from 'mobx-react-lite';
import {
  buildPatternSVG,
  CURATED_PALETTES,
  DEFAULT_PATTERN_CONFIG,
  ENGINE_CATALOG,
  LATTICE_SLOPES,
  STUDIO_PRESETS,
  svgToDataUrl,
  type EngineId,
  type GeneratorMode,
  type PatternConfig,
  type RhythmProfile,
  type SymmetryMode,
} from '@trikomi/core';
import {
  UVPatternGPUViewport,
  type UVIsland,
} from '@trikomi/core/sportswear';
import { useViewerPlugins } from '../hooks/useViewerPlugins';
import { useConfigStore } from '../store/ConfiguratorStore';

interface UVPatternEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export interface UnifiedSvgLayer {
  id: string;
  name: string;
  kind: 'pattern' | 'image';
  /** Data URL (PNG/JPG/WebP/SVG) used both for preview and unified SVG <image> export */
  dataUrl: string;
  /** Normalized UV coordinates in [0..1] space */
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

function getLayerCssTransform(rotation: number, flipX?: boolean, flipY?: boolean): string {
  const sx = flipX ? -1 : 1;
  const sy = flipY ? -1 : 1;
  return `rotate(${rotation}deg) scale(${sx}, ${sy})`;
}

const CANVAS_RES = 2048;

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
  top: {
    zones: Record<string, PatternZone>;
    meshZoneMap: Record<string, string>;
  };
  bottom: {
    zones: Record<string, PatternZone>;
    meshZoneMap: Record<string, string>;
  };
}

function zoneArea(z: PatternZone): number {
  return Math.max(0, z.uMax - z.uMin) * Math.max(0, z.vMax - z.vMin);
}

function hitTestZone(zones: PatternZone[], u: number, v: number): PatternZone | null {
  // Prefer smaller overlay zones (CUFF_*, WAISTBAND) over larger parent zones (SLEEVE_*, *_TORSO)
  const ordered = [...zones].sort((a, b) => zoneArea(a) - zoneArea(b));
  for (const z of ordered) {
    if (u >= z.uMin && u <= z.uMax && v >= z.vMin && v <= z.vMax) {
      return z;
    }
  }
  return null;
}

function meshBaseNameFromIslandId(islandId: string): string {
  return islandId.replace(/_\d+$/, '');
}

const ISLAND_COLORS = [
  '#2563eb',
  '#0891b2',
  '#7c3aed',
  '#db2777',
  '#ea580c',
  '#16a34a',
  '#ca8a04',
  '#4f46e5',
];

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Compiles all placed infographics, patterns, and images into ONE unified SVG document.
 */
function buildUnifiedSvgDocument(
  layers: UnifiedSvgLayer[],
  bgColor: string,
  size = CANVAS_RES,
  baseSvgDataUrl?: string | null
): string {
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`,
    `<rect x="0" y="0" width="${size}" height="${size}" fill="${escapeXmlAttr(bgColor)}" />`,
  ];

  if (baseSvgDataUrl) {
    parts.push(
      `<image href="${escapeXmlAttr(baseSvgDataUrl)}" x="0" y="0" width="${size}" height="${size}" preserveAspectRatio="none" />`
    );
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
    const hasTransform = Math.abs(layer.rotation) > 0.01 || sx !== 1 || sy !== 1;
    const transform = hasTransform
      ? ` transform="translate(${cx.toFixed(2)} ${cy.toFixed(2)}) rotate(${layer.rotation.toFixed(2)}) scale(${sx} ${sy}) translate(${(-cx).toFixed(2)} ${(-cy).toFixed(2)})"`
      : '';

    parts.push(
      `<image href="${escapeXmlAttr(layer.dataUrl)}" x="${px.toFixed(2)}" y="${py.toFixed(2)}" width="${pw.toFixed(2)}" height="${ph.toFixed(2)}" preserveAspectRatio="none" opacity="${opacity}"${transform} />`
    );
  }

  parts.push('</svg>');
  return parts.join('\n');
}

// Convert UV [0..1] into the GPU camera viewport [-0.03..1.03] percentage
const uvToPct = (val: number): number => ((val + 0.03) / 1.06) * 100;
const uvSpanPct = (val: number): number => (val / 1.06) * 100;

export const UVPatternEditorModal: React.FC<UVPatternEditorModalProps> = observer(
  ({ isOpen, onClose }) => {
    const { sportswearPlugin } = useViewerPlugins();
    const configStore = useConfigStore();
    const guideCanvasRef = useRef<HTMLCanvasElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const viewportRef = useRef<UVPatternGPUViewport | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const layerDomRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const snapGuideXRef = useRef<HTMLDivElement | null>(null);
    const snapGuideYRef = useRef<HTMLDivElement | null>(null);
    const liveSyncTimerRef = useRef<number | null>(null);

    const dragRef = useRef<{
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
    } | null>(null);

    const [islands, setIslands] = useState<UVIsland[]>([]);
    const [zones, setZones] = useState<PatternZone[]>([]);
    const [meshZoneMap, setMeshZoneMap] = useState<Record<string, string>>({});
    const [activeZoneId, setActiveZoneId] = useState<string | null>(null);
    const [hoveredZoneId, setHoveredZoneId] = useState<string | null>(null);
    const [showGuides, setShowGuides] = useState(true);
    const [snapEnabled, setSnapEnabled] = useState(true);
    const snapEnabledRef = useRef(true);
    snapEnabledRef.current = snapEnabled;
    const islandsRef = useRef<UVIsland[]>([]);
    islandsRef.current = islands;
    const [bgColor, setBgColor] = useState('#111827');
    const [baseSvgPreviewUrl, setBaseSvgPreviewUrl] = useState<string | null>(null);
    const [showBaseSvg, setShowBaseSvg] = useState(true);
    const [bgIsPattern, setBgIsPattern] = useState(false);
    const baseSvgUrlRef = useRef<string | null>(null);
    baseSvgUrlRef.current = showBaseSvg ? baseSvgPreviewUrl : null;
    const [zoom, setZoom] = useState(1);
    const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isPanning, setIsPanning] = useState(false);
    const panDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
    const spaceHeldRef = useRef(false);

    useEffect(() => {
      if (!isOpen) return;
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.code === 'Space') spaceHeldRef.current = true;
        if (e.key === 'Escape' && isFullscreen) setIsFullscreen(false);
      };
      const onKeyUp = (e: KeyboardEvent) => {
        if (e.code === 'Space') spaceHeldRef.current = false;
      };
      const onMove = (e: PointerEvent) => {
        const p = panDragRef.current;
        if (!p) return;
        setPan({ x: p.origX + (e.clientX - p.startX), y: p.origY + (e.clientY - p.startY) });
      };
      const onUp = () => {
        if (!panDragRef.current) return;
        panDragRef.current = null;
        setIsPanning(false);
      };
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      return () => {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };
    }, [isOpen, isFullscreen]);

    const resetView = useCallback(() => {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }, []);

    const canvasWrapRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      const el = canvasWrapRef.current;
      if (!isOpen || !el) return;
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        if (e.ctrlKey || !e.shiftKey) {
          const factor = e.deltaY < 0 ? 1.12 : 0.89;
          setZoom((z) => Math.max(0.6, Math.min(5, Number((z * factor).toFixed(3)))));
        } else {
          setPan((p) => ({ x: p.x - e.deltaY, y: p.y }));
        }
      };
      el.addEventListener('wheel', onWheel, { passive: false });
      return () => {
        el.removeEventListener('wheel', onWheel);
      };
    }, [isOpen]);

    const handleCanvasWrapPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button === 1 || (e.button === 0 && (e.altKey || spaceHeldRef.current))) {
        e.preventDefault();
        e.stopPropagation();
        panDragRef.current = { startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y };
        setIsPanning(true);
      }
    }, [pan]);

    const [layers, setLayers] = useState<UnifiedSvgLayer[]>([]);
    const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
    const layersRef = useRef<UnifiedSvgLayer[]>([]);
    layersRef.current = layers;

    const [genConfig, setGenConfig] = useState<PatternConfig>(() => ({
      ...DEFAULT_PATTERN_CONFIG,
      colors: { ...DEFAULT_PATTERN_CONFIG.colors },
      frame: { ...DEFAULT_PATTERN_CONFIG.frame },
    }));

    // Mount lightweight GPU outline-only guide viewport
    useEffect(() => {
      if (!isOpen || !guideCanvasRef.current) return;
      const canvas = guideCanvasRef.current;
      const vp = new UVPatternGPUViewport(canvas);
      viewportRef.current = vp;

      const updateSize = () => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          vp.setSize(rect.width, rect.height);
        }
      };
      updateSize();

      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(updateSize);
        ro.observe(canvas);
      }

      return () => {
        ro?.disconnect();
        vp.dispose();
        viewportRef.current = null;
      };
    }, [isOpen]);

    // Load canonical UV zones manifest once when modal opens (top or bottom matching active category)
    useEffect(() => {
      if (!isOpen) return;
      let cancelled = false;
      fetch(`${import.meta.env.BASE_URL}models/uv_zones_manifest.json`)
        .then((r) => r.json())
        .then((data: UVZonesManifest) => {
          if (cancelled) return;
          const side = configStore.garmentCategory === 'bottom' ? data.bottom : data.top;
          const list = Object.values(side.zones).filter((z) => z.id !== 'TRIMS');
          setZones(list);
          setMeshZoneMap(side.meshZoneMap || {});
          setActiveZoneId((prev) =>
            prev && list.some((z) => z.id === prev) ? prev : (list[0]?.id ?? null)
          );
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }, [isOpen, configStore.garmentCategory]);

    // Upload UV islands ONCE as GPU outline guides & show active design SVG underneath
    useEffect(() => {
      if (!isOpen || !sportswearPlugin) return;
      const extracted = sportswearPlugin.getUVIslands();
      setIslands(extracted);
      viewportRef.current?.setIslands(extracted, ISLAND_COLORS);
      viewportRef.current?.setWireframeVisible(showGuides);

      const svgText = sportswearPlugin.getActiveSvgText();
      setBaseSvgPreviewUrl(svgText ? svgToDataUrl(svgText) : null);
    }, [
      isOpen,
      sportswearPlugin,
      sportswearPlugin?.isLoading,
      sportswearPlugin?.t3dActivePresetId,
    ]);

    useEffect(() => {
      if (!isOpen) return;
      viewportRef.current?.setWireframeVisible(showGuides);
    }, [isOpen, showGuides]);

    useEffect(() => {
      if (!isOpen) return;
      const activeIds = new Set<string>();
      const hoveredIds = new Set<string>();
      for (const isl of islands) {
        const zId = meshZoneMap[meshBaseNameFromIslandId(isl.id)];
        if (activeZoneId && zId === activeZoneId) activeIds.add(isl.id);
        if (hoveredZoneId && zId === hoveredZoneId) hoveredIds.add(isl.id);
      }
      const activeZone = zones.find((z) => z.id === activeZoneId);
      viewportRef.current?.setZoneHighlight(activeIds, hoveredIds, activeZone?.color);
    }, [isOpen, islands, zones, meshZoneMap, activeZoneId, hoveredZoneId]);

    const syncUnifiedSvg = useCallback(
      (nextLayers: UnifiedSvgLayer[], nextBg: string = bgColor) => {
        if (!sportswearPlugin) return;
        if (liveSyncTimerRef.current !== null) {
          window.clearTimeout(liveSyncTimerRef.current);
          liveSyncTimerRef.current = null;
        }
        const svg = buildUnifiedSvgDocument(nextLayers, nextBg, CANVAS_RES, baseSvgUrlRef.current);
        sportswearPlugin.applyUnifiedSvg(svg);
      },
      [sportswearPlugin, bgColor]
    );

    const scheduleLiveSync = useCallback(
      (nextLayers: UnifiedSvgLayer[]) => {
        if (!sportswearPlugin || liveSyncTimerRef.current !== null) return;
        liveSyncTimerRef.current = window.setTimeout(() => {
          liveSyncTimerRef.current = null;
          const svg = buildUnifiedSvgDocument(layersRef.current, bgColor, CANVAS_RES, baseSvgUrlRef.current);
          sportswearPlugin.applyUnifiedSvg(svg);
        }, 120);
      },
      [sportswearPlugin, bgColor]
    );

    useEffect(() => {
      return () => {
        if (liveSyncTimerRef.current !== null) {
          window.clearTimeout(liveSyncTimerRef.current);
          liveSyncTimerRef.current = null;
        }
      };
    }, []);

    const commitLayers = useCallback(
      (nextLayers: UnifiedSvgLayer[], nextBg: string = bgColor) => {
        layersRef.current = nextLayers;
        setLayers(nextLayers);
        syncUnifiedSvg(nextLayers, nextBg);
      },
      [syncUnifiedSvg, bgColor]
    );

    const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      // Clicked empty area: pick clickable zone underneath (smallest zone wins)
      const vp = viewportRef.current;
      if (!vp) return;
      const uv = vp.screenToUV(e.clientX, e.clientY);
      if (!uv) return;
      const hit = hitTestZone(zones, uv.u, uv.v);
      setSelectedLayerId(null);
      setActiveZoneId(hit ? hit.id : null);
    };

    const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (dragRef.current) return;
      const vp = viewportRef.current;
      if (!vp) return;
      const uv = vp.screenToUV(e.clientX, e.clientY);
      if (!uv) return;
      const hit = hitTestZone(zones, uv.u, uv.v);
      const nextId = hit ? hit.id : null;
      setHoveredZoneId((prev) => (prev === nextId ? prev : nextId));
    };

    const startLayerDrag = (
      e: React.PointerEvent,
      layer: UnifiedSvgLayer,
      mode: 'move' | 'resize' | 'rotate'
    ) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const current = layersRef.current.find((l) => l.id === layer.id) ?? layer;
      setSelectedLayerId(current.id);

      const cx = rect.left + ((current.x + current.width * 0.5 + 0.03) / 1.06) * rect.width;
      const cy = rect.top + ((current.y + current.height * 0.5 + 0.03) / 1.06) * rect.height;

      dragRef.current = {
        mode,
        layerId: current.id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: current.x,
        origY: current.y,
        origW: current.width,
        origH: current.height,
        origRot: current.rotation,
        centerClientX: cx,
        centerClientY: cy,
        startAngle: Math.atan2(e.clientY - cy, e.clientX - cx),
        stageW: rect.width,
        stageH: rect.height,
      };
    };

    useEffect(() => {
      const onWindowPointerMove = (e: PointerEvent) => {
        const d = dragRef.current;
        if (!d) return;
        e.preventDefault();
        const dom = layerDomRefs.current[d.layerId];
        const idx = layersRef.current.findIndex((l) => l.id === d.layerId);
        if (idx === -1) return;

        const target = layersRef.current[idx];
        const du = ((e.clientX - d.startClientX) / Math.max(1, d.stageW)) * 1.06;
        const dv = ((e.clientY - d.startClientY) / Math.max(1, d.stageH)) * 1.06;

        let nextX = d.origX;
        let nextY = d.origY;
        let nextW = d.origW;
        let nextH = d.origH;
        let nextRot = d.origRot;

        const hideSnapGuides = () => {
          if (snapGuideXRef.current) snapGuideXRef.current.style.display = 'none';
          if (snapGuideYRef.current) snapGuideYRef.current.style.display = 'none';
        };

        if (d.mode === 'move') {
          nextX = d.origX + du;
          nextY = d.origY + dv;

          if (snapEnabledRef.current && !e.altKey) {
            const findBestSnap = (mine: number[], targets: number[], threshold = 0.012) => {
              let bestDiff = threshold;
              let snappedLine: number | null = null;
              for (const m of mine) {
                for (const t of targets) {
                  const diff = t - m;
                  if (Math.abs(diff) < Math.abs(bestDiff)) {
                    bestDiff = diff;
                    snappedLine = t;
                  }
                }
              }
              return snappedLine === null ? null : { diff: bestDiff, line: snappedLine };
            };

            const snapXs: number[] = [0, 0.5, 1];
            const snapYs: number[] = [0, 0.5, 1];
            for (const isl of islandsRef.current) {
              snapXs.push(isl.bounds.minU, isl.bounds.centerU, isl.bounds.maxU);
              snapYs.push(isl.bounds.minV, isl.bounds.centerV, isl.bounds.maxV);
            }
            for (const other of layersRef.current) {
              if (other.id === d.layerId) continue;
              snapXs.push(other.x, other.x + other.width * 0.5, other.x + other.width);
              snapYs.push(other.y, other.y + other.height * 0.5, other.y + other.height);
            }

            const snapX = findBestSnap([nextX, nextX + nextW * 0.5, nextX + nextW], snapXs);
            if (snapX) {
              nextX += snapX.diff;
              if (snapGuideXRef.current) {
                snapGuideXRef.current.style.left = `${uvToPct(snapX.line)}%`;
                snapGuideXRef.current.style.display = 'block';
              }
            } else if (snapGuideXRef.current) {
              snapGuideXRef.current.style.display = 'none';
            }

            const snapY = findBestSnap([nextY, nextY + nextH * 0.5, nextY + nextH], snapYs);
            if (snapY) {
              nextY += snapY.diff;
              if (snapGuideYRef.current) {
                snapGuideYRef.current.style.top = `${uvToPct(snapY.line)}%`;
                snapGuideYRef.current.style.display = 'block';
              }
            } else if (snapGuideYRef.current) {
              snapGuideYRef.current.style.display = 'none';
            }
          } else {
            hideSnapGuides();
          }
        } else if (d.mode === 'resize') {
          hideSnapGuides();
          const rad = (-d.origRot * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const sx = target.flipX ? -1 : 1;
          const sy = target.flipY ? -1 : 1;
          const localDu = (du * cos - dv * sin) * sx;
          const localDv = (du * sin + dv * cos) * sy;
          nextW = Math.max(0.03, d.origW + localDu);
          nextH = Math.max(0.03, d.origH + localDv);
        } else if (d.mode === 'rotate') {
          hideSnapGuides();
          const angle = Math.atan2(e.clientY - d.centerClientY, e.clientX - d.centerClientX);
          nextRot = d.origRot + ((angle - d.startAngle) * 180) / Math.PI;
        }

        if (dom) {
          dom.style.left = `${uvToPct(nextX)}%`;
          dom.style.top = `${uvToPct(nextY)}%`;
          dom.style.width = `${uvSpanPct(nextW)}%`;
          dom.style.height = `${uvSpanPct(nextH)}%`;
          dom.style.transform = getLayerCssTransform(nextRot, target.flipX, target.flipY);
        }

        const copy = [...layersRef.current];
        copy[idx] = {
          ...target,
          x: nextX,
          y: nextY,
          width: nextW,
          height: nextH,
          rotation: nextRot,
        };
        layersRef.current = copy;
        scheduleLiveSync(copy);
      };

      const onWindowPointerUp = () => {
        if (!dragRef.current) return;
        dragRef.current = null;
        if (snapGuideXRef.current) snapGuideXRef.current.style.display = 'none';
        if (snapGuideYRef.current) snapGuideYRef.current.style.display = 'none';
        commitLayers([...layersRef.current]);
      };

      window.addEventListener('pointermove', onWindowPointerMove);
      window.addEventListener('pointerup', onWindowPointerUp);
      window.addEventListener('pointercancel', onWindowPointerUp);
      return () => {
        window.removeEventListener('pointermove', onWindowPointerMove);
        window.removeEventListener('pointerup', onWindowPointerUp);
        window.removeEventListener('pointercancel', onWindowPointerUp);
      };
    }, [commitLayers, scheduleLiveSync]);

    const generatePatternLayer = (target: 'zone' | 'full', config: PatternConfig = genConfig) => {
      const svgMarkup = buildPatternSVG(config, `svg-${Date.now()}-`);
      const dataUrl = svgToDataUrl(svgMarkup);

      if (target === 'full') {
        setBaseSvgPreviewUrl(dataUrl);
        setShowBaseSvg(true);
        setBgIsPattern(true);
        setSelectedLayerId(null);
        baseSvgUrlRef.current = dataUrl;
        syncUnifiedSvg(layersRef.current, bgColor);
        return;
      }

      const z = zones.find((item) => item.id === activeZoneId);
      if (!z) return;
      const x = z.uMin;
      const y = 1 - z.vMax;
      const width = z.uMax - z.uMin;
      const height = z.vMax - z.vMin;
      const name = `${z.label} · ${config.engine}`;

      const newLayer: UnifiedSvgLayer = {
        id: `layer-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        name,
        kind: 'pattern',
        dataUrl,
        x,
        y,
        width,
        height,
        rotation: 0,
        opacity: 1,
        patternConfig: {
          ...config,
          colors: { ...config.colors },
          frame: { ...config.frame },
        },
      };

      const next = [...layersRef.current, newLayer];
      setSelectedLayerId(newLayer.id);
      commitLayers(next);
    };

    const handleUploadGraphic = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = typeof ev.target?.result === 'string' ? ev.target.result : '';
        if (!dataUrl) return;

        const z = zones.find((item) => item.id === activeZoneId);
        const x = z ? z.uMin : 0.25;
        const y = z ? 1 - z.vMax : 0.25;
        const width = z ? z.uMax - z.uMin : 0.5;
        const height = z ? z.vMax - z.vMin : 0.5;

        const newLayer: UnifiedSvgLayer = {
          id: `layer-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          name: file.name,
          kind: 'image',
          dataUrl,
          x,
          y,
          width,
          height,
          rotation: 0,
          opacity: 1,
        };
        setSelectedLayerId(newLayer.id);
        commitLayers([...layersRef.current, newLayer]);
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    };

    const updateSelectedLayer = (patch: Partial<UnifiedSvgLayer>) => {
      if (!selectedLayerId) return;
      const next = layersRef.current.map((l) =>
        l.id === selectedLayerId ? { ...l, ...patch } : l
      );
      commitLayers(next);
    };

    const regenerateSelectedPattern = (nextCfg: PatternConfig) => {
      setGenConfig(nextCfg);
      const sel = layersRef.current.find((l) => l.id === selectedLayerId);
      if (sel && sel.kind === 'pattern') {
        const dataUrl = svgToDataUrl(buildPatternSVG(nextCfg, `svg-${Date.now()}-`));
        updateSelectedLayer({
          dataUrl,
          patternConfig: {
            ...nextCfg,
            colors: { ...nextCfg.colors },
            frame: { ...nextCfg.frame },
          },
        });
      } else if (!sel && bgIsPattern && showBaseSvg) {
        const dataUrl = svgToDataUrl(buildPatternSVG(nextCfg, `svg-${Date.now()}-`));
        setBaseSvgPreviewUrl(dataUrl);
        baseSvgUrlRef.current = dataUrl;
        syncUnifiedSvg(layersRef.current, bgColor);
      }
    };

    const moveLayerOrder = (id: string, dir: -1 | 1) => {
      const idx = layersRef.current.findIndex((l) => l.id === id);
      const targetIdx = idx + dir;
      if (idx === -1 || targetIdx < 0 || targetIdx >= layersRef.current.length) return;
      const copy = [...layersRef.current];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      commitLayers(copy);
    };

    const cloneLayer = (id: string) => {
      const src = layersRef.current.find((l) => l.id === id);
      if (!src) return;
      const cloned: UnifiedSvgLayer = {
        ...src,
        id: `layer-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        name: `${src.name} (Copy)`,
        x: Math.min(0.95, src.x + 0.03),
        y: Math.min(0.95, src.y + 0.03),
        patternConfig: src.patternConfig
          ? {
              ...src.patternConfig,
              colors: { ...src.patternConfig.colors },
              frame: { ...src.patternConfig.frame },
            }
          : undefined,
      };
      setSelectedLayerId(cloned.id);
      commitLayers([...layersRef.current, cloned]);
    };

    const deleteLayer = (id: string) => {
      const next = layersRef.current.filter((l) => l.id !== id);
      if (selectedLayerId === id) setSelectedLayerId(null);
      commitLayers(next);
    };

    const handleDownloadSvg = () => {
      const svg = buildUnifiedSvgDocument(layersRef.current, bgColor, CANVAS_RES, baseSvgUrlRef.current);
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'trikomi-custom-garment.svg';
      a.click();
      URL.revokeObjectURL(url);
    };

    if (!isOpen) return null;

    const selectedLayer = layers.find((l) => l.id === selectedLayerId) ?? null;
    const activeZone = zones.find((z) => z.id === activeZoneId) ?? null;

    return (
      <div className={`uv-split-dock ${isFullscreen ? 'uv-fullscreen' : ''}`}>
        <div className="uv-editor-modal uv-split-panel">
          <div className="uv-editor-header">
            <div>
              <h2 className="uv-editor-title">2D SVG Pattern Studio</h2>
              <p className="uv-editor-subtitle">
                Wheel to zoom · Middle / Alt+drag to pan · Click any zone to highlight its UVs.
              </p>
            </div>
            <div className="uv-editor-header-actions">
              <div className="uv-zoom-controls">
                <button
                  type="button"
                  className="uv-editor-secondary-btn"
                  title="Zoom out"
                  onClick={() => setZoom((z) => Math.max(0.6, Number((z / 1.2).toFixed(3))))}
                >
                  −
                </button>
                <button
                  type="button"
                  className="uv-editor-secondary-btn"
                  title="Reset zoom & pan"
                  onClick={resetView}
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  className="uv-editor-secondary-btn"
                  title="Zoom in"
                  onClick={() => setZoom((z) => Math.min(5, Number((z * 1.2).toFixed(3))))}
                >
                  +
                </button>
              </div>
              <button
                type="button"
                className="uv-editor-secondary-btn"
                title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen'}
                onClick={() => setIsFullscreen((f) => !f)}
              >
                {isFullscreen ? 'Exit Full' : 'Fullscreen'}
              </button>
              <label className="uv-editor-toggle" title="Canvas background color">
                BG
                <input
                  type="color"
                  className="pattern-gen-color"
                  value={bgColor}
                  onChange={(e) => {
                    const nextBg = e.target.value;
                    setBgColor(nextBg);
                    syncUnifiedSvg(layersRef.current, nextBg);
                  }}
                />
              </label>
              <label className="uv-editor-toggle" title="Toggle base garment SVG">
                <input
                  type="checkbox"
                  checked={showBaseSvg}
                  onChange={(e) => {
                    const nextShow = e.target.checked;
                    setShowBaseSvg(nextShow);
                    baseSvgUrlRef.current = nextShow ? baseSvgPreviewUrl : null;
                    syncUnifiedSvg(layersRef.current, bgColor);
                  }}
                />
                Base SVG
              </label>
              <label className="uv-editor-toggle" title="Hold Alt while dragging to bypass">
                <input
                  type="checkbox"
                  checked={snapEnabled}
                  onChange={(e) => setSnapEnabled(e.target.checked)}
                />
                Snap
              </label>
              <label className="uv-editor-toggle">
                <input
                  type="checkbox"
                  checked={showGuides}
                  onChange={(e) => setShowGuides(e.target.checked)}
                />
                UV Guides
              </label>
              <button type="button" className="uv-editor-secondary-btn" onClick={handleDownloadSvg}>
                Export SVG
              </button>
              <button type="button" className="uv-editor-close-btn" onClick={onClose}>
                Done
              </button>
            </div>
          </div>

          <div className="uv-editor-body">
            {/* Left: Single SVG Composition Stage with GPU Outline Guides Underneath */}
            <div
              ref={canvasWrapRef}
              className={`uv-editor-canvas-wrap ${isPanning ? 'is-panning' : ''}`}
              onPointerDownCapture={handleCanvasWrapPointerDown}
              onDoubleClick={resetView}
            >
              <div
                ref={stageRef}
                className="uv-editor-canvas-stack uv-svg-stage"
                style={{
                  backgroundColor: bgColor,
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center',
                }}
                onPointerDown={handleStagePointerDown}
                onPointerMove={handleStagePointerMove}
                onPointerLeave={() => setHoveredZoneId(null)}
              >
                {/* Layer -1: Active garment design SVG aligned to exact UV [0..1] viewport */}
                {showBaseSvg && baseSvgPreviewUrl && (
                  <img
                    src={baseSvgPreviewUrl}
                    alt="Active garment design"
                    draggable={false}
                    style={{
                      position: 'absolute',
                      left: `${uvToPct(0)}%`,
                      top: `${uvToPct(0)}%`,
                      width: `${uvSpanPct(1)}%`,
                      height: `${uvSpanPct(1)}%`,
                      objectFit: 'fill',
                      pointerEvents: 'none',
                      zIndex: 0,
                      opacity: 0.92,
                    }}
                  />
                )}

                {/* Layer 0: Free-form CSS-composited SVG / image layers (60-120fps move/resize/rotate) */}
                {layers.map((layer, idx) => {
                  const isSel = layer.id === selectedLayerId;
                  return (
                    <div
                      key={layer.id}
                      ref={(el) => {
                        layerDomRefs.current[layer.id] = el;
                      }}
                      className={`uv-svg-layer ${isSel ? 'selected' : ''}`}
                      style={{
                        left: `${uvToPct(layer.x)}%`,
                        top: `${uvToPct(layer.y)}%`,
                        width: `${uvSpanPct(layer.width)}%`,
                        height: `${uvSpanPct(layer.height)}%`,
                        transform: getLayerCssTransform(layer.rotation, layer.flipX, layer.flipY),
                        opacity: layer.opacity,
                        zIndex: idx + 1,
                      }}
                      onPointerDown={(e) => startLayerDrag(e, layer, 'move')}
                    >
                      <img
                        src={layer.dataUrl}
                        alt={layer.name}
                        draggable={false}
                        className="uv-svg-layer-img"
                      />
                      {isSel && (
                        <>
                          <div
                            className="uv-svg-handle uv-svg-handle-rotate"
                            title="Rotate"
                            onPointerDown={(e) => startLayerDrag(e, layer, 'rotate')}
                          />
                          <div
                            className="uv-svg-handle uv-svg-handle-resize"
                            title="Resize"
                            onPointerDown={(e) => startLayerDrag(e, layer, 'resize')}
                          />
                        </>
                      )}
                    </div>
                  );
                })}

                {/* Layer 1: Lightweight GPU UV Island Outline Guides (pointer-events: none) */}
                <canvas
                  ref={guideCanvasRef}
                  className="uv-editor-canvas-layer"
                  style={{ zIndex: layers.length + 10, opacity: showGuides ? 1 : 0 }}
                />

                {/* Live magnetic snap guide lines (updated directly via DOM refs) */}
                <div
                  ref={snapGuideXRef}
                  className="uv-snap-guide-x"
                  style={{ zIndex: layers.length + 12 }}
                />
                <div
                  ref={snapGuideYRef}
                  className="uv-snap-guide-y"
                  style={{ zIndex: layers.length + 12 }}
                />

                {/* Visual zone outlines (pointerEvents: none so layers stay draggable; stage click picks zones via hitTestZone) */}
                {showGuides &&
                  [...zones]
                    .sort((a, b) => zoneArea(b) - zoneArea(a))
                    .map((z, idx) => {
                      const isAct = z.id === activeZoneId;
                      const isHov = z.id === hoveredZoneId;
                      return (
                        <div
                          key={z.id}
                          style={{
                            position: 'absolute',
                            left: `${uvToPct(z.uMin)}%`,
                            top: `${uvToPct(1 - z.vMax)}%`,
                            width: `${uvSpanPct(z.uMax - z.uMin)}%`,
                            height: `${uvSpanPct(z.vMax - z.vMin)}%`,
                            border: isAct
                              ? `2px solid ${z.color}`
                              : isHov
                                ? `1.5px solid ${z.color}`
                                : `1px dashed ${z.color}66`,
                            background: isAct ? `${z.color}18` : 'transparent',
                            boxSizing: 'border-box',
                            pointerEvents: 'none',
                            zIndex: layers.length + 11 + idx,
                          }}
                        />
                      );
                    })}
              </div>
            </div>

            {/* Right: Inspector */}
            <div className="uv-editor-sidebar">
              <div className="uv-editor-section">
                <div className="uv-editor-section-title">
                  Zones ({zones.length})
                </div>
                <div className="uv-editor-island-list">
                  {zones.map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      className={`uv-editor-island-item ${z.id === activeZoneId ? 'active' : ''}`}
                      onClick={() => setActiveZoneId((prev) => (prev === z.id ? null : z.id))}
                      onPointerEnter={() => setHoveredZoneId(z.id)}
                      onPointerLeave={() => setHoveredZoneId((prev) => (prev === z.id ? null : prev))}
                    >
                      <span
                        className="uv-editor-island-dot"
                        style={{ background: z.color }}
                      />
                      <span className="uv-editor-island-name">{z.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="uv-editor-section">
                <div className="uv-editor-section-title">Pattern Builder &amp; Infographics</div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  hidden
                  onChange={handleUploadGraphic}
                />
                <div className="uv-editor-btn-row">
                  <button
                    type="button"
                    className="uv-editor-primary-btn"
                    title={activeZone ? `Generate pattern for ${activeZone.label}` : 'Select a zone first'}
                    onClick={() => generatePatternLayer('zone')}
                    disabled={!activeZone}
                  >
                    Generate {activeZone ? activeZone.label : 'Zone'}
                  </button>
                  <button
                    type="button"
                    className="uv-editor-secondary-btn"
                    title="Replace base SVG with a full-canvas background pattern"
                    onClick={() => generatePatternLayer('full')}
                  >
                    Full BG
                  </button>
                </div>
                <button
                  type="button"
                  className="uv-editor-ghost-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  + Upload Infographic / Image (SVG/PNG)
                </button>

                {(() => {
                  const canEditPattern = Boolean(
                    (selectedLayer && selectedLayer.kind === 'pattern') ||
                    (!selectedLayer && bgIsPattern && showBaseSvg)
                  );
                  return (
                    <fieldset
                      disabled={!canEditPattern}
                      title={canEditPattern ? undefined : 'Select a pattern layer or click Full BG first'}
                      style={{
                        border: 'none',
                        padding: 0,
                        margin: 0,
                        minWidth: 0,
                        opacity: canEditPattern ? 1 : 0.45,
                        cursor: canEditPattern ? 'auto' : 'not-allowed',
                      }}
                    >
                      <div className="pattern-gen-panel" style={{ marginTop: 6 }}>
                  <label className="pattern-gen-field" style={{ gridColumn: '1 / -1' }}>
                    <span className="pattern-gen-label">Preset</span>
                    <select
                      className="pattern-gen-select"
                      defaultValue=""
                      onChange={(e) => {
                        const preset = STUDIO_PRESETS.find((p) => p.id === e.target.value);
                        if (!preset) return;
                        regenerateSelectedPattern({
                          ...genConfig,
                          ...preset.patch,
                          colors: { ...genConfig.colors, ...(preset.patch.colors ?? {}) },
                          frame: { ...genConfig.frame, ...(preset.patch.frame ?? {}) },
                        });
                      }}
                    >
                      <option value="">Choose Preset…</option>
                      {STUDIO_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.tag})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="pattern-gen-field">
                    <span className="pattern-gen-label">Engine</span>
                    <select
                      className="pattern-gen-select"
                      value={genConfig.engine}
                      onChange={(e) =>
                        regenerateSelectedPattern({
                          ...genConfig,
                          engine: e.target.value as EngineId,
                        })
                      }
                    >
                      {ENGINE_CATALOG.map((eng) => (
                        <option key={eng.id} value={eng.id}>
                          {eng.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="pattern-gen-field">
                    <span className="pattern-gen-label">Mode</span>
                    <select
                      className="pattern-gen-select"
                      value={genConfig.mode}
                      onChange={(e) =>
                        regenerateSelectedPattern({
                          ...genConfig,
                          mode: e.target.value as GeneratorMode,
                        })
                      }
                    >
                      <option value="swatch">Seamless Swatch</option>
                      <option value="framed">Framed Split</option>
                    </select>
                  </label>

                  <label className="pattern-gen-field">
                    <span className="pattern-gen-label">Rhythm</span>
                    <select
                      className="pattern-gen-select"
                      value={genConfig.rhythm}
                      onChange={(e) =>
                        regenerateSelectedPattern({
                          ...genConfig,
                          rhythm: e.target.value as RhythmProfile,
                        })
                      }
                    >
                      <option value="uniform">Uniform</option>
                      <option value="taper">Taper</option>
                      <option value="cadence">Cadence</option>
                      <option value="cascade">Cascade</option>
                    </select>
                  </label>

                  <label className="pattern-gen-field">
                    <span className="pattern-gen-label">Symmetry</span>
                    <select
                      className="pattern-gen-select"
                      value={genConfig.symmetry}
                      onChange={(e) =>
                        regenerateSelectedPattern({
                          ...genConfig,
                          symmetry: e.target.value as SymmetryMode,
                        })
                      }
                    >
                      <option value="seamless">Seamless</option>
                      <option value="axis-mirror">Axis Mirror</option>
                      <option value="quad-mirror">Quad Mirror</option>
                      <option value="glide-shift">Glide Shift</option>
                    </select>
                  </label>

                  <label className="pattern-gen-field" style={{ gridColumn: '1 / -1' }}>
                    <span className="pattern-gen-label">Slope Angle</span>
                    <select
                      className="pattern-gen-select"
                      value={genConfig.slopeId}
                      onChange={(e) =>
                        regenerateSelectedPattern({
                          ...genConfig,
                          slopeId: e.target.value,
                        })
                      }
                    >
                      {LATTICE_SLOPES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label} ({s.angleDeg}°)
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="pattern-gen-field">
                    <span className="pattern-gen-label">Density: {genConfig.density}</span>
                    <input
                      className="pattern-gen-range"
                      type="range"
                      min={3}
                      max={16}
                      step={1}
                      value={genConfig.density}
                      onChange={(e) =>
                        regenerateSelectedPattern({
                          ...genConfig,
                          density: Number(e.target.value),
                        })
                      }
                    />
                  </label>

                  <label className="pattern-gen-field">
                    <span className="pattern-gen-label">Fill: {Math.round(genConfig.fillRatio * 100)}%</span>
                    <input
                      className="pattern-gen-range"
                      type="range"
                      min={0.18}
                      max={0.92}
                      step={0.02}
                      value={genConfig.fillRatio}
                      onChange={(e) =>
                        regenerateSelectedPattern({
                          ...genConfig,
                          fillRatio: Number(e.target.value),
                        })
                      }
                    />
                  </label>

                  <label className="pattern-gen-field">
                    <span className="pattern-gen-label">Wave: {genConfig.waveBend}%</span>
                    <input
                      className="pattern-gen-range"
                      type="range"
                      min={0}
                      max={100}
                      step={2}
                      value={genConfig.waveBend}
                      onChange={(e) =>
                        regenerateSelectedPattern({
                          ...genConfig,
                          waveBend: Number(e.target.value),
                        })
                      }
                    />
                  </label>

                  <label className="pattern-gen-field">
                    <span className="pattern-gen-label">Tone: {genConfig.tonalStrength}%</span>
                    <input
                      className="pattern-gen-range"
                      type="range"
                      min={0}
                      max={100}
                      step={2}
                      value={genConfig.tonalStrength}
                      onChange={(e) =>
                        regenerateSelectedPattern({
                          ...genConfig,
                          tonalShading: Number(e.target.value) > 0,
                          tonalStrength: Number(e.target.value),
                        })
                      }
                    />
                  </label>

                  <div className="pattern-gen-palettes">
                    {CURATED_PALETTES.slice(0, 5).map((pal) => {
                      const active =
                        genConfig.colors.base.toLowerCase() === pal.base.toLowerCase() &&
                        genConfig.colors.primary.toLowerCase() === pal.primary.toLowerCase();
                      return (
                        <button
                          key={pal.id}
                          type="button"
                          title={pal.name}
                          className={`pattern-gen-palette-btn ${active ? 'active' : ''}`}
                          onClick={() =>
                            regenerateSelectedPattern({
                              ...genConfig,
                              colors: {
                                base: pal.base,
                                primary: pal.primary,
                                accent: pal.accent,
                              },
                            })
                          }
                          style={{
                            background: `linear-gradient(110deg, ${pal.base} 0 38%, ${pal.primary} 38% 76%, ${pal.accent} 76% 100%)`,
                          }}
                        />
                      );
                    })}
                  </div>

                  <div className="pattern-gen-footer">
                    <input
                      className="pattern-gen-color"
                      type="color"
                      value={genConfig.colors.base}
                      onChange={(e) =>
                        regenerateSelectedPattern({
                          ...genConfig,
                          colors: { ...genConfig.colors, base: e.target.value },
                        })
                      }
                    />
                    <input
                      className="pattern-gen-color"
                      type="color"
                      value={genConfig.colors.primary}
                      onChange={(e) =>
                        regenerateSelectedPattern({
                          ...genConfig,
                          colors: { ...genConfig.colors, primary: e.target.value },
                        })
                      }
                    />
                    <input
                      className="pattern-gen-color"
                      type="color"
                      value={genConfig.colors.accent}
                      onChange={(e) =>
                        regenerateSelectedPattern({
                          ...genConfig,
                          colors: { ...genConfig.colors, accent: e.target.value },
                        })
                      }
                    />
                    <button
                      type="button"
                      className="pattern-gen-seed-btn"
                      onClick={() =>
                        regenerateSelectedPattern({
                          ...genConfig,
                          seed: Math.floor(Math.random() * 99999) + 1,
                        })
                      }
                    >
                      Roll Seed
                    </button>
                  </div>
                </div>
                    </fieldset>
                  );
                })()}
              </div>

              <div className="uv-editor-section">
                <div className="uv-editor-section-title">SVG Layers ({layers.length})</div>
                {layers.length === 0 ? (
                  <p className="uv-editor-subtitle" style={{ margin: 0 }}>
                    No layers yet. Generate a pattern or upload an infographic.
                  </p>
                ) : (
                  <div className="uv-editor-layer-list">
                    {[...layers].reverse().map((layer) => (
                      <div
                        key={layer.id}
                        className={`uv-editor-island-item ${layer.id === selectedLayerId ? 'active' : ''}`}
                        onClick={() => setSelectedLayerId(layer.id)}
                      >
                        <span className="uv-editor-island-name" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {layer.name}
                        </span>
                        <button
                          type="button"
                          className="uv-editor-icon-btn"
                          title="Duplicate Layer"
                          onClick={(e) => {
                            e.stopPropagation();
                            cloneLayer(layer.id);
                          }}
                        >
                          ⧉
                        </button>
                        <button
                          type="button"
                          className="uv-editor-icon-btn"
                          title="Bring Forward"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveLayerOrder(layer.id, 1);
                          }}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="uv-editor-icon-btn"
                          title="Send Backward"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveLayerOrder(layer.id, -1);
                          }}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          className="uv-editor-icon-btn danger"
                          title="Delete"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteLayer(layer.id);
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {selectedLayer && (
                  <>
                    <div className="uv-editor-btn-row" style={{ marginTop: 6 }}>
                      <button
                        type="button"
                        className="uv-editor-chip"
                        onClick={() => cloneLayer(selectedLayer.id)}
                      >
                        Clone
                      </button>
                      <button
                        type="button"
                        className={`uv-editor-chip ${selectedLayer.flipX ? 'active' : ''}`}
                        onClick={() => updateSelectedLayer({ flipX: !selectedLayer.flipX })}
                      >
                        Flip H
                      </button>
                      <button
                        type="button"
                        className={`uv-editor-chip ${selectedLayer.flipY ? 'active' : ''}`}
                        onClick={() => updateSelectedLayer({ flipY: !selectedLayer.flipY })}
                      >
                        Flip V
                      </button>
                    </div>
                    <div className="uv-editor-btn-row">
                      <button
                        type="button"
                        className="uv-editor-chip"
                        disabled={!activeZone}
                        onClick={() => {
                          if (!activeZone) return;
                          updateSelectedLayer({
                            x: activeZone.uMin,
                            y: 1 - activeZone.vMax,
                            width: activeZone.uMax - activeZone.uMin,
                            height: activeZone.vMax - activeZone.vMin,
                            rotation: 0,
                          });
                        }}
                      >
                        Fit Zone
                      </button>
                      <button
                        type="button"
                        className="uv-editor-chip"
                        onClick={() =>
                          updateSelectedLayer({ x: 0, y: 0, width: 1, height: 1, rotation: 0 })
                        }
                      >
                        Fill UV
                      </button>
                    </div>
                    <label className="pattern-gen-field">
                      <span className="pattern-gen-label">
                        Opacity: {Math.round(selectedLayer.opacity * 100)}%
                      </span>
                      <input
                        className="pattern-gen-range"
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.02}
                        value={selectedLayer.opacity}
                        onChange={(e) =>
                          updateSelectedLayer({ opacity: Number(e.target.value) })
                        }
                      />
                    </label>
                  </>
                )}
              </div>

              <div className="uv-editor-footer">
                <button
                  type="button"
                  className="uv-editor-secondary-btn"
                  disabled={layers.length === 0}
                  onClick={() => {
                    setSelectedLayerId(null);
                    commitLayers([]);
                  }}
                >
                  Clear All Layers
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
