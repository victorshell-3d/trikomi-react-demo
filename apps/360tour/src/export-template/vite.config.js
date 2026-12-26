/* eslint-disable */
import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  base: '/',
  root: resolve(__dirname),
  resolve: {
    dedupe: ['three', 'mobx'],
  },
  esbuild: {
    jsx: 'automatic',
    jsxImportSource: '@trikomi/core/ui',
  },
  build: {
    outDir: resolve(__dirname, '../../../../public/export-dist'),
    emptyOutDir: true,
    target: 'esnext',
    rollupOptions: {
      input: resolve(__dirname, 'index.html'),
    }
  }
});
