# Trikomi Box Configurator — Architecture & Feature Roadmap

## Completed Foundation
- **Plugin-First 3D Architecture**: Migrated `box-configurator` to `@trikomi/core` (`BoxPlugin`, `CameraPlugin`, `EnvironmentPlugin`, `OrbitControlsPlugin`, `ProgressiveShadowPlugin`, `SSRPlugin`, `SSGIPlugin`, `ExportPlugin`).
- **GPU-Accelerated 2D CAD & Vector Editor (`@trikomi/core/box`)**:
  - `GpuProfileController` + `VectorCanvasHelper.ts` (WebGL infinite grid, on-demand HiDPI rendering, cursor-centered zoom, 120fps `draftPath`/`draftOverlay` drag smoothing).
  - `ShapeEditorModal` & `Editor2D` migrated off `react-konva` to `GpuProfileCanvas` with bounding-box `GpuBoxOverlay` (images/text), die-cut holes, oriented dimension lines, `+` edge attachment badges, and `destination-out` combined outer bleed outline.
  - Shared `renderTextureAtlas()` for 1:1 2D → 3D `BoxBuilder` diffuse mapping and `exportDielineSvg()` with `<mask>` bleed outline.

---

## Phase 1: `BoxBuilder` & `BoxPanelNode` Structural Realism

### 1.0 Direct 2D Hole Editing & Shared Cross-Crease Holes (Top Priority)
- **Interactive 2D Hole Manipulation**: Render and edit die-cut holes directly in `Editor2D` (`GpuProfileCanvas` bounding-box gizmos for drag, 4-corner resize, and rotation).
- **Dynamic Owner & Cross-Panel Sharing**:
  - Holes can straddle creases/fold lines (tuck slots, locking slits, thumb notches) and be dragged freely across panels.
  - Whichever panel covers the largest overlap area becomes the hole's **primary owner** (anchoring the hole's relative position when box dimensions change).
  - Overlapping neighboring panels automatically share the cutout during 2D dieline rendering and 3D `BoxPanelNode` geometry generation.

### 1.1 Board Thickness & Bend Allowance
- Add `boardThickness` (mm) and board material presets:
  - *Folding Carton (SBS)*: `0.35mm–0.5mm`
  - *E-Flute Corrugated*: `1.5mm`
  - *B-Flute Corrugated*: `3.0mm`
  - *Rigid Chipboard*: `2.0mm`
- Extrude `BoxPanelNode` meshes by `boardThickness` instead of zero-thickness planes.
- Offset hinge/fold pivot axes by `±boardThickness / 2` (K-factor / bend allowance) so folded panels meet cleanly at 90° corners without Z-fighting or interpenetration.

### 1.2 Double-Sided Materials (Inner vs. Outer Surface)
- Support independent **outer** (printed/coated/glossy) and **inner** (raw kraft, matte white, or corrugated liner) materials:
  - **Extruded 3D panels**: 3 material groups per panel (`0`: Outer face with `textureCanvas`, `1`: Inner face with `innerColor` / `innerTexture`, `2`: Cut/fluted cardboard edge).
  - **Thin-sheet fallback**: TSL `NodeMaterial` using `frontFacing` to blend outer and inner PBR parameters.

### 1.3 Shared & Crease-Straddling Holes (Tuck Slots & Locking Slits)
- Extend `BoxNode` / `LayoutEngine` beyond per-panel `holes: Cutout[]` to support:
  - **Edge/Crease-anchored slots** (`edgeSlots` on hinge edges) and **global dieline cutouts** that straddle fold lines between adjacent panels.
  - Automatic clipping/punching across every overlapping panel so locking tabs, thumb notches, and tuck slits work across creases.

### 1.4 Sequenced Fold Order & Collision Avoidance
- Replace uniform `unfoldProgress` (`0 → 1`) with staged fold timing per node role (e.g. dust flaps fold `0.0 → 0.4`, side walls `0.2 → 0.7`, main lid/tuck flap `0.6 → 1.0`) so flaps never pass through each other during animation.

---

## Phase 2: Multi-Piece Assemblies & Per-Piece Dimensions

### 2.1 Multi-Assembly `BoxBuilder` / `BoxPlugin`
- Refactor `BoxBuilder` and `ConfigStore` from a single `rootNode` + global `boxWidth`/`boxHeight`/`boxDepth` to `assemblies: BoxAssembly[]`.
- Each `BoxAssembly` owns its own:
  - `id`, `name`, `rootNode`, `flattenedLayout`, `layoutBounds`
  - Independent `dimensions: { width, height, depth }`
  - `unfoldProgress` and 3D `transformOffset` / `openAnimation` (slide or lift).

