import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { APP_CONFIGS } from './config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const DIST_ROOT = path.join(REPO_ROOT, 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.exr': 'application/octet-stream',
  '.task': 'application/octet-stream',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

function parseArgs(argv) {
  const opts = {
    apps: Object.keys(APP_CONFIGS),
    maxClicks: 14,
    outDir: path.join(REPO_ROOT, 'audit-report'),
    cdpUrl: null,
    width: 1280,
    height: 720,
  };
  for (const arg of argv) {
    if (arg.startsWith('--app=')) opts.apps = arg.slice(6).split(',').map((s) => s.trim()).filter(Boolean);
    else if (arg.startsWith('--max-clicks=')) opts.maxClicks = Math.max(1, Number(arg.slice(13)) || 14);
    else if (arg.startsWith('--out=')) opts.outDir = path.resolve(arg.slice(6));
    else if (arg.startsWith('--cdp-url=')) opts.cdpUrl = arg.slice(10).replace(/\/$/, '');
    else if (arg === '--mobile') { opts.width = 390; opts.height = 844; }
  }
  return opts;
}

function startStaticServer(initialRoot) {
  let activeRoot = initialRoot;
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let fp = path.join(activeRoot, urlPath === '/' ? 'index.html' : urlPath);
    if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
      const idx = path.join(fp, 'index.html');
      if (fs.existsSync(idx)) fp = idx;
      else { res.writeHead(404); res.end('Not found'); return; }
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(fp).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({
        port: server.address().port,
        setRoot: (d) => { activeRoot = d; },
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

async function connectCdp(cdpUrl, outDir) {
  let chrome = null;
  let baseUrl = cdpUrl;
  if (!baseUrl) {
    const profileDir = path.join(outDir, '.chrome-profile-ux');
    fs.mkdirSync(profileDir, { recursive: true });
    const port = 9265 + Math.floor(Math.random() * 25);
    chrome = spawn('/usr/bin/google-chrome', [
      `--user-data-dir=${profileDir}`,
      `--remote-debugging-port=${port}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--window-size=1280,720',
      'about:blank',
    ], { stdio: 'ignore', env: { ...process.env } });
    baseUrl = `http://127.0.0.1:${port}`;
  }
  let wsUrl = '';
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${baseUrl}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find((t) => t.type === 'page');
        if (page?.webSocketDebuggerUrl) { wsUrl = page.webSocketDebuggerUrl; break; }
      }
    } catch { /* retry */ }
    await sleep(250);
  }
  if (!wsUrl) {
    chrome?.kill();
    throw new Error(`Could not connect to Chrome CDP at ${baseUrl}`);
  }
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0;
  const pending = new Map();
  const listeners = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      for (const fn of listeners.get(msg.method)) fn(msg.params);
    }
  };
  return {
    send: (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    }),
    on: (method, fn) => {
      if (!listeners.has(method)) listeners.set(method, []);
      listeners.get(method).push(fn);
    },
    close: () => { ws.close(); chrome?.kill(); },
  };
}

async function getStateSignature(send) {
  const domRes = await send('Runtime.evaluate', {
    expression: `(() => {
      const classes = [...document.querySelectorAll('[aria-selected="true"], [aria-expanded="true"], .active, .trikomi-pill--active, .trikomi-rail__item--active, .specimen-tab.active')]
        .map((e) => (e.tagName + ':' + (e.textContent || '').trim().slice(0, 24))).join('|');
      return JSON.stringify({
        url: location.href,
        textLen: (document.body.innerText || '').length,
        classes,
        toast: [...document.querySelectorAll('[role="status"], .toast, .trikomi-toast')].map((e) => e.textContent).join('|'),
      });
    })()`,
    returnByValue: true,
  });
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  return {
    domHash: hash(domRes.result?.value || ''),
    screenHash: hash(shot.data || ''),
  };
}

async function runA11yAudit(send) {
  const res = await send('Runtime.evaluate', {
    expression: `(() => {
      const unlabeled = [];
      for (const btn of document.querySelectorAll('button, [role="button"]')) {
        const r = btn.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) continue;
        const st = getComputedStyle(btn);
        if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) < 0.1) continue;
        const text = (btn.textContent || '').trim();
        const label = btn.getAttribute('aria-label') || btn.getAttribute('title') || '';
        if (!text && !label) {
          unlabeled.push(btn.className ? String(btn.className).slice(0, 40) : 'button');
        }
      }
      return { unlabeledButtons: unlabeled.slice(0, 20), totalUnlabeled: unlabeled.length };
    })()`,
    returnByValue: true,
  });
  return res.result?.value || { unlabeledButtons: [], totalUnlabeled: 0 };
}

