// Extracts a Phaser game's runtime textures as PNG files.
//
// The games in this repo bake their art procedurally at load time (no
// image files), so the real assets only exist inside the running game.
// This script boots the built game in headless Chromium, enumerates
// window.game.textures, and exports each texture's canvas as a PNG at
// native size (the site scales them up with pixelated rendering).
//
// Usage (from the repo root):
//   node scripts/extract-assets.mjs <slug>
// Output:
//   games/<slug>/assets/<key>.png    one PNG per texture
//   games/<slug>/assets/assets.json  [{ key, label, file, width, height }]
//
// Requires a Chromium binary (Playwright's chrome-headless-shell under
// ~/.cache/ms-playwright is found automatically; override with CHROME_BIN).
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const slug = process.argv[2];
if (!slug) {
  console.error('usage: node scripts/extract-assets.mjs <slug>');
  process.exit(2);
}
const playDir = join(root, 'games', slug, 'play');
const outDir = join(root, 'games', slug, 'assets');
if (!existsSync(join(playDir, 'index.html'))) {
  console.error(`no built game at games/${slug}/play/ — build it first`);
  process.exit(1);
}

// Friendly names for cryptic texture keys. Anything not listed here is
// humanized from its key (e_foo -> "Enemy foo", snake_case -> words).
const LABELS = {
  tile: 'Arena tile',
  player: 'Player',
  e_swarmer: 'Swarmer',
  e_runner: 'Runner',
  e_brute: 'Brute',
  e_spitter: 'Spitter',
  e_boss: 'Boss',
  bullet: 'Bullet',
  ebullet: 'Enemy bullet',
  material: 'Material',
  heart: 'Heart',
  px: 'Particle',
  shadow: 'Shadow',
};
function labelFor(key) {
  if (LABELS[key]) return LABELS[key];
  const words = key.replace(/^e_/, 'enemy ').replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function findChrome() {
  if (process.env.CHROME_BIN && existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
  const pwRoot = join(process.env.HOME ?? '', '.cache', 'ms-playwright');
  if (existsSync(pwRoot)) {
    for (const entry of readdirSync(pwRoot).sort().reverse()) {
      const shell = join(pwRoot, entry, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
      if (existsSync(shell)) return shell;
      const full = join(pwRoot, entry, 'chrome-linux', 'chrome');
      if (existsSync(full)) return full;
    }
  }
  for (const p of ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome']) {
    if (existsSync(p)) return p;
  }
  return null;
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
import { readFile } from 'node:fs/promises';
const server = createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
    const data = await readFile(join(playDir, rel));
    res.writeHead(200, { 'content-type': MIME[extname(rel)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404); res.end('not found');
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const pagePort = server.address().port;

const chrome = findChrome();
if (!chrome) {
  console.error('no Chromium binary found (set CHROME_BIN)');
  process.exit(1);
}
const cdpPort = 19000 + Math.floor(Math.random() * 2000);
const userDataDir = join(tmpdir(), `extract-assets-${process.pid}`);
const proc = spawn(chrome, [
  '--headless', '--disable-gpu', '--no-sandbox',
  '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
  `--remote-debugging-port=${cdpPort}`,
  `--user-data-dir=${userDataDir}`,
  '--window-size=1280,900', 'about:blank',
], { stdio: 'ignore' });

async function waitForCdp() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${cdpPort}/json/version`);
      if (r.ok) return (await r.json()).webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Chromium CDP endpoint never came up');
}

// Minimal CDP client over the built-in WebSocket (flatten session mode).
const ws = new WebSocket(await waitForCdp());
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let nextId = 1;
const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  }
};
function send(method, params = {}, sessionId) {
  const id = nextId++;
  const payload = { id, method, params };
  if (sessionId) payload.sessionId = sessionId;
  ws.send(JSON.stringify(payload));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

try {
  const { targetId } = await send('Target.createTarget', { url: `http://127.0.0.1:${pagePort}/` });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Runtime.enable', {}, sessionId);
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text ?? 'evaluate failed');
    return r.result.value;
  };
  // Phaser also creates UUID-keyed canvas textures for Text objects —
  // those are transient text renders, not art assets, so they are skipped.
  const UUID_KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const isAssetKey = (k) => !k.startsWith('__') && !UUID_KEY.test(k);
  // Wait until the game has booted and baked its textures.
  let keys = [];
  for (let i = 0; i < 120; i++) {
    keys = await evaluate(`(() => {
      if (!window.game || !window.game.textures) return [];
      const uuid = ${UUID_KEY.toString()};
      return Object.keys(window.game.textures.list).filter(k => !k.startsWith('__') && !uuid.test(k));
    })()`).catch(() => []);
    if (keys.length > 0) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  if (keys.length === 0) throw new Error('game booted but created no textures (window.game.textures is empty)');
  const raw = await evaluate(`(() => {
    const out = [];
    const uuid = ${UUID_KEY.toString()};
    for (const key of Object.keys(window.game.textures.list)) {
      if (key.startsWith('__') || uuid.test(key)) continue; // Phaser internals + Text-object renders
      const img = window.game.textures.get(key).getSourceImage();
      if (img && typeof img.toDataURL === 'function') {
        out.push({ key, width: img.width, height: img.height, data: img.toDataURL('image/png') });
      }
    }
    return JSON.stringify(out);
  })()`);
  const textures = JSON.parse(raw);
  mkdirSync(outDir, { recursive: true });
  const index = [];
  for (const t of textures) {
    const file = `${t.key}.png`;
    writeFileSync(join(outDir, file), Buffer.from(t.data.split(',')[1], 'base64'));
    index.push({ key: t.key, label: labelFor(t.key), file, width: t.width, height: t.height });
    console.log(`${file}  ${t.width}x${t.height}  ${labelFor(t.key)}`);
  }
  writeFileSync(join(outDir, 'assets.json'), JSON.stringify(index, null, 2) + '\n');
  console.log(`extracted ${index.length} texture(s) to games/${slug}/assets/`);
} finally {
  try { ws.close(); } catch { /* ignore */ }
  proc.kill();
  server.close();
  rmSync(userDataDir, { recursive: true, force: true });
}
