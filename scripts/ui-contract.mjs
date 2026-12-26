/**
 * `@trikomi/core/ui` Zero-React Contract Validator
 *
 * Enforces for migrated apps (`UI_RUNTIME_APPS`):
 *   1. Required files: `src/store.ts`, `src/viewport.ts`, `src/App.tsx`, `index.html`, `src/*.css`
 *   2. Config wired: `vite.config.ts` and `tsconfig.json` set `jsxImportSource: '@trikomi/core/ui'`
 *   3. Zero React imports (`react`, `react-dom`, `mobx-react-lite`, `react-router-dom`, `react-konva`)
 *   4. Zero React hooks (`useState`, `useEffect`, `useMemo`, `useCallback`, `useRef`, `useContext`, ...)
 *   5. No `as any` / `as unknown`, no `import.meta.env` in components, no MobX store destructuring
 *   6. `src/store.ts` uses `makeAutoObservable` / `makeObservable` (recommends `get cartPayload()`)
 *   7. `src/viewport.ts` defines `dispose()` and tracks reaction disposers
 *
 * For unmigrated apps (`LEGACY_REACT_APPS`), checks baseline type/import safety until migrated.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEMO_ROOT = path.resolve(__dirname, '..');
export const APPS_DIR = path.join(DEMO_ROOT, 'apps');

/** Migrated zero-React, zero-VDOM apps running purely on `@trikomi/core/ui`. */
export const UI_RUNTIME_APPS = [
  'jewelry-configurator',
  'viewer',
  'eyewear-tryon',
  'sportswear-configurator',
  'box-configurator',
  '360tour',
];

/** Apps still on React — move each into UI_RUNTIME_APPS as it migrates. */
export const LEGACY_REACT_APPS = [];

/**
 * Explicit exclusions for untouched legacy side-entry files (e.g. `builder.html`
 * inside a migrated app) so the main `@trikomi/core/ui` entry stays 100% strict.
 */
export const APP_LEGACY_EXCLUSIONS = {};