async function testCanvasDrag(send, width, height) {
  const before = await getStateSignature(send);
  const cx = Math.round(width * 0.5);
  const cy = Math.round(height * 0.45);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 5; i++) {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx + i * 24, y: cy - i * 6, button: 'left' });
    await sleep(35);
  }
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx + 120, y: cy - 30, button: 'left', clickCount: 1 });
  await sleep(350);
  const after = await getStateSignature(send);
  return {
    responded: after.screenHash !== before.screenHash || after.domHash !== before.domHash,
    screenChanged: after.screenHash !== before.screenHash,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(opts.outDir, { recursive: true });
  const server = await startStaticServer(DIST_ROOT);
  const cdp = await connectCdp(opts.cdpUrl, opts.outDir);

  let jsExceptions = [];
  cdp.on('Runtime.exceptionThrown', (p) => {
    jsExceptions.push(p.exceptionDetails?.text || 'Uncaught exception');
  });

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  const summary = [];
  try {
    for (const appName of opts.apps) {
      const cfg = APP_CONFIGS[appName];
      if (!cfg) continue;
      const appDist = path.join(DIST_ROOT, cfg.distDir);
      if (!fs.existsSync(appDist)) continue;
      server.setRoot(appDist);

      const url = `http://127.0.0.1:${server.port}/${cfg.baseQuery}`;
      jsExceptions = [];
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: opts.width,
        height: opts.height,
        deviceScaleFactor: 1,
        mobile: opts.width < 600,
      });
      await cdp.send('Page.navigate', { url });
      await sleep(cfg.waitMs || 3200);

      // 1. Accessibility quick check
      const a11y = await runA11yAudit(cdp.send);

      // 2. Canvas drag responsiveness check
      const canvasDrag = await testCanvasDrag(cdp.send, opts.width, opts.height);

      // 3. Discover visible safe interactive controls (skip download/share/external/fullscreen/AR)
      const listRes = await cdp.send('Runtime.evaluate', {
        expression: `(() => {
          const skip = /share|export|pdf|download|snapshot|screenshot|fullscreen|8thar|try on|cart|save design/i;
          const out = [];
          const els = [...document.querySelectorAll('button, [role="tab"]')];
          for (let i = 0; i < els.length; i++) {
            const el = els[i];
            if (el.disabled) continue;
            const r = el.getBoundingClientRect();
            if (r.width < 12 || r.height < 12 || r.top < 0 || r.bottom > window.innerHeight || r.left < 0 || r.right > window.innerWidth) continue;
            const st = getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) < 0.2) continue;
            const label = ((el.textContent || '').replace(/\\s+/g, ' ').trim() || el.getAttribute('aria-label') || el.getAttribute('title') || ('btn-' + i)).slice(0, 40);
            if (skip.test(label)) continue;
            el.setAttribute('data-ux-audit-idx', String(i));
            out.push({ idx: i, label });
          }
          return out.slice(0, ${opts.maxClicks});
        })()`,
        returnByValue: true,
      });

      const controls = listRes.result?.value || [];
      const controlResults = [];
      let responsiveCount = 0;
      let noOpCount = 0;
      let detachedCount = 0;

      for (const ctrl of controls) {
        const existsRes = await cdp.send('Runtime.evaluate', {
          expression: `Boolean(document.querySelector('[data-ux-audit-idx="${ctrl.idx}"]'))`,
          returnByValue: true,
        });
        if (!existsRes.result?.value) {
          detachedCount++;
          controlResults.push({ label: ctrl.label, skipped: 'detached-after-previous-click' });
          continue;
        }
        const before = await getStateSignature(cdp.send);
        await cdp.send('Runtime.evaluate', {
          expression: `(() => { const el = document.querySelector('[data-ux-audit-idx="${ctrl.idx}"]'); el?.click(); return Boolean(el); })()`,
          returnByValue: true,
        });
        await sleep(320);
        const after = await getStateSignature(cdp.send);
        const changed = after.domHash !== before.domHash || after.screenHash !== before.screenHash;
        if (changed) responsiveCount++;
        else noOpCount++;
        controlResults.push({
          label: ctrl.label,
          changed,
          domChanged: after.domHash !== before.domHash,
          screenChanged: after.screenHash !== before.screenHash,
        });
      }

      const testedCount = controls.length - detachedCount;
      console.log(
        `[${appName}] canvasDrag=${canvasDrag.responded ? 'OK' : 'NO-CHANGE'} | controls=${responsiveCount}/${testedCount} reacted (${noOpCount} no-op, ${detachedCount} detached) | unlabeled=${a11y.totalUnlabeled} | jsErrors=${jsExceptions.length}`
      );

      summary.push({
        app: appName,
        viewport: `${opts.width}×${opts.height}`,
        canvasDrag,
        a11y,
        jsExceptions: [...jsExceptions],
        controlsTested: controls.length,
        responsiveCount,
        noOpCount,
        controlResults,
      });
    }
  } finally {
    cdp.close();
    await server.close();
  }

  const outFile = path.join(opts.outDir, 'behavior-report.json');
  fs.writeFileSync(outFile, JSON.stringify({ generatedAt: new Date().toISOString(), summary }, null, 2));
  console.log(`\nBehavior report saved: ${outFile}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
