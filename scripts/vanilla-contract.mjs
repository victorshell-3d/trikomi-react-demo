/**
 * Single Source of Truth — `VanillaAddonContract` Validator
 *
 * Used by:
 *   - `tests/architecture.test.ts` (Vitest CI suite in trikomi-demo)
 *   - `../trikomi-vanilla-demos/validate-contract.mjs` (CLI compliance check)
 *   - `../trikomi-vanilla-demos/convert-mobx-addon.mjs` (conversion gate)
 *
 * Register each React app in `VANILLA_CONVERTIBLE_APPS` once it has been
 * refactored to the MobX + pure-controller contract.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEMO_ROOT = path.resolve(__dirname, '..');
export const REACT_APPS_DIR = path.join(DEMO_ROOT, 'apps');

/** Opt-in registry of React apps guaranteed to pass the Vanilla Addon Contract. */
export const VANILLA_CONVERTIBLE_APPS = ['jewelry-configurator', 'eyewear-builder'];

export const FORBIDDEN_UI_PATTERNS = [
  { name: 'useContext', regex: /\buseContext\s*\(/ },
  { name: 'useReducer', regex: /\buseReducer\s*\(/ },
  { name: 'useImperativeHandle', regex: /\buseImperativeHandle\s*\(/ },
  { name: 'useLayoutEffect', regex: /\buseLayoutEffect\s*\(/ },
  { name: 'forwardRef', regex: /\bforwardRef\s*[<(]/ },
  { name: 'createContext', regex: /\bcreateContext\s*[<(]/ },
  { name: '@mui/*', regex: /from\s+['"]@mui\// },
  { name: 'framer-motion', regex: /from\s+['"]framer-motion['"]/ },
  { name: 'styled-components', regex: /from\s+['"]styled-components['"]/ },
];

const REACT_IMPORT_REGEX = /from\s+['"](react|react-dom|mobx-react-lite|react-router-dom)['"]/;

/**
 * Strip JS/TS single-line and block comments while preserving line numbers
 * so regex checks do not trigger false positives inside comments.
 */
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

export function validateAppContract(appName, appsDir = REACT_APPS_DIR) {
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
  const catalogPath = path.join(srcDir, 'catalog.ts');
  const viewportPath = path.join(srcDir, 'viewport.ts');
  const appPath = path.join(srcDir, 'App.tsx');
  const htmlPath = path.join(appDir, 'index.html');
  const cssFiles = fs.readdirSync(srcDir).filter((f) => f.endsWith('.css'));

  for (const [label, filePath] of [
    ['src/store.ts (MobX store)', storePath],
    ['src/viewport.ts (pure 3D controller)', viewportPath],
    ['src/App.tsx (thin observer UI)', appPath],
    ['index.html (config & entry)', htmlPath],
  ]) {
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

  // 2. Pure-module purity (zero React imports, no "as any"/"as unknown")
  for (const [label, filePath] of [
    ['src/store.ts', storePath],
    ['src/catalog.ts', catalogPath],
    ['src/viewport.ts', viewportPath],
  ]) {
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    const code = stripCommentsPreservingLines(raw);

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
  if (fs.existsSync(storePath)) {
    const code = stripCommentsPreservingLines(fs.readFileSync(storePath, 'utf8'));
    if (/\b(makeAutoObservable|makeObservable)\s*\(/.test(code)) {
      checks.push('PASS mobx: src/store.ts uses makeAutoObservable/makeObservable');
    } else {
      errors.push('MOBX violation in src/store.ts — must use makeAutoObservable() or makeObservable()');
    }

    if (/\bget\s+cartPayload\s*\(/.test(code)) {
      checks.push('PASS commerce: src/store.ts exposes cartPayload getter');
    } else {
      warnings.push('src/store.ts missing recommended `get cartPayload()` for Shopify/WooCommerce cart hooks');
    }
  }

  // 4. Viewport lifecycle & reaction disposal contract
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

  // 5. Thin UI component contract (src/App.tsx)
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

    if (/\buseState\s*[<(]/.test(code)) {
      warnings.push(`src/App.tsx:${findLine(code, /\buseState\s*[<(]/)} still uses useState() — move domain state into src/store.ts`);
    }

    for (const rule of FORBIDDEN_UI_PATTERNS) {
      if (rule.regex.test(code)) {
        errors.push(`FORBIDDEN pattern "${rule.name}" in src/App.tsx:${findLine(code, rule.regex)}`);
      }
    }
  }

  // 6. Config contract (window.trikomi_config with fallbackJwt)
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
