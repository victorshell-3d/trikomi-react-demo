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

export default defineConfig(({ command, mode }) => {
  const forceNpmSdk = mode === 'sdk' || process.env.USE_LOCAL_SDK === 'false';
  const isDev = command === 'serve';
  const localCoreEntry = path.resolve(__dirname, '../../../trikomi/packages/core/src/index.ts');
  const useLocalSdk = !forceNpmSdk && (isDev ? fs.existsSync(localCoreEntry) : process.env.USE_LOCAL_SDK === 'true');
  const dynamicAlias = useLocalSdk
    ? {
        '@trikomi/core/8thwall': path.resolve(__dirname, '../../../trikomi/packages/8thwall/src/index.ts'),
        '@trikomi/core/sportswear': path.resolve(__dirname, '../../../trikomi/packages/sportswear/src/index.ts'),
        '@trikomi/core/face-mocap': path.resolve(__dirname, '../../../trikomi/packages/face-mocap/src/index.ts'),
        '@trikomi/core/eyewear': path.resolve(__dirname, '../../../trikomi/packages/eyewear/src/index.ts'),
        '@trikomi/core/tour': path.resolve(__dirname, '../../../trikomi/packages/tour/src/index.ts'),
        '@trikomi/core/viewer': path.resolve(__dirname, '../../../trikomi/packages/viewer/src/index.ts'),
        '@trikomi/core/box': path.resolve(__dirname, '../../../trikomi/packages/box/src/index.ts'),
        '@trikomi/core': localCoreEntry,
        '@trikomi/eyewear': path.resolve(__dirname, '../../../trikomi/packages/eyewear/src/index.ts'),
        '@runtime-sdk/core': path.resolve(__dirname, '../../../trikomi-runtime/packages/core/src/index.ts')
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
      alias: dynamicAlias,
      dedupe: ['three', 'mobx']
    },
    plugins: [react(), ...(useLocalSdk ? [serveSecurityTxtPlugin()] : [])],
    assetsInclude: ['**/*.gltf', '**/*.glb', '**/*.hdr', '**/*.exr', '**/*.obj']
  };
});
