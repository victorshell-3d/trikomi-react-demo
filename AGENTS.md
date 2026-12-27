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

## 8. Jira Access Configuration
Whenever the user asks to check or query Jira tickets:
- **Config file**: `/home/vijaykc/.config/jira/config.json` (keys: `host`, `email`, `token`, `project`).
  - Read this file **in-memory only** (e.g., via Node `require`/`fs.readFileSync`); **never** print, log, or commit `host`, `email`, or `token` values.
- **API endpoint**: `POST <host>/rest/api/3/search/jql` with HTTP Basic Auth (`base64(email:token)`), `Content-Type: application/json`, and requested `fields` (e.g., `["summary", "status", "issuetype", "priority", "assignee", "created", "updated"]`).
- **Status filter caveat**: In this project (`TRIK`), Jira's `Done` status is not mapped to the `Done` `statusCategory`, so `statusCategory != Done` can return `Done` issues. Always filter by explicit `status.name` (e.g., `status.name.toLowerCase() !== "done"`) and print a status breakdown.

## 9. Mandatory Initial Model Close-Up Framing (`OrbitControlsPlugin.resetView()`)
On initial load in **every** app, the main 3D model must be framed for a clean close-up view using `OrbitControlsPlugin.resetView()` (`maxDim * 1.5` around the model's `Box3` center).
- Note: `resetView()` lives on `OrbitControlsPlugin` (not `CameraPlugin`) and frames `viewer.runtimeRoot.children[0]?.nativeObject`.
- Do **not** rely on hardcoded initial camera coordinates when `resetView()` can frame the model dynamically.
- For procedural apps that mount their primary group directly on `viewer.scene`, ensure the model is registered in `viewer.runtimeRoot` before calling `orbitPlugin.resetView()`, or provide an equivalent `Box3`-based close-up fallback only when `runtimeRoot` is empty.

## 10. Browser Verification Protocol (No SwiftShader — Hardware GPU Remote Chrome Only)
Whenever capturing screenshots, inspecting runtime errors, or verifying WebGPU/WebGL apps in Chrome:
- **NEVER use SwiftShader**: Do **not** pass `--enable-unsafe-swiftshader` or `--use-gl=swiftshader` (software WebGPU stalls, times out, or produces blank canvases).
- **ALWAYS use real hardware GPU Chrome remote debugging with a custom temporary profile**:
  - Launch `/usr/bin/google-chrome` with `--remote-debugging-port=<port>` and a dedicated custom `--user-data-dir=<scratch/profile-dir>` (never the user's default `~/.config/google-chrome` profile).
  - Pass `--no-sandbox --ignore-certificate-errors --no-first-run --no-default-browser-check`.
  - Clean up the temporary Chrome process and profile directory after capturing screenshots or metrics.
