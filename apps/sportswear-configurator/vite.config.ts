import { defineConfig } from 'vite'
import fs from 'fs'
import path from 'path'



// https://vite.dev/config/

const serveSecurityTxtPlugin = () => ({
  name: "serve-security-txt",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url === "/packages/core/dist/security.txt") {
        const targetPath = path.resolve(__dirname, "../../../trikomi/packages/core/dist/security.txt");
        if (fs.existsSync(targetPath)) {
          const content = fs.readFileSync(targetPath);
          res.setHeader("Content-Type", "text/plain");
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
  const localSdkRoot = path.resolve(__dirname, '../../../trikomi/packages');
  const localSportswearEntry = path.resolve(localSdkRoot, 'sportswear/src/index.ts');
  const useLocalSdk = isDev && (fs.existsSync(localSportswearEntry) || process.env.USE_LOCAL_SDK === 'true');
  const dynamicAlias = useLocalSdk ? {
    '@trikomi/core/8thwall': path.resolve(localSdkRoot, '8thwall/src/index.ts'),
    '@trikomi/core/sportswear': localSportswearEntry,
    '@trikomi/core/face-mocap': path.resolve(localSdkRoot, 'face-mocap/src/index.ts'),
    '@trikomi/core/eyewear': path.resolve(localSdkRoot, 'eyewear/src/index.ts'),
    '@trikomi/core/tour': path.resolve(localSdkRoot, 'tour/src/index.ts'),
    '@trikomi/core/viewer': path.resolve(localSdkRoot, 'viewer/src/index.ts'),
    '@trikomi/core/ui/jsx-runtime': path.resolve(localSdkRoot, 'ui/src/jsx-runtime.ts'),
    '@trikomi/core/ui/jsx-dev-runtime': path.resolve(localSdkRoot, 'ui/src/jsx-dev-runtime.ts'),
    '@trikomi/core/ui': path.resolve(localSdkRoot, 'ui/src/index.ts'),
    '@trikomi/core/box': path.resolve(localSdkRoot, 'box/src/index.ts'),
    '@trikomi/core/studio': path.resolve(localSdkRoot, 'core/src/studio/index.ts'),
    '@trikomi/core': path.resolve(localSdkRoot, 'core/src/index.ts'),
    '@trikomi/sportswear': localSportswearEntry,
    '@runtime-sdk/core': path.resolve(__dirname, '../../../trikomi-runtime/packages/core/src/index.ts')
  } : {};

  return {
    base: process.env.VITE_BASE_URL || '/',
    publicDir: '../../public',
    build: {
      outDir: '../../dist/sportswear-configurator',
      emptyOutDir: true,
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          presetsPreview: path.resolve(__dirname, 'presets-preview.html'),
          widget: path.resolve(__dirname, 'widget-demo.html'),
        }
      }
    },
    define: {
      
      
      
    },
    
    resolve: {
      alias: dynamicAlias,
      dedupe: ['three', 'mobx']
    },
    esbuild: {
      jsx: 'automatic',
      jsxImportSource: '@trikomi/core/ui',
    },
    plugins: [...(useLocalSdk ? [serveSecurityTxtPlugin()] : [])],
    assetsInclude: ['**/*.gltf', '**/*.glb', '**/*.hdr', '**/*.exr', '**/*.obj'],
    optimizeDeps: {
      exclude: ['@trikomi/core', '@trikomi/sportswear', '@trikomi/core/ui']
    }
  };
});
