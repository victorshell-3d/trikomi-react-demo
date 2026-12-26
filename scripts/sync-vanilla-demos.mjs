#!/usr/bin/env node
/**
 * Unified Trikomi React <-> Vanilla Sync & Scaffold Script
 *
 * Usage:
 *   node scripts/sync-vanilla-demos.mjs                 # Sync license tokens & verify all apps
 *   node scripts/sync-vanilla-demos.mjs --check         # Dry-run verification only (no writes)
 *   node scripts/sync-vanilla-demos.mjs --scaffold=box-configurator
 *                                                       # Scaffold a clean editable vanilla demo
 *                                                       # matching React ThreeViewer/onAuthorized pattern
 *
 * Keeps vanilla demos 100% zero-framework, human-readable HTML/CSS/ESM.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REACT_REPO = path.resolve(__dirname, '..');
const PROJECTS_ROOT = path.resolve(REACT_REPO, '..');
const VANILLA_REPO = path.join(PROJECTS_ROOT, 'trikomi-vanilla-demos');
const CLIENT_REPO = path.join(PROJECTS_ROOT, 'victorshell-client');
const CORE_REPO = path.join(PROJECTS_ROOT, 'trikomi');

const VANILLA_BUNDLE = path.join(VANILLA_REPO, 'shared-assets', 'dist', 'trikomi.esm.js');
const REACT_APPS_DIR = path.join(REACT_REPO, 'apps');

// Map React app folder names to Vanilla folder names where they differ
const APP_NAME_MAP = {
  viewer: '3d-viewer',
};

const args = process.argv.slice(2);
const DRY_RUN = args.includes('--check');
const scaffoldArg = args.find((a) => a.startsWith('--scaffold='));
const SCAFFOLD_APP = scaffoldArg ? scaffoldArg.split('=')[1].trim() : null;

function readTrikomiConfig() {
  const candidates = [
    path.join(CLIENT_REPO, 'index.html'),
    path.join(REACT_APPS_DIR, 'viewer', 'index.html'),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, 'utf8');
    const keyMatch = html.match(/apiKey:\s*['"]([^'"]+)['"]/);
    const jwtMatch = html.match(/fallbackJwt:\s*['"]([^'"]+)['"]/);
    if (keyMatch && jwtMatch) {
      const payload = JSON.parse(
        Buffer.from(jwtMatch[1].split('.')[1], 'base64url').toString('utf8')
      );
      return {
        source: file,
        apiKey: keyMatch[1],
        fallbackJwt: jwtMatch[1],
        domains: payload.d || [],
      };
    }
  }
  throw new Error('Could not find apiKey/fallbackJwt in victorshell-client or apps/viewer.');
}

function getReactApps() {
  if (!fs.existsSync(REACT_APPS_DIR)) return [];
  return fs
    .readdirSync(REACT_APPS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((name) => fs.existsSync(path.join(REACT_APPS_DIR, name, 'index.html')))
    .sort();
}

function getVanillaApps() {
  if (!fs.existsSync(VANILLA_REPO)) return [];
  return fs
    .readdirSync(VANILLA_REPO, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !['shared-assets', 'node_modules', '.git'].includes(d.name))
    .map((d) => d.name)
    .filter((name) => fs.existsSync(path.join(VANILLA_REPO, name, 'app.js')))
    .sort();
}

function syncConfigInFile(filePath, config) {
  const src = fs.readFileSync(filePath, 'utf8');
  let next = src.replace(/apiKey:\s*['"][^'"]+['"]/, `apiKey: '${config.apiKey}'`);
  next = next.replace(/fallbackJwt:\s*['"][^'"]+['"]/, `fallbackJwt: '${config.fallbackJwt}'`);
  if (next === src) return 'unchanged';
  if (DRY_RUN) return 'would-update';
  fs.writeFileSync(filePath, next, 'utf8');
  return 'updated';
}

function verifyVanillaApp(appName, bundleText) {
  const appFile = path.join(VANILLA_REPO, appName, 'app.js');
  const src = fs.readFileSync(appFile, 'utf8');
  const errors = [];

  // 1. Syntax check
  try {
    execFileSync('node', ['--check', appFile], { stdio: 'pipe' });
  } catch (err) {
    errors.push(`Syntax error: ${err.stderr?.toString().trim() || err.message}`);
  }

  // 2. Verify imported symbols from trikomi.esm.js
  const importRegex = /import\s*\{([^}]+)\}\s*from\s*['"]\.\.\/shared-assets\/dist\/trikomi\.esm\.js['"]/g;
  let match;
  let importCount = 0;
  while ((match = importRegex.exec(src)) !== null) {
    const symbols = match[1]
      .split(',')
      .map((s) => s.trim().split(/\s+as\s+/)[0].trim())
      .filter(Boolean);
    importCount += symbols.length;
    for (const sym of symbols) {
      if (!new RegExp(`\\b${sym}\\b`).test(bundleText)) {
        errors.push(`Missing export in trikomi.esm.js: ${sym}`);
      }
    }
  }

  return { importCount, errors };
}

function scaffoldVanillaApp(appName, config) {
  const reactDir = path.join(REACT_APPS_DIR, appName);
  if (!fs.existsSync(reactDir)) {
    console.error(`React app not found: ${reactDir}`);
    process.exit(1);
  }
  const vanillaName = APP_NAME_MAP[appName] || appName;
  const outDir = path.join(VANILLA_REPO, vanillaName);
  if (fs.existsSync(outDir)) {
    console.log(`Vanilla directory already exists: ${outDir} (skipping scaffold)`);
    return;
  }

  const title = vanillaName
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Trikomi ${title} – Vanilla JS</title>
  <link rel="icon" href="../shared-assets/svgs/favicon.svg">
  <link rel="stylesheet" href="./styles.css">
</head>
<body>
  <div id="canvas-container"></div>
  <div id="hud">
    <strong>Trikomi ${title}</strong>
    <span class="subtitle">Vanilla ESM · Zero Framework</span>
  </div>
  <script type="module" src="./app.js"></script>
</body>
</html>
`;

  const css = `* { box-sizing: border-box; margin: 0; padding: 0; }
html, body, #canvas-container { width: 100%; height: 100%; overflow: hidden; background: #0d1117; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; }
#hud { position: fixed; top: 16px; left: 16px; padding: 10px 16px; border-radius: 12px; background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(255, 255, 255, 0.12); backdrop-filter: blur(12px); display: flex; flex-direction: column; gap: 2px; z-index: 10; }
.subtitle { font-size: 11px; color: #94a3b8; }
`;

  const js = `import {
  ThreeViewer,
  ViewerStore,
  EnvironmentPlugin,
  OrbitControlsPlugin,
  CenterModelPlugin,
  ExportPlugin,
  EXRLoader,
  THREE
} from '../shared-assets/dist/trikomi.esm.js';

window.trikomi_config = {
  apiKey: '${config.apiKey}',
  fallbackJwt: '${config.fallbackJwt}'
};

const container = document.getElementById('canvas-container');
const store = new ViewerStore();
store.autoRotate = true;

const viewer = new ThreeViewer(container, store, {
  assetBaseUrl: '../shared-assets/assets/',
  onAuthorized: () => {
    const envPlugin = new EnvironmentPlugin(false);
    viewer.addPlugin(envPlugin);
    viewer.addPlugin(new ExportPlugin());

    if (EXRLoader) {
      const loader = new EXRLoader();
      loader.load('../shared-assets/environments/studio.exr', (texture) => {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        if (viewer.renderer && viewer.renderer.initialized) {
          viewer.renderer.initTexture(texture);
        }
        envPlugin.changeMap(texture, true, true);
      });
    }
  }
});

viewer.addPlugin(new OrbitControlsPlugin());
viewer.addPlugin(new CenterModelPlugin({ center: true, floor: false, fitCamera: true }));

window.__TRIKOMI_VIEWER__ = viewer;
`;

  if (DRY_RUN) {
    console.log(`[dry-run] Would scaffold ${outDir}`);
    return;
  }

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
  fs.writeFileSync(path.join(outDir, 'styles.css'), css, 'utf8');
  fs.writeFileSync(path.join(outDir, 'app.js'), js, 'utf8');
  console.log(`Scaffolded editable vanilla starter: ${outDir}`);
}

function main() {
  const config = readTrikomiConfig();
  console.log(`License source : ${path.relative(PROJECTS_ROOT, config.source)}`);
  console.log(`API key        : ${config.apiKey}`);
  console.log(`JWT domains    : ${JSON.stringify(config.domains)}`);
  console.log(`Mode           : ${DRY_RUN ? 'CHECK (dry-run)' : 'SYNC'}\n`);

  if (SCAFFOLD_APP) {
    scaffoldVanillaApp(SCAFFOLD_APP, config);
    return;
  }

  const reactApps = getReactApps();
  const vanillaApps = getVanillaApps();
  const bundleText = fs.existsSync(VANILLA_BUNDLE) ? fs.readFileSync(VANILLA_BUNDLE, 'utf8') : '';

  console.log('=== React Apps License Sync ===');
  for (const app of reactApps) {
    const status = syncConfigInFile(path.join(REACT_APPS_DIR, app, 'index.html'), config);
    console.log(`  ${app.padEnd(26)} ${status}`);
  }

  console.log('\n=== Vanilla Apps License Sync & Verification ===');
  let totalErrors = 0;
  for (const app of vanillaApps) {
    const syncStatus = syncConfigInFile(path.join(VANILLA_REPO, app, 'app.js'), config);
    const { importCount, errors } = verifyVanillaApp(app, bundleText);
    totalErrors += errors.length;
    console.log(
      `  ${app.padEnd(26)} config=${syncStatus.padEnd(12)} imports=${String(importCount).padEnd(3)} ${
        errors.length ? `FAIL (${errors.join('; ')})` : 'OK'
      }`
    );
  }

  console.log('\n=== Parity Matrix (React -> Vanilla) ===');
  const vanillaSet = new Set(vanillaApps);
  for (const app of reactApps) {
    const target = APP_NAME_MAP[app] || app;
    console.log(`  ${app.padEnd(26)} -> ${target.padEnd(24)} ${vanillaSet.has(target) ? 'PRESENT' : 'MISSING (run --scaffold=' + app + ')'}`);
  }

  const sdkFile = path.join(CORE_REPO, 'packages', 'core', 'dist', 'sdk.js');
  if (fs.existsSync(sdkFile) && fs.existsSync(VANILLA_BUNDLE)) {
    const sdkMtime = fs.statSync(sdkFile).mtimeMs;
    const bundleMtime = fs.statSync(VANILLA_BUNDLE).mtimeMs;
    console.log(
      `\nVanilla bundle status: ${bundleMtime >= sdkMtime ? 'UP TO DATE with @trikomi/core/dist/sdk.js' : 'OUTDATED — run node build-vanilla-bundle.js in ../trikomi'}`
    );
  }

  if (totalErrors > 0) {
    process.exitCode = 1;
  }
}

main();
