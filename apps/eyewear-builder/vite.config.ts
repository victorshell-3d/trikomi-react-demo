import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';

const serveSecurityTxtPlugin = () => ({
  name: 'serve-security-txt',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url === '/packages/core/dist/security.txt') {
        const targetPath = path.resolve(__dirname, '../../../trikomi/packages/core/dist/security.txt');
        if (fs.existsSync(targetPath)) {
          const content = fs.readFileSync(targetPath);
          res.setHeader('Content-Type', 'text/plain');
          res.end(content);
          return;
        }
      }
      next();
    });
  }
});

export default defineConfig(({ command }) => {
  const isDev = command === 'serve';
  const localCoreEntry = path.resolve(__dirname, '../../../trikomi/packages/core/src/index.ts');
  const useLocalSdk = isDev && (fs.existsSync(localCoreEntry) || process.env.USE_LOCAL_SDK === 'true');
  const dynamicAlias = useLocalSdk
    ? {
        '@trikomi/core/eyewear': path.resolve(__dirname, '../../../trikomi/packages/eyewear/src/index.ts'),
        '@trikomi/core': localCoreEntry
      }
    : {};

  return {
    base: process.env.VITE_BASE_URL || '/',
    publicDir: '../../public',
    build: {
      outDir: '../../dist/eyewear-builder',
      emptyOutDir: true
    },
    resolve: {
      alias: dynamicAlias
    },
    plugins: [react(), ...(useLocalSdk ? [serveSecurityTxtPlugin()] : [])],
    assetsInclude: ['**/*.gltf', '**/*.glb', '**/*.hdr', '**/*.exr', '**/*.obj']
  };
});
