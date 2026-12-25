import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { VIEWPORTS, APP_CONFIGS } from './config.mjs';
import { getBrowserAuditExpression } from './auditors.mjs';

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

function parseArgs(argv) {
  const opts = {
    apps: [],
    viewports: null,
    cdpUrl: null,
    outDir: path.join(REPO_ROOT, 'audit-report'),
    quick: false,
  };
  for (const arg of argv) {
    if (arg === '--all') opts.apps = Object.keys(APP_CONFIGS);
    else if (arg === '--quick') opts.quick = true;
    else if (arg.startsWith('--app=')) opts.apps = arg.slice(6).split(',').map((s) => s.trim()).filter(Boolean);
    else if (arg.startsWith('--viewports=')) opts.viewports = arg.slice(12).split(',').map((s) => s.trim()).filter(Boolean);
    else if (arg.startsWith('--cdp-url=')) opts.cdpUrl = arg.slice(10).replace(/\/$/, '');
    else if (arg.startsWith('--out=')) opts.outDir = path.resolve(arg.slice(6));
  }
  if (opts.apps.length === 0) opts.apps = Object.keys(APP_CONFIGS);
  return opts;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startStaticServer(initialRoot) {
  let activeRoot = initialRoot;
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let fp = path.join(activeRoot, urlPath === '/' ? 'index.html' : urlPath);
    if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
      const idx = path.join(fp, 'index.html');
      if (fs.existsSync(idx)) fp = idx;
      else {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
    }
    const ext = path.extname(fp).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(fp).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        port: addr.port,
        setRoot: (dir) => { activeRoot = dir; },
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

async function connectCdp(cdpUrl, outDir) {
  let chrome = null;
  let baseUrl = cdpUrl;
  if (!baseUrl) {
    const profileDir = path.join(outDir, '.chrome-profile');
    fs.mkdirSync(profileDir, { recursive: true });
    const debugPort = 9225 + Math.floor(Math.random() * 40);
    chrome = spawn('/usr/bin/google-chrome', [
      `--user-data-dir=${profileDir}`,
      `--remote-debugging-port=${debugPort}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--window-size=1280,720',
      'about:blank',
    ], { stdio: 'ignore', env: { ...process.env } });
    baseUrl = `http://127.0.0.1:${debugPort}`;
  }

  let wsUrl = '';
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${baseUrl}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find((t) => t.type === 'page');
        if (page?.webSocketDebuggerUrl) {
          wsUrl = page.webSocketDebuggerUrl;
          break;
        }
      }
    } catch {
      // retry
    }
    await sleep(250);
  }
  if (!wsUrl) {
    chrome?.kill();
    throw new Error(`Could not connect to Chrome CDP at ${baseUrl}/json/list`);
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
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      for (const fn of listeners.get(msg.method)) fn(msg.params);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const on = (method, fn) => {
    if (!listeners.has(method)) listeners.set(method, []);
    listeners.get(method).push(fn);
  };
  return { send, on, close: () => { ws.close(); chrome?.kill(); } };
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildHtmlReport(report) {
  const errorCount = report.results.reduce((acc, r) => acc + r.issues.filter((i) => i.severity === 'error').length, 0);
  const warnCount = report.results.reduce((acc, r) => acc + r.issues.filter((i) => i.severity === 'warn').length, 0);
  const cards = report.results.map((r) => {
    const errs = r.issues.filter((i) => i.severity === 'error').length;
    const warns = r.issues.filter((i) => i.severity === 'warn').length;
    const issueRows = r.issues.length === 0
      ? '<div class="ok">No automated UI issues detected</div>'
      : r.issues.map((iss) => `
          <div class="issue issue-${iss.severity}">
            <span class="badge">${escapeHtml(iss.severity.toUpperCase())}</span>
            <strong>${escapeHtml(iss.type)}</strong>
            ${iss.element ? `<code>${escapeHtml(iss.element)}</code>` : ''}
            <span>${escapeHtml(iss.message)}</span>
          </div>`).join('');
    return `
      <article class="card" data-app="${escapeHtml(r.app)}" data-status="${errs > 0 ? 'error' : warns > 0 ? 'warn' : 'ok'}">
        <header>
          <div>
            <h3>${escapeHtml(r.app)} — ${escapeHtml(r.flowLabel)}</h3>
            <div class="meta">${escapeHtml(r.viewportLabel)} · ${r.interactiveCount} controls · ${r.durationMs}ms</div>
          </div>
          <div class="counts">
            <span class="pill ${errs ? 'pill-err' : 'pill-ok'}">${errs} errors</span>
            <span class="pill ${warns ? 'pill-warn' : 'pill-ok'}">${warns} warns</span>
          </div>
        </header>
        <a href="screenshots/${escapeHtml(r.screenshot)}" target="_blank">
          <img src="screenshots/${escapeHtml(r.screenshot)}" loading="lazy" alt="${escapeHtml(r.app + ' ' + r.flowId + ' ' + r.viewportId)}" />
        </a>
        <div class="issues">${issueRows}</div>
      </article>`;
  }).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Trikomi Visual Audit Report</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0b0d17; color: #e5e7eb; padding: 24px; }
    h1 { margin: 0 0 8px; font-size: 24px; }
    .summary { display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 20px; align-items: center; }
    .pill { padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: #1f2438; }
    .pill-err { background: rgba(239,68,68,.2); color: #fca5a5; }
    .pill-warn { background: rgba(245,158,11,.2); color: #fcd34d; }
    .pill-ok { background: rgba(16,185,129,.18); color: #6ee7b7; }
    .filters button { background: #181c2e; color: #cbd5e1; border: 1px solid #2b324e; padding: 6px 12px; border-radius: 8px; cursor: pointer; }
    .filters button.active { background: #6366f1; border-color: #818cf8; color: #fff; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 18px; }
    .card { background: #131627; border: 1px solid #252b45; border-radius: 14px; overflow: hidden; display: flex; flex-direction: column; }
    .card header { display: flex; justify-content: space-between; gap: 12px; padding: 12px 14px; border-bottom: 1px solid #1f2438; }
    .card h3 { margin: 0; font-size: 14px; }
    .meta { font-size: 11px; color: #94a3b8; margin-top: 2px; }
    .card img { width: 100%; display: block; background: #070812; max-height: 360px; object-fit: contain; }
    .issues { padding: 10px 14px; display: flex; flex-direction: column; gap: 6px; font-size: 12px; }
    .issue { display: flex; flex-wrap: wrap; gap: 6px; align-items: baseline; padding: 6px 8px; border-radius: 8px; background: #1a1f36; }
    .issue-error { border-left: 3px solid #ef4444; }
    .issue-warn { border-left: 3px solid #f59e0b; }
    .badge { font-size: 10px; font-weight: 700; opacity: .85; }
    code { background: rgba(255,255,255,.08); padding: 1px 5px; border-radius: 4px; font-size: 11px; }
    .ok { color: #6ee7b7; font-size: 12px; }
  </style>
</head>
<body>
  <h1>Trikomi Visual Audit Suite</h1>
  <div class="summary">
    <span class="pill">Generated: ${escapeHtml(report.generatedAt)}</span>
    <span class="pill">${report.results.length} captures</span>
    <span class="pill ${errorCount ? 'pill-err' : 'pill-ok'}">${errorCount} errors</span>
    <span class="pill ${warnCount ? 'pill-warn' : 'pill-ok'}">${warnCount} warnings</span>
  </div>
  <div class="summary filters">
    <button class="active" data-filter="all">All</button>
    <button data-filter="error">Errors Only</button>
    <button data-filter="warn">Warnings</button>
    <button data-filter="ok">Clean</button>
  </div>
  <div class="grid">${cards}</div>
  <script>
    document.querySelectorAll('.filters button').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filters button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const f = btn.dataset.filter;
        document.querySelectorAll('.card').forEach((c) => {
          c.style.display = f === 'all' || c.dataset.status === f ? '' : 'none';
        });
      });
    });
  </script>
</body>
</html>`;
}

async function runStep(send, step) {
  let expr = '';
  if (step.clickText) {
    expr = `(() => {
      const target = ${JSON.stringify(step.clickText)};
      const sel = ${JSON.stringify(step.selector || 'button, a')};
      const el = [...document.querySelectorAll(sel)].find((x) => (x.textContent || '').trim().includes(target));
      if (!el) return false;
      el.click();
      return true;
    })()`;
  } else if (step.click) {
    expr = `(() => {
      const el = document.querySelector(${JSON.stringify(step.click)});
      if (!el) return false;
      el.click();
      return true;
    })()`;
  }
  if (!expr) return true;
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  await sleep(step.waitMs || 400);
  return Boolean(res.result?.value);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const shotsDir = path.join(opts.outDir, 'screenshots');
  fs.mkdirSync(shotsDir, { recursive: true });

  const viewports = VIEWPORTS.filter((v) => {
    if (opts.viewports) return opts.viewports.some((k) => v.id.includes(k) || String(v.width) === k);
    if (opts.quick) return v.id === 'laptop-1280' || v.id === 'mobile-390';
    return true;
  });

  const server = await startStaticServer(DIST_ROOT);
  const cdp = await connectCdp(opts.cdpUrl, opts.outDir);

  let currentErrors = [];
  cdp.on('Runtime.exceptionThrown', (p) => {
    currentErrors.push({ type: 'js-exception', severity: 'error', message: p.exceptionDetails?.text || 'Uncaught exception' });
  });
  cdp.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') {
      const msg = (p.args || []).map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 180);
      if (msg) currentErrors.push({ type: 'console-error', severity: 'error', message: msg });
    }
  });
  cdp.on('Network.responseReceived', (p) => {
    const status = p.response?.status ?? 200;
    const url = p.response?.url || '';
    if (status >= 400 && !url.includes('curated_catalog.json') && !url.includes('favicon')) {
      currentErrors.push({ type: 'http-' + status, severity: 'warn', message: `${status} ${url}` });
    }
  });

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');

  const results = [];
  try {
    for (const appName of opts.apps) {
      const cfg = APP_CONFIGS[appName];
      if (!cfg) {
        console.warn(`Skipping unknown app: ${appName}`);
        continue;
      }
      const appDist = path.join(DIST_ROOT, cfg.distDir);
      if (!fs.existsSync(appDist)) {
        console.warn(`Skipping ${appName} — build not found at ${appDist}`);
        continue;
      }
      server.setRoot(appDist);

      for (const vp of viewports) {
        for (const flow of cfg.flows) {
          if (flow.viewports && !flow.viewports.includes(vp.id)) continue;
          const t0 = Date.now();
          currentErrors = [];
          const query = flow.urlQuery !== undefined ? flow.urlQuery : cfg.baseQuery;
          const url = `http://127.0.0.1:${server.port}/${query}`;

          await cdp.send('Emulation.setDeviceMetricsOverride', {
            width: vp.width,
            height: vp.height,
            deviceScaleFactor: 1,
            mobile: vp.mobile,
          });
          await cdp.send('Page.navigate', { url });
          await sleep(flow.waitMs || cfg.waitMs);

          for (const step of flow.steps || []) {
            const ok = await runStep(cdp.send, step);
            if (!ok && !step.optional) {
              currentErrors.push({ type: 'step-failed', severity: 'warn', message: `Could not click ${step.clickText || step.click}` });
            }
          }

          const auditRes = await cdp.send('Runtime.evaluate', {
            expression: getBrowserAuditExpression(vp.mobile),
            returnByValue: true,
          });
          const audit = auditRes.result?.value || { issues: [], interactiveCount: 0 };
          const issues = [...audit.issues, ...currentErrors];

          const screenshot = `${appName}__${flow.id}__${vp.id}.png`;
          const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
          fs.writeFileSync(path.join(shotsDir, screenshot), Buffer.from(shot.data, 'base64'));

          const errs = issues.filter((i) => i.severity === 'error').length;
          const warns = issues.filter((i) => i.severity === 'warn').length;
          console.log(`[${errs ? 'ERR' : warns ? 'WRN' : 'OK '}] ${appName} | ${flow.id} | ${vp.id} -> ${errs} errors, ${warns} warns`);

          results.push({
            app: appName,
            flowId: flow.id,
            flowLabel: flow.label,
            viewportId: vp.id,
            viewportLabel: vp.label,
            screenshot,
            interactiveCount: audit.interactiveCount || 0,
            issues,
            durationMs: Date.now() - t0,
          });
        }
      }
    }
  } finally {
    cdp.close();
    await server.close();
  }

  const report = { generatedAt: new Date().toISOString(), results };
  fs.writeFileSync(path.join(opts.outDir, 'report.json'), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(opts.outDir, 'index.html'), buildHtmlReport(report));
  console.log(`\nReport ready: ${path.join(opts.outDir, 'index.html')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