### 2.2 Real-World Multi-Piece Presets
- **Matchbox / Sleeve & Tray**: Outer sleeve + sliding inner tray (`slideProgress` animation).
- **Two-Piece Rigid / Sweet Box (Lid & Base)**: Base tray + telescoping lid with automatic tolerance (`lidSize = baseSize + 2 * boardThickness + clearance`).
- **Box + Inner Insert / Divider**: Parametric E-flute grid partitions or cavity inserts sized automatically to the inner `W × H × D` of the outer box.

---

## Phase 3: Production CAD, Print Finishes & Manufacturing Exports

### 3.1 Spot UV & Metallic Foil Masks
- Add `finish: 'standard' | 'spot-uv' | 'metallic-foil'` to `GpuBoxOverlay` (`designElements`).
- Generate companion `roughnessMap` and `metalnessMap` canvases alongside `textureCanvas` in `renderTextureAtlas()` so glossy Spot UV or gold/silver foil logos can sit on a matte kraft box.

### 3.2 Multi-Layer CAD Dieline & Print-Ready Exports
- **Explicit Line Types**: Separate **Cut** (`#0f172a` solid), **Crease/Fold** (`#3b82f6` dashed), **Perforation / Tear-Strip** (`#f59e0b`), **No-Ink Glue Zone** (hatched), and **Bleed** (`#22c55e`) in both 2D and SVG/DXF `<g>` layers.
- **Flute / Grain Direction Indicator**: Toggleable grain/flute arrow overlay on the 2D dieline.
- **High-Res Artwork Export**: 300 DPI / 4K offscreen `renderTextureAtlas()` export (without cut/crease overlays) for print production.

### 3.3 Manufacturing & Cost Estimator
- Compute total die-cut bounding area (`cm²` / `in²`), sheet nesting utilization %, and estimated per-unit board + print cost based on quantity and selected board stock.

### 3.4 3D Panel Raycasting & Selection (Proxy Quads)
- Attach lightweight invisible dummy quad planes (`visible: false` / raycast-only) to the bone hierarchy (or map `faceToPanelId`) so clicking/hovering panels directly in the 3D scene selects them in `ConfigStore` without CPU `SkinnedMesh` triangle skinning.

### 3.5 3D Scene Dimensions per Piece (with Toggle)
- Render `W × H × D` dimension lines and unit-aware labels (`cm` / `in` / `mm`) around each assembly piece directly in the 3D scene (using each piece's posed bounding box).
- Add a toggle button in the 3D canvas toolbar to show/hide 3D piece dimensions.

---

## Phase 4: Photorealistic Thumbnails & Prebuilt Branded Presets

### 4.1 Photorealistic Template Thumbnails
- Generate studio-lit photorealistic 3D thumbnail renders (with soft shadows, HDRI reflections, and realistic cardboard/finish shading) for every box template in the landing page / template picker.

### 4.2 Prebuilt Designs with Logo & Infographics
- Ship ready-to-use packaging design presets featuring brand logos, product titles, nutrition/spec infographics, barcodes, recycling icons, and Spot UV / Metallic Foil accents mapped cleanly across box panels.

### 4.3 Migrate & Adapt Presets from Manish's Pull Request
- Import the box presets from Manish's PR and update their node trees, fold angles, multi-piece assemblies, and artwork/overlay coordinates to match the latest `@trikomi/core/box` architecture.

---

## Phase 5: UI Redesign, Parametric W×H×L Controls & Minimal Workflow

### 5.1 Parametric Width, Height & Length Controls
- Expose intuitive **Width (W)**, **Height (H)**, and **Length / Depth (L)** inputs (global for single-piece boxes, per-piece for multi-piece assemblies) that proportionally propagate across all connected panels and flaps.

### 5.2 Replace Timeline & Animation Cards with Inline Sliders + Active Panel Highlight
- Remove the bulky Timeline and Animation cards from the sidebar.
- Replace them with compact inline sliders (`Fold / Unfold`, `Open / Slide` for multi-piece) and clear visual highlighting of the **active/selected panel** in both 2D and 3D views.

### 5.3 User-Friendly Layout Redesign (Minimal + Progressive Advanced Controls)
- Redesign the configurator shell with a clean, uncluttered layout: quick-access top/bottom floating bars for primary actions (Dimensions, Fold/Open sliders, Template Picker, Export) and a streamlined collapsible inspector that keeps advanced material/shader/CAD settings tucked behind a clean "Advanced" toggle.
