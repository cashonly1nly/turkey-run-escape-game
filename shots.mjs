// Capture the entry screenshots over CDP from headless Chrome.
// Usage: node shots.mjs [port] — reads shots.json from the repo root, serves game/ on
// that port, and waits for each scene's window.__shotReady before capturing.
// Chrome is launched fresh here (no system install needed: the Playwright cache build).
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const port = Number(process.argv[2] ?? 8080);
const outDir = join(here, 'screenshots');
mkdirSync(outDir, { recursive: true });
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));

const CHROME = process.env.CHROME_BIN ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const DEBUG_PORT = 9333;

const server = spawn(process.execPath, ['serve.ts', '--port', String(port)], { cwd: here, stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 1200));

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu',
  `--remote-debugging-port=${DEBUG_PORT}`,
  '--window-size=1280,720', 'about:blank',
], { stdio: 'pipe' });

async function getJson(url, tries = 40) {
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`could not reach ${url}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  const targets = await getJson(`http://localhost:${DEBUG_PORT}/json/list`);
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    else if (msg.method) events.push(msg);
  };
  function send(method, params = {}) {
    const mid = ++id;
    ws.send(JSON.stringify({ id: mid, method, params }));
    return new Promise((res) => pending.set(mid, res));
  }

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  for (const shot of shots) {
    const url = `http://localhost:${port}/${shot.query}`;
    events.length = 0;
    await send('Page.navigate', { url });
    // Wait for the scene to stage itself (window.__shotReady), up to 20 s.
    let ready = false;
    for (let i = 0; i < 100; i += 1) {
      await sleep(200);
      const res = await send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
      if (res.result?.result?.value === true) { ready = true; break; }
    }
    const errs = events.filter((e) =>
      (e.method === 'Log.entryAdded' && e.params.entry.level === 'error')
      || e.method === 'Runtime.exceptionThrown');
    for (const e of errs) console.log(shot.name, 'PAGE ISSUE:', JSON.stringify(e.params ?? e).slice(0, 400));
    if (!ready) console.log(shot.name, 'WARNING: __shotReady never set');
    const res = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    if (res.result?.data) {
      const buf = Buffer.from(res.result.data, 'base64');
      writeFileSync(join(outDir, shot.name), buf);
      console.log(shot.name, buf.length, 'bytes');
    } else {
      console.log(shot.name, 'CAPTURE FAILED:', JSON.stringify(res).slice(0, 300));
    }
  }
  ws.close();
} finally {
  chrome.kill();
  server.kill();
}
console.log('done');
