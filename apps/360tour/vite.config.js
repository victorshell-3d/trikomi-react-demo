/* eslint-disable */
import { defineConfig } from 'vite';
import fs from 'fs';
import path from 'path';

const localExportPlugin = () => ({
  name: 'local-export-plugin',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url === '/api/save-export-file' && req.method === 'POST') {
        const filePath = req.headers['x-file-path'];
        if (!filePath) {
          res.statusCode = 400;
          return res.end('Missing x-file-path header');
        }
        const fullPath = path.resolve(__dirname, 'export', filePath);
        const dir = path.dirname(fullPath);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        const writeStream = fs.createWriteStream(fullPath);
        req.pipe(writeStream);
        req.on('end', () => { res.statusCode = 200; res.end('Saved'); });
        req.on('error', () => { res.statusCode = 500; res.end('Error saving file'); });
        return;
      }
      next();
    });
  }
});

const serveSecurityTxtPlugin = () => ({
  name: "serve-security-txt",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url === "/packages/core/dist/security.txt") {
        const targetPath = path.resolve(__dirname, "../../../trikomi/packages/core/dist/security.txt");
        if (fs.existsSync(targetPath)) {
          res.setHeader("Content-Type", "text/plain");
          res.end(fs.readFileSync(targetPath));
          return;
        }
      }
      next();
    });
  }
});

export default defineConfig(({ command }) => {
  const isDev = command === 'serve';
  const localSdkRoot = path.resolve(__dirname, '../../../trikomi/packages');
  const localCoreEntry = path.resolve(localSdkRoot, 'core/src/index.ts');
  const useLocalSdk = isDev && (fs.existsSync(localCoreEntry) || process.env.USE_LOCAL_SDK === 'true');
  const dynamicAlias = useLocalSdk ? {
    '@trikomi/core/8thwall': path.resolve(localSdkRoot, '8thwall/src/index.ts'),
    '@trikomi/core/sportswear': path.resolve(localSdkRoot, 'sportswear/src/index.ts'),
    '@trikomi/core/face-mocap': path.resolve(localSdkRoot, 'face-mocap/src/index.ts'),
    '@trikomi/core/eyewear': path.resolve(localSdkRoot, 'eyewear/src/index.ts'),
    '@trikomi/core/tour': path.resolve(localSdkRoot, 'tour/src/index.ts'),
    '@trikomi/core/viewer': path.resolve(localSdkRoot, 'viewer/src/index.ts'),
    '@trikomi/core/ui/jsx-runtime': path.resolve(localSdkRoot, 'ui/src/jsx-runtime.ts'),
    '@trikomi/core/ui/jsx-dev-runtime': path.resolve(localSdkRoot, 'ui/src/jsx-dev-runtime.ts'),
    '@trikomi/core/ui': path.resolve(localSdkRoot, 'ui/src/index.ts'),
    '@trikomi/core/box': path.resolve(localSdkRoot, 'box/src/index.ts'),
    '@trikomi/core': localCoreEntry,
    '@runtime-sdk/core': path.resolve(__dirname, '../../../trikomi-runtime/packages/core/src/index.ts'),
    '@trikomi/tour': path.resolve(localSdkRoot, 'tour/src/index.ts')
  } : {};

  return {
    base: process.env.VITE_BASE_URL || '/',
    publicDir: '../../public',
    build: {
      outDir: '../../dist/360tour',
      emptyOutDir: true,
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          widget: path.resolve(__dirname, 'widget-demo.html'),
        }
      }
    },
    resolve: {
      alias: dynamicAlias,
      dedupe: ['three', 'mobx']
    },
    esbuild: {
      jsx: 'automatic',
      jsxImportSource: '@trikomi/core/ui',
    },
    plugins: [
      localExportPlugin(),
      ...(useLocalSdk ? [serveSecurityTxtPlugin()] : [])
    ],
    optimizeDeps: {
      exclude: ['@trikomi/core', '@trikomi/tour', '@trikomi/core/ui']
    },
    server: {
      port: 5175,
      proxy: {
        '/storage': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        }
      }
    }
  };
});
