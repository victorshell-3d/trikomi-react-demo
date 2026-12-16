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

  it('ensures apps/eyewear-builder is a pure UI wrapper without local builder, store, or data logic', () => {
    const eyewearAppSrc = path.join(DEMO_ROOT, 'apps/eyewear-builder/src');
    expect(fs.existsSync(path.join(eyewearAppSrc, 'builder'))).toBe(false);
    expect(fs.existsSync(path.join(eyewearAppSrc, 'store'))).toBe(false);
    expect(fs.existsSync(path.join(eyewearAppSrc, 'data'))).toBe(false);

    const eyewearCoreSrc = path.join(TRIKOMI_PACKAGES_DIR, 'eyewear/src');
    expect(fs.existsSync(path.join(eyewearCoreSrc, 'builder/EyewearBuilder.ts'))).toBe(true);
    expect(fs.existsSync(path.join(eyewearCoreSrc, 'builder/medialYTopology.ts'))).toBe(true);
    expect(fs.existsSync(path.join(eyewearCoreSrc, 'store/EyewearStore.ts'))).toBe(true);
    expect(fs.existsSync(path.join(eyewearCoreSrc, 'data/presets.ts'))).toBe(true);
    expect(fs.existsSync(path.join(eyewearCoreSrc, 'data/materials.ts'))).toBe(true);
  });

  it('ensures eyewear-builder and box 2D canvases delegate WebGL grid/controller logic to @trikomi/core', () => {
    const gpuCanvasPath = path.join(DEMO_ROOT, 'apps/eyewear-builder/src/components/GpuProfileCanvas.tsx');
    const vectorCanvasPath = path.join(DEMO_ROOT, 'apps/eyewear-builder/src/components/VectorCanvas.tsx');
    const boxHelperPath = path.join(TRIKOMI_PACKAGES_DIR, 'box/src/VectorCanvasHelper.ts');

    for (const p of [gpuCanvasPath, vectorCanvasPath]) {
      const content = fs.readFileSync(p, 'utf8');
      expect(/\bGpuProfileController\b/.test(content)).toBe(true);
      expect(/from\s+['"]@trikomi\/core['"]/.test(content)).toBe(true);
      expect(/gl_FragColor/.test(content)).toBe(false);
    }

    const boxContent = fs.readFileSync(boxHelperPath, 'utf8');
    expect(/\bGpuGridViewport\b/.test(boxContent)).toBe(true);
    expect(/gl_FragColor/.test(boxContent)).toBe(false);
  });
});
