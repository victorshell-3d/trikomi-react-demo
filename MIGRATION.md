# Plugin-First Migration Guide (`trikomi-demo` & `trikomi`)

Use this guide when migrating each app (`apps/box-configurator`, `apps/jewelry-configurator`, `apps/sportswear-configurator`, etc.) in a fresh conversation.

---

## 1. Core Architecture Rules
1. **`ViewerStore` (`../trikomi/packages/core/src/store/ViewerStore.ts`)**:
   - Holds **only** global/shell/performance state (`viewer`, `performanceTier`, `performanceOverride`, `showSidebar`, `loadingProgress`, etc.).
   - **Never** add plugin-specific properties, setters, or `reaction()` calls to `ViewerStore`.
2. **Plugins (`../trikomi/packages/core/src/engine/plugins/*Plugin.ts`)**:
   - Each plugin **owns its own MobX `observable` state**, including `enabled: observable` in `makeObservable`.
   - **Never** wrap non-observable Three.js properties (`.value`, `.visible`, `.autoRotate`, `scene.*`) in MobX `computed` getters—store MobX `observable` fields on the plugin and sync them to Three.js via a grouped `reaction` in `onAttach()` wrapped in `this.addDisposer(...)`.
   - Post-processing plugins (`setupPostProcessing`) must call `viewer.updatePostProcessing()` in a `reaction` when `this.enabled` changes, and use `this.*` observable defaults instead of hardcoded literals.
   - Interactive/render plugins must guard on `this.enabled`.
3. **App UI (`apps/<app-name>/src/`)**:
   - Bind UI controls directly to `viewerStore.viewer?.getPlugin(PluginClass)` (create a local hook like `useViewerPlugins()` to keep component code clean).
   - Assign `viewerStore.viewer = viewer` **after** all `viewer.addPlugin(...)` calls complete so `observer` components see all plugins on mount.
   - Use `viewer.runtimeRoot` (`ViewerSceneRoot`) for scene hierarchy/selection rather than duplicating model trees in `ViewerStore`.

---

## 2. Step-by-Step App Migration Checklist
1. **Audit `ViewerStore` usage in the app**:
   - Search `apps/<app-name>/src/` for `viewerStore.` and `engineStore.` references.
2. **Verify/Update target plugins in `../trikomi/packages/`**:
   - Ensure every property used by the app UI is an `observable` on the plugin (including `enabled: observable`).
   - Ensure `onAttach` syncs observables to Three.js objects/uniforms via `this.addDisposer(reaction(...))`.
3. **Update App UI**:
   - Replace `viewerStore.<pluginProp>` / `viewerStore.set<PluginProp>(...)` with direct reads/writes on `viewer.getPlugin(PluginClass)`.
   - Verify `apps/<app-name>/tsconfig.json` maps `@trikomi/core` to `../../../trikomi/packages/core/src/index.ts`.
4. **Clean up `ViewerStore.ts`**:
   - Remove any plugin-specific properties/setters that are no longer used.
5. **Run Verification**:
   - Run `npx vitest run tests/architecture.test.ts` (all tests must pass).
   - Run `cd apps/<app-name> && pnpm build` (or typecheck) to verify zero errors.
