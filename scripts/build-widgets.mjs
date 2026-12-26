/**
 * Build predictable, versioned single-file Web Component widget bundles
 * for all 6 migrated `@trikomi/core/ui` apps.
 *
 * Output:
 *   dist/widgets/<app>-widget-<version>.js
 *   dist/widgets/manifest.json
 *
 * Usage:
 *   node scripts/build-widgets.mjs            # builds all 6 apps
 *   node scripts/build-widgets.mjs viewer     # builds a single app
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEMO_ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(DEMO_ROOT, 'dist', 'widgets');

const WIDGET_APPS = [
  { app: 'viewer', tag: 'trikomi-viewer', entry: 'src/widget.tsx', attrs: '' },
  { app: 'jewelry-configurator', tag: 'trikomi-jewelry', entry: 'src/widget.tsx', attrs: ' piece="026"' },
  { app: 'eyewear-tryon', tag: 'trikomi-eyewear', entry: 'src/widget.tsx', attrs: '' },
  { app: 'sportswear-configurator', tag: 'trikomi-sportswear', entry: 'src/widget.tsx', attrs: '' },
  { app: 'box-configurator', tag: 'trikomi-box', entry: 'src/widget.tsx', attrs: ' template="box-tuck-end"' },
  { app: '360tour', tag: 'trikomi-tour', entry: 'src/widget.tsx', attrs: '' },
];

const requested = process.argv.slice(2);
const targets = requested.length
  ? WIDGET_APPS.filter((w) => requested.includes(w.app))
  : WIDGET_APPS;

if (targets.length === 0) {
  console.error(`No matching widget app for: ${requested.join(', ')}`);
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const manifest = {};

for (const w of targets) {
  const appDir = path.join(DEMO_ROOT, 'apps', w.app);
  const pkg = JSON.parse(fs.readFileSync(path.join(appDir, 'package.json'), 'utf8'));
  const version = pkg.version || '1.0.0';
  const fileName = `${w.app}-widget-${version}.js`;

  console.log(`\nBuilding ${w.app} -> dist/widgets/${fileName}`);
  await build({
    configFile: false,
    root: appDir,
    publicDir: false,
    logLevel: 'warn',
    resolve: { dedupe: ['three', 'mobx'] },
    esbuild: {
      jsx: 'automatic',
      jsxImportSource: '@trikomi/core/ui',
    },
    build: {
      outDir: OUT_DIR,
      emptyOutDir: false,
      copyPublicDir: false,
      cssCodeSplit: false,
      lib: {
        entry: path.resolve(appDir, w.entry),
        name: w.tag.replace(/-([a-z])/g, (_, c) => c.toUpperCase()),
        formats: ['es'],
        fileName: () => fileName,
      },
      rollupOptions: {
        output: {
          codeSplitting: false,
        },
      },
    },
  });

  const stat = fs.statSync(path.join(OUT_DIR, fileName));
  manifest[w.app] = {
    tag: w.tag,
    version,
    file: fileName,
    bytes: stat.size,
  };

  console.log(`  ✓ ${fileName} (${(stat.size / 1024).toFixed(1)} kB)`);
  console.log(`  Snippet:\n    <script type="module" src="./widgets/${fileName}"></script>\n    <${w.tag}${w.attrs}></${w.tag}>`);
}

fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`\n✓ Wrote dist/widgets/manifest.json (${Object.keys(manifest).length} widget(s))`);
