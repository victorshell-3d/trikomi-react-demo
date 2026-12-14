# Plugin-First Migration Guide (`trikomi-demo`, `trikomi`, & `trikomi-runtime`)

Use this guide when migrating each app (`apps/box-configurator`, `apps/jewelry-configurator`, `apps/sportswear-configurator`, `../trikomi-runtime/apps/showcase`, `../trikomi-runtime/apps/benchmarks`, etc.) in a fresh conversation.

---

## 1. Core Architecture Rules
1. **`ViewerStore` (`../trikomi/packages/core/src/store/ViewerStore.ts`)**:
   - Holds **only** global/shell/performance state (`viewer`, `performanceTier`, `performanceOverride`, `showSidebar`, `loadingProgress`, etc.).
   - **Never** add plugin-specific properties, setters, or `reaction()` calls to `ViewerStore`.
   - Reuse the shared `viewerStore` from `useViewerStore()` in canvas components — do **not** instantiate a second `new ViewerStore()` inside `ThreeCanvas`.
2. **Plugins (`../trikomi/packages/core/src/engine/plugins/*Plugin.ts` & `../trikomi/packages/<domain>/src/*Plugin.ts`)**:
   - Each plugin **owns its own MobX `observable` state**, including `enabled: observable` in `makeObservable`.
   - **Never** wrap non-observable Three.js properties (`.value`, `.visible`, `.autoRotate`, `scene.*`) in MobX `computed` getters—store MobX `observable` fields on the plugin and sync them to Three.js via grouped `reaction`s (`<= 3`) in `onAttach()` wrapped in `this.addDisposer(...)`.
   - **Never** access `viewer.store.*` inside plugins (enforced by `tests/architecture.test.ts`).
   - Post-processing plugins (`setupPostProcessing`) must call `viewer.updatePostProcessing()` in a `reaction` when `this.enabled` changes, and use `this.*` observable defaults instead of hardcoded literals.
   - Interactive/render plugins must guard on `this.enabled`.
   - **WebGPU Material Checks**: In `three/webgpu`, `THREE.MeshStandardNodeMaterial` extends `NodeMaterial`, **not** `THREE.MeshStandardMaterial`. When traversing meshes to update `normalMap`, `roughness`, `metalness`, or `color`, always check `mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshStandardNodeMaterial`.
3. **Domain Configurators as Plugins (e.g. `SportswearPlugin`)**:
   - Convert standalone configurator classes (outside `ViewerPlugin`) into a `ViewerPlugin` subclass (`extends ViewerPlugin`, `readonly id = '...'`) in `../trikomi/packages/<domain>/src/*Plugin.ts` and export it from the package `index.ts`.
   - Move domain state (`parts`, `fabricType`, `logos`/`overlays`, `selectedLogoId`, `centerUV`, etc.) onto the plugin as MobX observables, and bind UI controls directly (`plugin.fabricType = 'mesh'`, `plugin.setPartColor(...)`). Use imperative methods only for one-off actions (`loadModel()`, `setView()`, `generateScreenshots()`).
   - Register pointer listeners, animation loops, and cleanup inside `onAttach()` / `onDetach()` + `this.addDisposer(...)` instead of manual React `useEffect` callback bridges.
   - Keep app-local stores (`ConfiguratorStore.ts`) strictly for pure UI/modal state (e.g. `showOrderForm`, `orderScreenshots`).
4. **App UI (`apps/<app-name>/src/` & `../trikomi-runtime/apps/<app-name>/src/`)**:
   - Bind UI controls directly to `viewerStore.viewer?.getPlugin(PluginClass)` via a local `useViewerPlugins()` hook (`apps/<app-name>/src/hooks/useViewerPlugins.ts`).
   - Assign `viewerStore.viewer = viewer` **after** all `viewer.addPlugin(...)` calls complete so `observer` components see all plugins on mount, and reset `viewerStore.viewer = null` on unmount.
   - Use `viewer.runtimeRoot` (`ViewerSceneRoot`) for scene hierarchy/selection rather than duplicating model trees in `ViewerStore`.

---

## 2. TypeScript & Vite Monorepo Configuration
1. **`apps/<app-name>/tsconfig.json`**:
   - Map `@trikomi/core`, `@trikomi/core/<pkg>` (if used), `@runtime-sdk/core`, and `three` in `compilerOptions.paths`:
     ```json
     "paths": {
       "@trikomi/core": ["../../../trikomi/packages/core/src/index.ts"],
       "@trikomi/core/<pkg>": ["../../../trikomi/packages/<pkg>/src/index.ts"],
       "@runtime-sdk/core": ["../../../trikomi-runtime/packages/core/src/index.ts"],
       "three": ["../../node_modules/@types/three"]
     }
     ```
2. **`apps/<app-name>/vite.config.ts`**:
   - Include `'@runtime-sdk/core': path.resolve(__dirname, '../../../trikomi-runtime/packages/core/src/index.ts')` in `dynamicAlias` (when `useLocalSdk` is active).
   - Set `dedupe: ['three', 'mobx']` in `resolve` so local `../trikomi/packages/*` sources and the app share a **single** `mobx` and `three` instance in dev mode (without `dedupe`, `reaction()` calls inside `../trikomi` will not observe app store mutations).

---

## 3. Step-by-Step App Migration Checklist
1. **Audit `ViewerStore` and domain configurator usage in the app**:
   - Search `apps/<app-name>/src/` (or `../trikomi-runtime/apps/<app-name>/src/`) for `viewerStore.`, `engineStore.`, and any standalone configurator/store bridges.
2. **Verify/Update target plugins in `../trikomi/packages/` (and `../trikomi-runtime/packages/` if applicable)**:
   - Ensure every property used by the app UI is an `observable` on the plugin (including `enabled: observable`).
   - Ensure `onAttach` syncs observables to Three.js objects/uniforms via `this.addDisposer(reaction(...))` (`<= 3` grouped reactions).
   - If the app uses a standalone configurator class, refactor it into a `ViewerPlugin` subclass.
3. **Update App UI & Config**:
   - Add `hooks/useViewerPlugins.ts` and replace `viewerStore.<pluginProp>` / `configStore.<domainProp>` with direct reads/writes on `viewer.getPlugin(PluginClass)`.
   - Verify `tsconfig.json` and `vite.config.ts` have the local repo aliases and `dedupe: ['three', 'mobx']`.
4. **Clean up `ViewerStore.ts`**:
   - Remove any plugin-specific properties/setters that are no longer used.
5. **Run Verification**:
   - Run `npx vitest run tests/architecture.test.ts` (all tests must pass).
   - Run `cd apps/<app-name> && npx tsc --noEmit` to verify zero errors in app and domain package files.
   - If `../trikomi/packages/` exports changed, rebuild and propagate the `@trikomi/core` tarball (`node export-single-bundle.js` in `../trikomi` -> `npm-staging/`) before running `cd apps/<app-name> && pnpm build`.
