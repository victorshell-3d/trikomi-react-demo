import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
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
  const localCoreEntry = path.resolve(__dirname, '../../../trikomi/packages/core/src/index.ts');
  const useLocalSdk = isDev && (fs.existsSync(localCoreEntry) || process.env.USE_LOCAL_SDK === 'true');
  const dynamicAlias = useLocalSdk ? {
    '@trikomi/core/8thwall': path.resolve(__dirname, '../../../trikomi/packages/8thwall/src/index.ts'),
    '@trikomi/core/sportswear': path.resolve(__dirname, '../../../trikomi/packages/sportswear/src/index.ts'),
    '@trikomi/core/face-mocap': path.resolve(__dirname, '../../../trikomi/packages/face-mocap/src/index.ts'),
    '@trikomi/core/eyewear': path.resolve(__dirname, '../../../trikomi/packages/eyewear/src/index.ts'),
    '@trikomi/core/tour': path.resolve(__dirname, '../../../trikomi/packages/tour/src/index.ts'),
    '@trikomi/core/viewer': path.resolve(__dirname, '../../../trikomi/packages/viewer/src/index.ts'),
    '@trikomi/core/box': path.resolve(__dirname, '../../../trikomi/packages/box/src/index.ts'),
    '@trikomi/core': path.resolve(__dirname, '../../../trikomi/packages/core/src/index.ts'),
    '@trikomi/box': path.resolve(__dirname, '../../../trikomi/packages/box/src/index.ts'),
    '@runtime-sdk/core': path.resolve(__dirname, '../../../trikomi-runtime/packages/core/src/index.ts')
  } : {};

  return {
    base: process.env.VITE_BASE_URL || '/',
    publicDir: '../../public',
    build: {
      outDir: '../../dist/box-configurator',
      emptyOutDir: true
    },
    define: {
      
      
      
    },
    
    resolve: {
      alias: dynamicAlias,
      dedupe: ['three', 'mobx']
    },
    plugins: [react(), ...(useLocalSdk ? [serveSecurityTxtPlugin()] : [])],
    assetsInclude: ['**/*.gltf', '**/*.glb', '**/*.hdr', '**/*.exr', '**/*.obj'],
    optimizeDeps: {
      include: ['svg2pdf.js > svgpath', 'svg2pdf.js > cssesc'],
      exclude: ['@trikomi/core']
    }
  };
});
