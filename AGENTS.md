# Agent Execution Rules & Protocol

## 1. Absolute Transparency & Intent Communication
Before performing **ANY** action (reading files, executing commands, creating files, or editing existing code), you MUST provide explicit details in your response to the user:
- **WHAT**: Exactly what action is being performed, including specific file paths, symbols, functions, or terminal commands.
- **WHY**: The precise reason, rationale, and context behind this specific step. No actions should be performed without clear justification.
- **WHERE**: The exact target location (repository, path, file, function, line numbers).
- **FINDINGS / RESULT**: Immediately explain what was discovered or changed before deciding the next step.

## 2. Respect Existing Architecture & Active Core Development
- **UI WRAPPER ONLY**: `trikomi-demo` is strictly a **UI wrapper**. All business logic, 3D rendering, and core features live inside the sibling **`trikomi`** repository (`../trikomi`). Do **NOT** read `node_modules` for core internals when the sibling `trikomi` repo is available, and do **NOT** implement core business logic inside `trikomi-demo`.
- **ACTIVE CORE DEVELOPMENT**: `@trikomi/core` (`../trikomi/packages/core/src`) is under active development.
  - Core engine and plugin changes belong in `../trikomi/packages/core/src` (never manually edit precompiled bundles or duplicate core engine logic inside `trikomi-demo`).
  - Work within application layers (`apps/*`) for UI/demo state and respect exported core APIs.
  - Whenever core engine code (`packages/core/src` in `../trikomi`) is updated, run the build and propagation steps in Section 5.
- **NEVER** discard, rewrite, or bypass existing core architecture (such as `@trikomi/core`, existing plugins, managers, or stores) without explicit agreement.
- Always inspect how the existing codebase implements features first (view related files, understand data flow, and respect established conventions).
- Propose architectural adjustments clearly before executing large-scale refactors.

## 3. Framework & Demo Modes
- **3D Viewer / React Demos**: In React applications (`apps/*`), write idiomatic React/MobX state management without mutating or bypassing core engine internals.
- **Vanilla Mode**: In vanilla JS demos, preserve zero-framework purity and use standard ESM without bundlers or framework intrusions.

## 4. Strict Verification & No Assumptions
- Never guess file structures, API signatures, or framework configurations.
- Verify everything step-by-step with targeted reads and explain the intent behind each inspection.
- **NO `as any` OR `as unknown`**: Never use `as any` or `as unknown` type assertions in TypeScript code.

## 5. Mandatory Core Build & Ecosystem Propagation Protocol
Whenever core engine code (`packages/core/src` in `3dviewer`) is updated:
1. Build and pack the unified NPM bundle: `node export-single-bundle.js` in `3dviewer`.
2. Build the vanilla ESM bundle: `node build-vanilla-bundle.js` in `3dviewer` to update `vanilla-demos/shared-assets/dist/trikomi.esm.js`.
3. Propagate the new tarball to `3dviewer-demo/npm-staging/`, update package dependencies in `3dviewer-demo`, and run `pnpm install`.
4. Update `victorshell2/client` dependencies with the new tarball and run `pnpm install`.
5. Verify builds across all repos to ensure full ecosystem compatibility and zero runtime regressions.

## 6. Strict Git Control: No Staging, Commits, or Pushes by Agent
- **STRICT PROHIBITION ON GIT ACTIONS**: The agent is **NEVER** allowed to run `git add`, `git stage`, `git commit`, `git push`, or alter git index / history / remote state.
- **NO STAGING**: The agent must **NEVER** stage files (`git add` is strictly prohibited).
- **FILE MODIFICATIONS ONLY**: The agent is strictly permitted only to create, edit, and test files locally in the working directory.
- All git operations (staging with `git add`, committing with `git commit`, and pushing with `git push`) are reserved exclusively for the user.

## 7. Mandatory Thumbnail Generation Protocol (Browser WebGPU HTML Exporter)
Whenever the user asks to generate thumbnails/snaps for **any** configurator or procedural/3D geometry:
- Do **NOT** rely on headless Chrome software WebGPU (`SwiftShader`), which can produce blank transparent canvases on `WebGPURenderer` with `alpha: true`.
- Instead, ALWAYS use the **Browser WebGPU HTML Exporter** workflow:
  1. Start a temporary local Node HTTP receiver daemon (in the conversation `scratch/` dir) listening on `http://127.0.0.1:4199/save?id=<id>` with CORS enabled, decoding incoming PNG data URLs and writing them directly into `public/thumbs/<id>.png`.
  2. Create a temporary `<app>/thumbs-export.html` + `<app>/src/thumbsExport.ts` using the **exact same rendering pipeline** as the target configurator (`WebGPURenderer({ antialias: true, alpha: true })`, `setClearColor(0x000000, 0)`, exact shaders/WASM SDK, environment maps, and lighting).
  3. Render each item natively at the requested size (default `300×300`, `pixelRatio: 1`), auto-framing the camera around the item's `Box3` with comfortable padding.
  4. Flush a few frames, capture synchronously right after `renderer.render(scene, camera)` via `renderer.domElement.toDataURL('image/png')`, display previews over a checkerboard grid with fallback `Save` links, and POST each PNG to the receiver.
  5. Give the user the exact `https://localhost:3000/apps/<app>/thumbs-export.html` URL to open once in their browser.
  6. After export completes, verify all PNG dimensions/modes (`RGBA`) and file sizes, stop the temporary receiver daemon, remove the temporary `thumbs-export.html` / `src/thumbsExport.ts` files, and reference the assets via `${import.meta.env.BASE_URL}thumbs/<id>.png` so both local dev and GitHub Pages builds resolve cleanly.

## 8. Mandatory Chrome Remote Debugging Profile
- **ALWAYS USE A CUSTOM CHROME PROFILE**: Whenever performing Chrome remote debugging, Playwright/Puppeteer verification, or screenshot checks, ALWAYS launch Chrome with a dedicated custom `--user-data-dir` (custom profile directory, e.g. under `<appDataDir>/brain/<conversation-id>/scratch/chrome-profile` or a project-local profile directory).
- **DO NOT** attach to the user's default `~/.config/google-chrome` `DevToolsActivePort`, which triggers interactive connection approval prompts and can return `403 Forbidden`.
- Pass WebGPU flags (`--enable-unsafe-webgpu`, `--ignore-gpu-blocklist`) when verifying 3D WebGPU demos.
- Use non-headless mode when a display is available and hardware WebGPU rendering is needed for accurate visual inspection.
