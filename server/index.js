import http from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { promisify } from 'node:util';
import zlib from 'node:zlib';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room } from './room.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 3000;
const MOUNTS = [
  ['/vendor/three/', 'node_modules/three/'],
  ['/vendor/chess.js/', 'node_modules/chess.js/dist/esm/'],
  ['/vendor/font/', 'node_modules/@fontsource-variable/gabarito/files/'],
  ['/', 'public/'],
];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

const gzip = promisify(zlib.gzip), packed = new Map(); // compressed copies of our own files, to save data

const server = http.createServer(async (req, res) => {
  const deny = (code) => { res.writeHead(code, { 'content-type': 'text/plain' }); res.end(String(code)); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return deny(405);
  let url;
  try { url = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return deny(400); }
  if (url === '/healthz') { res.writeHead(200); return res.end('ok'); }
  if (url === '/') url = '/index.html';
  const [prefix, dir] = MOUNTS.find(([p]) => url.startsWith(p));
  const base = path.join(ROOT, dir), file = path.join(base, url.slice(prefix.length));
  const type = TYPES[path.extname(file)];
  if (!file.startsWith(base) || !type) return deny(404);
  try {
    const s = await stat(file), tag = `"${s.size}-${s.mtimeMs}"`;
    const head = { 'content-type': type, etag: tag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', vary: 'accept-encoding' };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end(); }
    if (!file.endsWith('.woff2') && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      let z = packed.get(file);
      if (z?.tag !== tag) packed.set(file, (z = { tag, body: await gzip(await readFile(file)) }));
      res.writeHead(200, { ...head, 'content-encoding': 'gzip', 'content-length': z.body.length });
      return res.end(req.method === 'HEAD' ? undefined : z.body);
    }
    res.writeHead(200, { ...head, 'content-length': s.size });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch { deny(404); }
});

const rooms = new Map();
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192, perMessageDeflate: { threshold: 128, zlibDeflateOptions: { level: 1, memLevel: 7 }, clientMaxWindowBits: 10, serverMaxWindowBits: 12 } });
wss.on('connection', (ws, req) => {
  const raw = new URL(req.url, 'http://x').searchParams.get('room') || 'villa';
  const code = raw.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24) || 'villa';
  let room = rooms.get(code);
  if (!room) {
    if (rooms.size >= 200) return ws.close(1013, 'busy');
    rooms.set(code, (room = new Room(code, () => rooms.delete(code))));
  }
  room.connect(ws);
});

// Drop connections that died without saying goodbye.
setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.dead) { ws.terminate(); continue; }
    ws.dead = true;
    ws.ping();
  }
}, 15000).unref();
wss.on('connection', (ws) => ws.on('pong', () => { ws.dead = false; }));

server.listen(PORT, () => {
  console.log(`Villa is open: http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) for (const n of list || []) if (n.family === 'IPv4' && !n.internal) console.log(`  same wifi:   http://${n.address}:${PORT}`);
});
