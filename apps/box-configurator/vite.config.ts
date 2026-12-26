import { defineConfig } from 'vite'
import fs from 'fs'
import path from 'path'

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
      if (req.url === "/__save-thumbnail" && req.method === "POST") {
        let body = "";
        req.on("data", (chunk) => { body += chunk; });
        req.on("end", () => {
          try {
            const { id, dataUrl } = JSON.parse(body);
            const safeId = String(id).replace(/[^a-zA-Z0-9_-]/g, "");
            const base64 = String(dataUrl).replace(/^data:image\/\w+;base64,/, "");
            const outDir = path.resolve(__dirname, "../../public/thumbnails");
            fs.mkdirSync(outDir, { recursive: true });
            fs.writeFileSync(path.join(outDir, `${safeId}.webp`), Buffer.from(base64, "base64"));
            res.statusCode = 200;
            res.end("ok");
          } catch (err) {
            res.statusCode = 500;
            res.end(String(err));
          }
        });
        return;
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
    '@trikomi/box': path.resolve(localSdkRoot, 'box/src/index.ts'),
    '@runtime-sdk/core': path.resolve(__dirname, '../../../trikomi-runtime/packages/core/src/index.ts')
  } : {};

  return {
    base: process.env.VITE_BASE_URL || '/',
    publicDir: '../../public',
    build: {
      outDir: '../../dist/box-configurator',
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
    plugins: [...(useLocalSdk ? [serveSecurityTxtPlugin()] : [])],
    assetsInclude: ['**/*.gltf', '**/*.glb', '**/*.hdr', '**/*.exr', '**/*.obj'],
    optimizeDeps: {
      exclude: ['@trikomi/core', '@trikomi/box', '@trikomi/core/ui']
    }
  };
});