export const FORBIDDEN_UI_PATTERNS = [
  { name: 'useState (use MobX store / observable())', regex: /\buseState\s*[<(]/ },
  { name: 'useReducer (use MobX store)', regex: /\buseReducer\s*\(/ },
  { name: 'useEffect (use createTrackedReaction() + onCleanup())', regex: /\buseEffect\s*\(/ },
  { name: 'useLayoutEffect (use createTrackedReaction() + onCleanup())', regex: /\buseLayoutEffect\s*\(/ },
  { name: 'useMemo (use MobX computed getter)', regex: /\buseMemo\s*\(/ },
  { name: 'useCallback (use plain function / MobX action)', regex: /\buseCallback\s*\(/ },
  { name: 'useRef (use let el = null + callback ref)', regex: /\buseRef\s*[<(]/ },
  { name: 'useImperativeHandle', regex: /\buseImperativeHandle\s*\(/ },
  { name: 'forwardRef', regex: /\bforwardRef\s*[<(]/ },
  { name: 'useContext (use MobX store import / requestStoreContext)', regex: /\buseContext\s*\(/ },
  { name: 'createContext (use provideStoreContext / requestStoreContext)', regex: /\bcreateContext\s*[<(]/ },
  { name: 'observer() (not needed in @trikomi/core/ui)', regex: /\bobserver\s*\(/ },
  { name: 'store destructuring (read store.prop directly)', regex: /\bconst\s*\{[^}]+\}\s*=\s*[A-Za-z_][A-Za-z0-9_]*[Ss]tore\b/ },
  { name: 'import.meta.env (only BASE_URL allowed; use window.trikomi_config)', regex: /\bimport\.meta\.env\b(?!\.BASE_URL\b)/ },
  { name: 'as any / as unknown', regex: /\bas\s+(any|unknown)\b/ },
  { name: '@mui/*', regex: /from\s+['"]@mui\// },
  { name: 'framer-motion', regex: /from\s+['"]framer-motion['"]/ },
  { name: 'styled-components', regex: /from\s+['"]styled-components['"]/ },
];

const REACT_IMPORT_REGEX = /from\s+['"](react|react-dom|mobx-react-lite|react-router-dom|react-konva|use-image)(?:\/[^'"]*)?['"]/;
const JSX_IMPORT_SOURCE_REGEX = /['"]?jsxImportSource['"]?\s*:\s*['"]@trikomi\/core\/ui['"]/;
const FORBIDDEN_REACT_DEPS = [
  'react',
  'react-dom',
  'mobx-react-lite',
  'react-router-dom',
  'react-konva',
  'use-image',
  '@vitejs/plugin-react',
];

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

function collectFiles(dir, exts, rootDir = dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, exts, rootDir));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(path.relative(rootDir, full).replace(/\\/g, '/'));
    }
  }
  return results.sort();
}

export function validateUiContract(appName, appsDir = APPS_DIR, options = {}) {
  const tier = options.tier ?? (UI_RUNTIME_APPS.includes(appName) ? 'ui' : 'legacy');
  const appDir = path.join(appsDir, appName);
  const srcDir = path.join(appDir, 'src');
  const errors = [];
  const warnings = [];
  const checks = [];

  if (!fs.existsSync(srcDir)) {
    return { appName, tier, pass: false, errors: [`Missing src/ directory: ${srcDir}`], warnings, checks };
  }

  const excluded = APP_LEGACY_EXCLUSIONS[appName] ?? new Set();
  const sourceFiles = collectFiles(srcDir, ['.ts', '.tsx', '.js', '.jsx']);
  const cssFiles = collectFiles(srcDir, ['.css']);

  if (tier === 'legacy') {
    for (const rel of sourceFiles) {
      const code = stripCommentsPreservingLines(fs.readFileSync(path.join(srcDir, rel), 'utf8'));
      if (/\bas\s+(any|unknown)\b/.test(code)) {
        errors.push(`TYPE violation in src/${rel}:${findLine(code, /\bas\s+(any|unknown)\b/)} — forbids "as any" / "as unknown"`);
      }
      if (/from\s+['"][^'"]*@trikomi\/core\/dist/.test(code)) {
        errors.push(`IMPORT violation in src/${rel}:${findLine(code, /@trikomi\/core\/dist/)} — forbids @trikomi/core/dist imports`);
      }
    }
    return { appName, tier, pass: errors.length === 0, errors, warnings, checks };
  }

  // 1. Required files
  const storePath = path.join(srcDir, 'store.ts');
  const storesDir = path.join(srcDir, 'stores');
  const storeDir = path.join(srcDir, 'store');
  const hasStoreDir =
    (fs.existsSync(storesDir) && collectFiles(storesDir, ['.ts', '.js']).length > 0) ||
    (fs.existsSync(storeDir) && collectFiles(storeDir, ['.ts', '.js']).length > 0);
  const viewportPath = path.join(srcDir, 'viewport.ts');
  const appPath = fs.existsSync(path.join(appDir, 'src', 'App.tsx'))
    ? path.join(appDir, 'src', 'App.tsx')
    : path.join(appDir, 'src', 'App.jsx');
  const appLabel = `src/${path.basename(appPath)} (@trikomi/core/ui root)`;
  const htmlPath = path.join(appDir, 'index.html');
  const pkgPath = path.join(appDir, 'package.json');
  const viteConfigPath = fs.existsSync(path.join(appDir, 'vite.config.ts'))
    ? path.join(appDir, 'vite.config.ts')
    : path.join(appDir, 'vite.config.js');
  const viteConfigLabel = path.basename(viteConfigPath);
  const tsconfigPath = path.join(appDir, 'tsconfig.json');

  if (fs.existsSync(storePath) || hasStoreDir) {
    checks.push(`PASS file: ${fs.existsSync(storePath) ? 'src/store.ts' : 'src/stores/'} (MobX store)`);
  } else {
    errors.push('MISSING required file: src/store.ts or src/stores/ (MobX store)');
  }

  const requiredFiles = [
    ['src/viewport.ts (pure 3D controller)', viewportPath],
    [appLabel, appPath],
    ['index.html (entry)', htmlPath],
    [viteConfigLabel, viteConfigPath],
    ['tsconfig.json', tsconfigPath],
  ];
  for (const [label, filePath] of requiredFiles) {
    if (fs.existsSync(filePath)) {
      checks.push(`PASS file: ${label}`);
    } else {
      errors.push(`MISSING required file: ${label}`);
    }
  }

  if (cssFiles.length > 0) {
    checks.push(`PASS css: ${cssFiles.join(', ')}`);
  } else {
    errors.push('MISSING CSS file in src/*.css');
  }

  // 2. Config wired to @trikomi/core/ui
  for (const [label, cfgPath] of [
    [viteConfigLabel, viteConfigPath],
    ['tsconfig.json', tsconfigPath],
  ]) {
    if (!fs.existsSync(cfgPath)) continue;
    const cfg = fs.readFileSync(cfgPath, 'utf8');
    if (JSX_IMPORT_SOURCE_REGEX.test(cfg)) {
      checks.push(`PASS config: ${label} sets jsxImportSource to @trikomi/core/ui`);
    } else {
      errors.push(`CONFIG violation in ${label} — must set jsxImportSource: '@trikomi/core/ui'`);
    }
  }

  // 3. Zero-React & zero-hook checks across all non-excluded src files
  for (const rel of sourceFiles) {
    if (excluded.has(rel)) {
      warnings.push(`EXCLUDED legacy side-entry file: src/${rel}`);
      continue;
    }
    const code = stripCommentsPreservingLines(fs.readFileSync(path.join(srcDir, rel), 'utf8'));

    if (REACT_IMPORT_REGEX.test(code)) {
      errors.push(`REACT IMPORT violation in src/${rel}:${findLine(code, REACT_IMPORT_REGEX)} — @trikomi/core/ui apps must have zero React imports`);
    }

    for (const rule of FORBIDDEN_UI_PATTERNS) {
      if (rule.regex.test(code)) {
        errors.push(`CONTRACT violation in src/${rel}:${findLine(code, rule.regex)} — forbids ${rule.name}`);
      }
    }

    // Component-level lifecycle hygiene for @trikomi/core/ui
    if (rel.endsWith('.tsx') || rel.endsWith('.jsx')) {
      const rawReactionRe = /\b(?<!createTracked)(reaction|autorun)\s*\(/;
      if (rawReactionRe.test(code)) {
        errors.push(
          `LIFECYCLE violation in src/${rel}:${findLine(code, rawReactionRe)} — use createTrackedReaction() inside components so reactions auto-dispose`
        );
      }
      if (/\baddEventListener\s*\(/.test(code) && !/\bonCleanup\s*\(/.test(code)) {
        warnings.push(
          `LIFECYCLE warning in src/${rel}:${findLine(code, /\baddEventListener\s*\(/)} — uses addEventListener() without onCleanup()`
        );
      }

      // Reactivity hygiene: flag non-reactive `style={{ ...: state.x / *Store.x }}`
      // or `<For>` callback item color/style props passed without `() => ...`.
      const lines = code.split('\n');
      const staticStyleStoreRe = /style=\{\{[^}]*:\s*(?!\(\s*\)\s*=>)(?:[A-Za-z_][A-Za-z0-9_]*(?:Store|store)|state)\.[A-Za-z_][A-Za-z0-9_]*/;
      const staticForColorRe = /(?:backgroundColor|background|borderColor|color)\s*:\s*(?!\(\s*\)\s*=>)[A-Za-z_][A-Za-z0-9_]*\.(?:color|textColor|hex|fill|stroke|bg|active)\b/;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (staticStyleStoreRe.test(line)) {
          errors.push(
            `REACTIVITY violation in src/${rel}:${i + 1} — static store/state read inside style={{ ... }} (wrap in () => ...)`
          );
        } else if (staticForColorRe.test(line) && !/=>\s*/.test(line.slice(0, line.search(staticForColorRe) + 2))) {
          // Check only when inside a `style={{ ... }}` single-line or multiline block without an arrow getter
          const ctx = lines.slice(Math.max(0, i - 6), i + 1).join(' ');
          if (/\bstyle=\{\{/.test(ctx) && !/style=\{\(\)\s*=>/.test(ctx)) {
            errors.push(
              `REACTIVITY violation in src/${rel}:${i + 1} — non-reactive item color read inside style={{ ... }} (wrap in () => ... so <For> updates live)`
            );
          }
        }
      }
    }
  }

  // 3b. package.json zero-React dependency check
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
    const foundReactDeps = FORBIDDEN_REACT_DEPS.filter((dep) => dep in allDeps);
    if (foundReactDeps.length > 0) {
      if (excluded.size > 0) {
        warnings.push(
          `DEPS warning in package.json — legacy side-entry still requires: ${foundReactDeps.join(', ')}`
        );
      } else {
        errors.push(
          `DEPS violation in package.json — migrated @trikomi/core/ui app must not depend on: ${foundReactDeps.join(', ')}`
        );
      }
    } else {
      checks.push('PASS deps: package.json has zero React dependencies');
    }
  }

  // 4. MobX store contract
  if (fs.existsSync(storePath)) {
    const storeCode = stripCommentsPreservingLines(fs.readFileSync(storePath, 'utf8'));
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

  // 5. Viewport lifecycle & reaction disposal contract
  if (fs.existsSync(viewportPath)) {
    const vpCode = stripCommentsPreservingLines(fs.readFileSync(viewportPath, 'utf8'));
    if (/\bdispose\s*[:(]/.test(vpCode)) {
      checks.push('PASS lifecycle: src/viewport.ts defines dispose()');
    } else {
      errors.push('LIFECYCLE violation in src/viewport.ts — must expose dispose() cleanup');
    }
    const reactionCount = (vpCode.match(/\b(reaction|autorun)\s*\(/g) || []).length;
    if (reactionCount > 0 && !/disposer|unsubscribe|cleanup/.test(vpCode)) {
      errors.push('LIFECYCLE violation in src/viewport.ts — reaction()/autorun() must store disposers for cleanup');
    }
  }

  return { appName, tier, pass: errors.length === 0, errors, warnings, checks };
}
