import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.THUMB_PORT || 3333);
const OUT_DIR = path.resolve(__dirname, '../../../public/thumbnails');

fs.mkdirSync(OUT_DIR, { recursive: true });

let savedCount = 0;

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    });
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    sendJson(res, 200, { ok: true, outDir: OUT_DIR, savedCount });
    return;
  }

  if (req.method === 'POST' && req.url === '/save') {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const body = Buffer.concat(chunks).toString('utf8');
        const parsed = JSON.parse(body);
        const rawId = typeof parsed.id === 'string' ? parsed.id : '';
        const dataUrl = typeof parsed.dataUrl === 'string' ? parsed.dataUrl : '';
        const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

        if (!safeId || !dataUrl.startsWith('data:image/')) {
          sendJson(res, 400, { ok: false, error: 'Invalid id or dataUrl' });
          return;
        }

        const base64 = dataUrl.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
        const buffer = Buffer.from(base64, 'base64');
        const outPath = path.join(OUT_DIR, `${safeId}.webp`);
        fs.writeFileSync(outPath, buffer);
        savedCount += 1;
        console.log(`[${savedCount}] Saved ${safeId}.webp (${(buffer.length / 1024).toFixed(1)} KB)`);
        sendJson(res, 200, { ok: true, id: safeId, bytes: buffer.length, savedCount });
      } catch (err) {
        console.error('Failed to save thumbnail:', err);
        sendJson(res, 500, { ok: false, error: String(err) });
      }
    });
    return;
  }

  sendJson(res, 404, { ok: false, error: 'Not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Thumbnail receiver listening at http://127.0.0.1:${PORT}`);
  console.log(`Saving 300x300 WebP thumbnails to: ${OUT_DIR}`);
});
