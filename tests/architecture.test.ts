import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const DEMO_ROOT = path.resolve(__dirname, '..');
const TRIKOMI_PLUGINS_DIR = path.resolve(DEMO_ROOT, '../trikomi/packages/core/src/engine/plugins');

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
  it('forbids "as any" and "as unknown" in box-configurator', () => {
    const files = collectTsFiles(path.join(DEMO_ROOT, 'apps/box-configurator/src'));
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\bas\s+(any|unknown)\b/.test(content)) {
        violations.push(path.relative(DEMO_ROOT, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids "as any" and "as unknown" in trikomi core plugins', () => {
    const files = collectTsFiles(TRIKOMI_PLUGINS_DIR);
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\bas\s+(any|unknown)\b/.test(content)) {
        violations.push(path.basename(file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('ensures every plugin in trikomi extends ViewerPlugin and defines id', () => {
    const files = collectTsFiles(TRIKOMI_PLUGINS_DIR).filter(
      (f) => !f.endsWith('index.ts') && !f.endsWith('.d.ts')
    );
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

  it('ensures plugins own their state instead of calling store.set*', () => {
    const files = collectTsFiles(TRIKOMI_PLUGINS_DIR).filter(
      (f) => !f.endsWith('index.ts') && !f.endsWith('.d.ts')
    );
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\bstore\.set[A-Z]/.test(content)) {
        violations.push(path.basename(file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids trivial plain get/set wrappers without business logic in trikomi plugins', () => {
    const files = collectTsFiles(TRIKOMI_PLUGINS_DIR).filter(
      (f) => !f.endsWith('index.ts') && !f.endsWith('.d.ts')
    );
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
    const files = collectTsFiles(TRIKOMI_PLUGINS_DIR).filter(
      (f) => !f.endsWith('index.ts') && !f.endsWith('.d.ts')
    );
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/requestRender\s*\(/.test(content)) {
        violations.push(path.basename(file));
      }
    }
    expect(violations).toEqual([]);
  });
});
