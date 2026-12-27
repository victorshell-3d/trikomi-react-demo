import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const DEMO_ROOT = path.resolve(__dirname, '..');
const TRIKOMI_PACKAGES_DIR = path.resolve(DEMO_ROOT, '../trikomi/packages');
const TRIKOMI_RUNTIME_ROOT = path.resolve(DEMO_ROOT, '../trikomi-runtime');
const TRIKOMI_STUDIO_ROOT = path.resolve(DEMO_ROOT, '../trikomi-studio');

function collectAllPluginFiles(): string[] {
  return collectTsFiles(TRIKOMI_PACKAGES_DIR).filter(
    (f) => f.endsWith('Plugin.ts') && !f.endsWith('ViewerPlugin.ts') && !f.endsWith('IViewerPlugin.ts')
  );
}

function collectTsFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      results.push(...collectTsFiles(fullPath));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Architecture Audit', () => {
  it('forbids "as any" and "as unknown" across all apps in trikomi-demo', () => {
    const appsDir = path.join(DEMO_ROOT, 'apps');
    const files = collectTsFiles(appsDir);
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\bas\s+(any|unknown)\b/.test(content)) {
        violations.push(path.relative(DEMO_ROOT, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids importing @trikomi/core/dist directly in trikomi-demo apps', () => {
    const appsDir = path.join(DEMO_ROOT, 'apps');
    const files = collectTsFiles(appsDir);
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/from\s+['"][^'"]*@trikomi\/core\/dist/.test(content)) {
        violations.push(path.relative(DEMO_ROOT, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids "as any" and "as unknown" across trikomi-runtime apps and packages', () => {
    const files = [
      ...collectTsFiles(path.join(TRIKOMI_RUNTIME_ROOT, 'apps')),
      ...collectTsFiles(path.join(TRIKOMI_RUNTIME_ROOT, 'packages')),
    ];
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\bas\s+(any|unknown)\b/.test(content)) {
        violations.push(path.relative(TRIKOMI_RUNTIME_ROOT, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids importing @trikomi/core/dist directly in trikomi-runtime', () => {
    const files = [
      ...collectTsFiles(path.join(TRIKOMI_RUNTIME_ROOT, 'apps')),
      ...collectTsFiles(path.join(TRIKOMI_RUNTIME_ROOT, 'packages')),
    ];
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/from\s+['"][^'"]*@trikomi\/core\/dist/.test(content)) {
        violations.push(path.relative(TRIKOMI_RUNTIME_ROOT, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids "as any" and "as unknown" across trikomi-studio', () => {
    const files = collectTsFiles(path.join(TRIKOMI_STUDIO_ROOT, 'src'));
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\bas\s+(any|unknown)\b/.test(content)) {
        violations.push(path.relative(TRIKOMI_STUDIO_ROOT, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids importing @trikomi/core/dist directly in trikomi-studio', () => {
    const files = collectTsFiles(path.join(TRIKOMI_STUDIO_ROOT, 'src'));
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/from\s+['"][^'"]*@trikomi\/core\/dist/.test(content)) {
        violations.push(path.relative(TRIKOMI_STUDIO_ROOT, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids "as any" and "as unknown" in trikomi core plugins', () => {
    const files = collectAllPluginFiles();
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\bas\s+(any|unknown)\b/.test(content)) {
        violations.push(path.basename(file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids "as any" and "as unknown" across all trikomi packages', () => {
    const packagesDir = path.resolve(DEMO_ROOT, '../trikomi/packages');
    const files = collectTsFiles(packagesDir);
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\bas\s+(any|unknown)\b/.test(content)) {
        violations.push(path.relative(packagesDir, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('ensures every plugin in trikomi extends ViewerPlugin and defines id', () => {
    const files = collectAllPluginFiles();
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const extendsViewerPlugin = /extends\s+ViewerPlugin\b/.test(content);
      const hasId = /\breadonly\s+id\s*=/.test(content);
      if (!extendsViewerPlugin || !hasId) {
        violations.push(
          `${path.basename(file)} (extendsViewerPlugin=${extendsViewerPlugin}, hasId=${hasId})`
        );
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids viewer.store access inside trikomi plugins', () => {
    const files = collectAllPluginFiles();
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\bstore\b\s*\./.test(content)) {
        violations.push(path.basename(file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids trivial plain get/set wrappers without business logic in trikomi plugins', () => {
    const files = collectAllPluginFiles();
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const trivialGetterRegex = /get\s+(\w+)\s*\([^)]*\)[\s\S]*?\{\s*return\s+this\._\1\s*;\s*\}/g;
      let match: RegExpExecArray | null;
      while ((match = trivialGetterRegex.exec(content)) !== null) {
        const propName = match[1];
        const hasSetter = new RegExp(`set\\s+${propName}\\s*\\(`).test(content);
        if (!hasSetter) {
          violations.push(`${path.basename(file)}: get ${propName}()`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids requestRender() calls inside trikomi plugins', () => {
    const files = collectAllPluginFiles();
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/requestRender\s*\(/.test(content)) {
        violations.push(path.basename(file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('ensures reactions in trikomi plugins are grouped (<=3) and wrapped in addDisposer', () => {
    const files = collectAllPluginFiles();
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const reactionMatches = content.match(/\breaction\s*\(/g) || [];
      const disposerMatches = content.match(/addDisposer\s*\(\s*reaction\s*\(/g) || [];
      if (reactionMatches.length > 3) {
        violations.push(`${path.basename(file)}: ${reactionMatches.length} reactions (group by domain <= 3)`);
      }
      if (reactionMatches.length > disposerMatches.length) {
        violations.push(`${path.basename(file)}: reaction() not wrapped in addDisposer()`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids plugin-specific state properties in ViewerStore (plugins own their own state)', () => {
    const viewerStorePath = path.join(TRIKOMI_PACKAGES_DIR, 'core/src/store/ViewerStore.ts');
    expect(fs.existsSync(viewerStorePath)).toBe(true);
    const content = fs.readFileSync(viewerStorePath, 'utf8');
    const forbiddenPluginProps = ['progressiveShadowEnabled'];
    const violations = forbiddenPluginProps.filter((prop) => new RegExp(`\\b${prop}\\b`).test(content));
    expect(violations).toEqual([]);
  });

  it('forbids reactions in ViewerStore (ViewerStore is global scene config only)', () => {
    const viewerStorePath = path.join(TRIKOMI_PACKAGES_DIR, 'core/src/store/ViewerStore.ts');
    expect(fs.existsSync(viewerStorePath)).toBe(true);
    const content = fs.readFileSync(viewerStorePath, 'utf8');
    expect(/\breaction\s*\(/.test(content)).toBe(false);
  });

  it('ensures plugins using makeObservable include enabled as observable', () => {
    const files = collectAllPluginFiles();
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/makeObservable\s*\(/.test(content) && !/\benabled\s*:\s*observable\b/.test(content)) {
        violations.push(path.basename(file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids computed getters reading non-observable Three.js properties in trikomi plugins', () => {
    const files = collectAllPluginFiles();
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const computedProps = [...content.matchAll(/\b(\w+)\s*:\s*computed\b/g)].map((m) => m[1]);
      for (const prop of computedProps) {
        const getterMatch = content.match(new RegExp(`get\\s+${prop}\\s*\\([^)]*\\)[^{]*\\{([^}]*)\\}`));
        if (
          getterMatch &&
          (/this\.\w+[\w.?]*\.value\b/.test(getterMatch[1]) ||
            /this\.(?!_)\w+\?\.\w+/.test(getterMatch[1]))
        ) {
          violations.push(`${path.basename(file)}: get ${prop}()`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('ensures post-processing plugins call updatePostProcessing() when enabled changes', () => {
    const files = collectAllPluginFiles();
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/setupPostProcessing\s*\(/.test(content) && !/updatePostProcessing\s*\(/.test(content)) {
        violations.push(path.basename(file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('ensures GridHelperPlugin and MeasurementPlugin default to disabled/hidden', () => {
    const gridPath = path.join(TRIKOMI_PACKAGES_DIR, 'core/src/engine/plugins/GridHelperPlugin.ts');
    const measurePath = path.join(TRIKOMI_PACKAGES_DIR, 'core/src/engine/plugins/MeasurementPlugin.ts');
    const gridContent = fs.readFileSync(gridPath, 'utf8');
    const measureContent = fs.readFileSync(measurePath, 'utf8');
    expect(/\benabled\s*=\s*false\b/.test(gridContent)).toBe(true);
    expect(/\benabled\s*=\s*false\b/.test(measureContent)).toBe(true);
  });

  it('ensures post-processing plugins use observable/uniform defaults instead of hardcoded numbers in setupPostProcessing', () => {
    const files = collectAllPluginFiles();
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const setupMatch = content.match(/setupPostProcessing\s*\([^)]*\)[^{]*\{([\s\S]*?)\n  \}/);
      if (setupMatch && /\b(bloom|dof|ssr|ssgi)\s*\([^)]*,\s*\d+(\.\d+)?/.test(setupMatch[1])) {
        violations.push(path.basename(file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('ensures every app uses its own matching logo from root index.html in its UI header/sidebar and favicon', () => {
    const rootIndexPath = path.join(DEMO_ROOT, 'index.html');
    const rootHtml = fs.readFileSync(rootIndexPath, 'utf8');
    const cardRegex = /<a[^>]*href="\/apps\/([^/"]+)\/index\.html"[^>]*>[\s\S]*?<img[^>]*src="\.\/(logos\/[^"]+)"/g;
    const entries = [...rootHtml.matchAll(cardRegex)];
    expect(entries.length).toBeGreaterThan(0);

    const collectUiFiles = (dir: string): string[] => {
      if (!fs.existsSync(dir)) return [];
      const out: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...collectUiFiles(full));
        else if (/\.(tsx|jsx)$/.test(entry.name) && entry.name !== 'capture-thumbs.tsx') out.push(full);
      }
      return out;
    };

    const violations: string[] = [];
    for (const [, appName, logoPath] of entries) {
      const appDir = path.join(DEMO_ROOT, 'apps', appName);
      const appIndexPath = path.join(appDir, 'index.html');
      if (!fs.existsSync(appIndexPath)) {
        violations.push(`${appName}: missing index.html`);
        continue;
      }
      const appHtml = fs.readFileSync(appIndexPath, 'utf8');
      const expectedHref = `%BASE_URL%${logoPath}`;
      if (!appHtml.includes(`rel="icon"`) || !appHtml.includes(`href="${expectedHref}"`)) {
        violations.push(`${appName}: expected favicon href="${expectedHref}"`);
      }
      const logoAssetPath = path.join(DEMO_ROOT, 'public', logoPath);
      if (!fs.existsSync(logoAssetPath)) {
        violations.push(`${appName}: missing logo asset public/${logoPath}`);
      }
      const srcDir = path.join(appDir, 'src');
      const uiFiles = collectUiFiles(srcDir);
      if (uiFiles.length > 0) {
        const extraDirs = new Set<string>();
        for (const f of uiFiles) {
          const text = fs.readFileSync(f, 'utf8');
          for (const m of text.matchAll(/from\s+['"]\.\.\/\.\.\/([^/'"]+)\/src\//g)) {
            extraDirs.add(path.join(DEMO_ROOT, 'apps', m[1], 'src'));
          }
        }
        const allUiFiles = [...uiFiles, ...[...extraDirs].flatMap((d) => collectUiFiles(d))];
        const usesOwnLogo = allUiFiles.some((f) => fs.readFileSync(f, 'utf8').includes(logoPath));
        if (!usesOwnLogo) {
          violations.push(`${appName}: no TSX/JSX component in src/ renders ${logoPath}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('ensures every 3D app displays an Initializing overlay before the initial scene is ready', () => {
    const apps = [
      'viewer',
      'sportswear-configurator',
      'eyewear-tryon',
      '8theye',
      'jewelry-configurator',
      'box-configurator',
    ];
    const collectUiFiles = (dir: string): string[] => {
      if (!fs.existsSync(dir)) return [];
      const out: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...collectUiFiles(full));
        else if (/\.(tsx|jsx)$/.test(entry.name) && entry.name !== 'capture-thumbs.tsx') out.push(full);
      }
      return out;
    };

    const violations: string[] = [];
    for (const appName of apps) {
      const srcDir = path.join(DEMO_ROOT, 'apps', appName, 'src');
      const uiFiles = collectUiFiles(srcDir);
      const extraDirs = new Set<string>();
      for (const f of uiFiles) {
        const text = fs.readFileSync(f, 'utf8');
        for (const m of text.matchAll(/from\s+['"]\.\.\/\.\.\/([^/'"]+)\/src\//g)) {
          extraDirs.add(path.join(DEMO_ROOT, 'apps', m[1], 'src'));
        }
      }
      const allUiFiles = [...uiFiles, ...[...extraDirs].flatMap((d) => collectUiFiles(d))];
      const hasInitOverlay = allUiFiles.some((f) => {
        const text = fs.readFileSync(f, 'utf8');
        return /Initializing|isInitializing|isSceneReady/.test(text);
      });
      if (!hasInitOverlay) {
        violations.push(`${appName}: missing Initializing overlay state before initial scene load`);
      }
    }
    expect(violations).toEqual([]);
  });
});
