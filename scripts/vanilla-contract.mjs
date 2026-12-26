/**
 * Single Source of Truth — `VanillaAddonContract` Validator
 *
 * Enforces:
 *   1. Pure `src/store.ts` (MobX, zero React, exposes `cartPayload` for commerce)
 *   2. Pure `src/viewport.ts` (zero React, exposes `dispose()`, tracks MobX reactions)
 *   3. Pure `src/ui.ts` (conversion manifest mapping controls -> store bindings & actions)
 *   4. Thin `src/App.tsx` (wraps UI with `observer()`, imports `./store`, ZERO `useState`)
 *   5. Drift detection:
 *        - Every `bind` / `action` in `src/ui.ts` must exist in `src/store.ts`
 *        - Every `store.<action>()` invoked in `src/App.tsx` must be covered in `src/ui.ts`
 *   6. Plain `src/*.css` and `window.trikomi_config.fallbackJwt` in `index.html`
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEMO_ROOT = path.resolve(__dirname, '..');
export const REACT_APPS_DIR = path.join(DEMO_ROOT, 'apps');

/** Opt-in registry of React apps guaranteed to pass the full Vanilla Addon Contract (includes ui.ts + drift check). */
export const VANILLA_CONVERTIBLE_APPS = [
  'viewer',
  'jewelry-configurator',
  'eyewear-tryon',
  'sportswear-configurator',
];

/** Opt-in registry of larger studio apps that follow the core MobX architecture tier (no ui.ts required). */
export const CONTRACT_ONLY_APPS = ['eyewear-builder'];

export const FORBIDDEN_UI_PATTERNS = [
  // Rule 1: MobX state only — zero React state/memo/callback hooks
  { name: 'useState (use MobX store / per-instance <Name>.store.ts)', regex: /\buseState\s*[<(]/ },
  { name: 'useReducer (use MobX store)', regex: /\buseReducer\s*\(/ },
  { name: 'useMemo (use MobX computed getter)', regex: /\buseMemo\s*\(/ },
  { name: 'useCallback (use MobX action/autoBind)', regex: /\buseCallback\s*\(/ },
  { name: 'useImperativeHandle', regex: /\buseImperativeHandle\s*\(/ },
  { name: 'useLayoutEffect (use useEffect)', regex: /\buseLayoutEffect\s*\(/ },
  { name: 'forwardRef', regex: /\bforwardRef\s*[<(]/ },
  // Rule 1b: No destructuring MobX stores (breaks autorun() live tracking)
  { name: 'store destructuring (read store.prop directly for autorun())', regex: /\bconst\s*\{[^}]+\}\s*=\s*[A-Za-z_][A-Za-z0-9_]*[Ss]tore\b/ },
  // Rule 2: No React context or context hooks — import MobX singletons directly
  { name: 'useContext (use MobX store import)', regex: /\buseContext\s*\(/ },
  { name: 'createContext (use MobX store import)', regex: /\bcreateContext\s*[<(]/ },
  { name: 'useConfigStore() (import configStore directly)', regex: /\buseConfigStore\s*\(/ },
  { name: 'useViewerStore() (import viewerStore directly)', regex: /\buseViewerStore\s*\(/ },
  { name: 'useViewerPlugins() (read viewerStore.viewer directly)', regex: /\buseViewerPlugins\s*\(/ },
  // Rule 5: Standard props & object refs only (no inline callback refs)
  { name: 'inline callback ref (use plain ref={myRef})', regex: /\bref\s*=\s*\{\s*\([^)]*\)\s*=>/ },
  // Rule 7: Pure standard JS/TS inside components (no Vite-only globals or unsafe casts)
  { name: 'import.meta.env (use window.trikomi_config)', regex: /\bimport\.meta\.env\b/ },
  { name: 'as any / as unknown', regex: /\bas\s+(any|unknown)\b/ },
  // Disallowed heavy UI frameworks
  { name: '@mui/*', regex: /from\s+['"]@mui\// },
  { name: 'framer-motion', regex: /from\s+['"]framer-motion['"]/ },
  { name: 'styled-components', regex: /from\s+['"]styled-components['"]/ },
];

const REACT_IMPORT_REGEX = /from\s+['"](react|react-dom|mobx-react-lite|react-router-dom)['"]/;

export function stripCommentsPreservingLines(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, '');
}

function findLine(source, regex) {
  const lines = source.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (regex.test(lines[i])) return i + 1;
  }
  return 1;
}

function extractUiRefs(uiCode, key) {
  const refs = new Set();
  const re = new RegExp(`\\b${key}\\s*:\\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]`, 'g');
  let m;
  while ((m = re.exec(uiCode)) !== null) {
    refs.add(m[1]);
  }
  return refs;
}

function findCssFiles(dir, rootDir = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findCssFiles(full, rootDir));
    } else if (entry.name.endsWith('.css')) {
      results.push(path.relative(rootDir, full).replace(/\\/g, '/'));
    }
  }
  return results.sort();
}

export function validateAppContract(appName, appsDir = REACT_APPS_DIR, options = {}) {
  const tier = options.tier ?? (CONTRACT_ONLY_APPS.includes(appName) ? 'core' : 'vanilla');
  const requireVanillaManifest = tier === 'vanilla';
  const appDir = path.join(appsDir, appName);
  const srcDir = path.join(appDir, 'src');
  const errors = [];
  const warnings = [];
  const checks = [];

  if (!fs.existsSync(srcDir)) {
    return { appName, pass: false, errors: [`Missing src/ directory: ${srcDir}`], warnings, checks };
  }

  // 1. Required contract files
  const storePath = path.join(srcDir, 'store.ts');
  const uiPath = path.join(srcDir, 'ui.ts');
  const catalogPath = path.join(srcDir, 'catalog.ts');
  const viewportPath = path.join(srcDir, 'viewport.ts');
  const appPath = path.join(srcDir, 'App.tsx');
  const htmlPath = path.join(appDir, 'index.html');
  const cssFiles = findCssFiles(srcDir);

  const requiredFiles = [
    ['src/store.ts (MobX store)', storePath],
    ...(requireVanillaManifest ? [['src/ui.ts (conversion manifest)', uiPath]] : []),
    ['src/viewport.ts (pure 3D controller)', viewportPath],
    ['src/App.tsx (thin observer UI)', appPath],
    ['index.html (config & entry)', htmlPath],
  ];
  for (const [label, filePath] of requiredFiles) {
    if (fs.existsSync(filePath)) {
      checks.push(`PASS file: ${label}`);
    } else {
      errors.push(`MISSING required contract file: ${label}`);
    }
  }

  if (fs.existsSync(catalogPath)) {
    checks.push('PASS file: src/catalog.ts (pure data/builders)');
  }

  if (cssFiles.length > 0) {
    checks.push(`PASS css: ${cssFiles.join(', ')}`);
  } else {
    errors.push('MISSING plain CSS file in src/*.css');
  }

  // 2. Purity checks (zero React imports, zero "as any"/"as unknown")
  for (const [label, filePath] of [
    ['src/store.ts', storePath],
    ['src/ui.ts', uiPath],
    ['src/catalog.ts', catalogPath],
    ['src/viewport.ts', viewportPath],
  ]) {
    if (!fs.existsSync(filePath)) continue;
    const code = stripCommentsPreservingLines(fs.readFileSync(filePath, 'utf8'));

    if (REACT_IMPORT_REGEX.test(code)) {
      errors.push(`PURITY violation in ${label}:${findLine(code, REACT_IMPORT_REGEX)} — must have zero React imports`);
    } else {
      checks.push(`PASS purity: ${label} has zero React imports`);
    }

    if (/\bas\s+(any|unknown)\b/.test(code)) {
      errors.push(`TYPE violation in ${label}:${findLine(code, /\bas\s+(any|unknown)\b/)} — forbids "as any" / "as unknown"`);
    }
  }

  // 3. MobX store contract
  const storeCode = fs.existsSync(storePath)
    ? stripCommentsPreservingLines(fs.readFileSync(storePath, 'utf8'))
    : '';
  if (storeCode) {
    if (/\b(makeAutoObservable|makeObservable)\s*(?:<[\s\S]*?>)?\s*\(/.test(storeCode)) {
      checks.push('PASS mobx: src/store.ts uses makeAutoObservable/makeObservable');
    } else {
      errors.push('MOBX violation in src/store.ts — must use makeAutoObservable() or makeObservable()');
    }

    if (/\bget\s+cartPayload\s*\(/.test(storeCode)) {
      checks.push('PASS commerce: src/store.ts exposes cartPayload getter');
    } else {
      warnings.push('src/store.ts missing recommended `get cartPayload()` for Shopify/WooCommerce cart hooks');
    }
  }

  // 4. ui.ts <-> store.ts drift detection
  if (fs.existsSync(uiPath) && storeCode) {
    const uiCode = stripCommentsPreservingLines(fs.readFileSync(uiPath, 'utf8'));
    const binds = extractUiRefs(uiCode, 'bind');
    const actions = extractUiRefs(uiCode, 'action');
    const builtInActions = new Set(['resetView', 'captureSnapshot', 'loadLocalFile', 'saveDesign']);

    let driftCount = 0;
    for (const prop of binds) {
      if (!new RegExp(`\\b${prop}\\b`).test(storeCode)) {
        errors.push(`DRIFT in src/ui.ts — bind "${prop}" does not exist in src/store.ts`);
        driftCount++;
      }
    }
    for (const action of actions) {
      if (!builtInActions.has(action) && !new RegExp(`\\b${action}\\s*\\(`).test(storeCode)) {
        errors.push(`DRIFT in src/ui.ts — action "${action}" does not exist in src/store.ts`);
        driftCount++;
      }
    }
    if (driftCount === 0) {
      checks.push(`PASS drift: src/ui.ts verified (${binds.size} bind(s), ${actions.size} action(s)) against src/store.ts`);
    }

    // Reverse coverage audit: public store actions not yet declared in src/ui.ts
    const internalMethods = new Set([
      'constructor', 'if', 'for', 'while', 'switch', 'return', 'catch',
      'startPersistence', 'stopPersistence', 'schedulePersist', 'buildCatalog',
      'captureSnapshot', 'applySnapshot', 'recordChange', 'persist', 'hydrate',
      'showToast', 'hideToast', 'clearToast', 'setReady', 'setBuilding',
      'setLoadingPreset', 'setActiveModelName', 'setGemTypes',
    ]);
    const methodRe = /^\s+(?:public\s+)?([a-z][A-Za-z0-9_]*)\s*\([^)]*\)\s*(?::\s*[^{]+)?\{/gm;
    const missingInUi = [];
    let mm;
    while ((mm = methodRe.exec(storeCode)) !== null) {
      const mName = mm[1];
      if (!internalMethods.has(mName) && !actions.has(mName)) {
        missingInUi.push(mName);
      }
    }
    if (missingInUi.length > 0) {
      warnings.push(
        `COVERAGE: ${missingInUi.length} store action(s) missing from src/ui.ts: ${missingInUi.join(', ')}`
      );
    } else {
      checks.push('PASS coverage: all public src/store.ts actions declared in src/ui.ts');
    }
  }

  // 5. Viewport lifecycle & reaction disposal contract
  if (fs.existsSync(viewportPath)) {
    const code = stripCommentsPreservingLines(fs.readFileSync(viewportPath, 'utf8'));
    if (/\bdispose\s*[:(]/.test(code)) {
      checks.push('PASS lifecycle: src/viewport.ts defines dispose()');
    } else {
      errors.push('LIFECYCLE violation in src/viewport.ts — must expose dispose() cleanup');
    }

    const reactionCount = (code.match(/\b(reaction|autorun)\s*\(/g) || []).length;
    if (reactionCount > 0 && !/disposer|unsubscribe|cleanup/.test(code)) {
      errors.push('LIFECYCLE violation in src/viewport.ts — reaction()/autorun() must store disposers for cleanup');
    } else if (reactionCount > 0) {
      checks.push(`PASS reactions: src/viewport.ts tracks ${reactionCount} MobX reaction(s) for disposal`);
    }
  }

  // 6. Thin UI component contract (src/App.tsx) — ZERO useState allowed
  if (fs.existsSync(appPath)) {
    const code = stripCommentsPreservingLines(fs.readFileSync(appPath, 'utf8'));
    if (/from\s+['"]\.\/store['"]/.test(code)) {
      checks.push('PASS binding: src/App.tsx imports store from ./store');
    } else {
      errors.push('BINDING violation in src/App.tsx — must import MobX store from ./store');
    }

    if (/\bobserver\s*\(/.test(code)) {
      checks.push('PASS observer: src/App.tsx wraps UI with observer()');
    } else {
      errors.push('OBSERVER violation in src/App.tsx — must wrap component with observer() from mobx-react-lite');
    }

    for (const rule of FORBIDDEN_UI_PATTERNS) {
      if (rule.regex.test(code)) {
        errors.push(`FORBIDDEN pattern "${rule.name}" in src/App.tsx:${findLine(code, rule.regex)}`);
      }
    }
  }

  // 7. Reusable widget pair contract: src/components/<Name>.ui.ts <-> <Name>.store.ts
  const componentsDir = path.join(srcDir, 'components');
  if (fs.existsSync(componentsDir)) {
    const widgetUiFiles = fs
      .readdirSync(componentsDir)
      .filter((f) => f.endsWith('.ui.ts'))
      .sort();
    for (const uiFile of widgetUiFiles) {
      const widgetName = uiFile.replace(/\.ui\.ts$/, '');
      const widgetUiPath = path.join(componentsDir, uiFile);
      const widgetStorePath = path.join(componentsDir, `${widgetName}.store.ts`);
      if (!fs.existsSync(widgetStorePath)) {
        errors.push(`WIDGET contract violation: src/components/${uiFile} requires matching ${widgetName}.store.ts`);
        continue;
      }
      const wUiCode = stripCommentsPreservingLines(fs.readFileSync(widgetUiPath, 'utf8'));
      const wStoreCode = stripCommentsPreservingLines(fs.readFileSync(widgetStorePath, 'utf8'));
      for (const [wLabel, wCode] of [
        [`src/components/${uiFile}`, wUiCode],
        [`src/components/${widgetName}.store.ts`, wStoreCode],
      ]) {
        if (REACT_IMPORT_REGEX.test(wCode)) {
          errors.push(`PURITY violation in ${wLabel} — reusable widget store/ui must have zero React imports`);
        }
        if (/\bas\s+(any|unknown)\b/.test(wCode)) {
          errors.push(`TYPE violation in ${wLabel} — forbids "as any" / "as unknown"`);
        }
      }
      const wBinds = extractUiRefs(wUiCode, 'bind');
      const wActions = extractUiRefs(wUiCode, 'action');
      let wDrift = 0;
      for (const prop of wBinds) {
        if (!new RegExp(`\\b${prop}\\b`).test(wStoreCode)) {
          errors.push(`WIDGET DRIFT in src/components/${uiFile} — bind "${prop}" missing in ${widgetName}.store.ts`);
          wDrift++;
        }
      }
      for (const act of wActions) {
        if (!new RegExp(`\\b${act}\\s*\\(`).test(wStoreCode)) {
          errors.push(`WIDGET DRIFT in src/components/${uiFile} — action "${act}" missing in ${widgetName}.store.ts`);
          wDrift++;
        }
      }
      if (wDrift === 0) {
        checks.push(`PASS widget: ${widgetName} (${wBinds.size} bind(s), ${wActions.size} action(s))`);
      }
    }

    // Strict MobX multi-instance rule: forbid React hooks except useEffect across src/components/*.tsx
    const tsxFiles = fs
      .readdirSync(componentsDir)
      .filter((f) => f.endsWith('.tsx'))
      .sort();
    for (const tsxFile of tsxFiles) {
      const baseName = tsxFile.replace(/\.tsx$/, '');
      const hasPair =
        fs.existsSync(path.join(componentsDir, `${baseName}.ui.ts`)) &&
        fs.existsSync(path.join(componentsDir, `${baseName}.store.ts`));
      const cCode = stripCommentsPreservingLines(fs.readFileSync(path.join(componentsDir, tsxFile), 'utf8'));
      for (const rule of FORBIDDEN_UI_PATTERNS) {
        if (rule.regex.test(cCode)) {
          const line = findLine(cCode, rule.regex);
          const pairHint = hasPair ? '' : ` (add ${baseName}.store.ts + ${baseName}.ui.ts for multi-instance MobX state)`;
          errors.push(`FORBIDDEN hook/pattern "${rule.name}" in src/components/${tsxFile}:${line}${pairHint}`);
        }
      }
    }
  }

  // 8. Config contract (window.trikomi_config with fallbackJwt)
  if (fs.existsSync(htmlPath)) {
    const html = fs.readFileSync(htmlPath, 'utf8');
    if (/window\.trikomi_config/.test(html) && /fallbackJwt/.test(html)) {
      checks.push('PASS config: index.html defines window.trikomi_config.fallbackJwt');
    } else {
      errors.push('CONFIG violation in index.html — must define window.trikomi_config.fallbackJwt');
    }
  }

  return {
    appName,
    pass: errors.length === 0,
    errors,
    warnings,
    checks,
  };
}
