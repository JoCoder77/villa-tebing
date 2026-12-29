// Draws Munch! on a canvas: the big screen while you play, and the cabinet in the room.
import { MAP, W, H, DOTS, DIRS } from './maze.js';
export const GHOSTS = ['#ff5d5d', '#ff9ad0', '#4fe0e6', '#ffa63d'], MUNCH = '#ffd93b', FONT = '"Gabarito", system-ui, sans-serif';
export const MAZE_SIZE = [W, H + 2.4];
const wall = (x, y) => MAP[y]?.[x] === '#';
const art = new Map(); // the walls, drawn once per size
function walls(T) {
  if (art.has(T)) return art.get(T);
  if (art.size > 6) art.clear();
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = W * T; c.height = H * T;
  g.lineCap = g.lineJoin = 'round';
  const path = () => { g.beginPath(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (wall(x, y)) { const X = (x + 0.5) * T, Y = (y + 0.5) * T; g.moveTo(X, Y); g.lineTo(X + 0.01, Y); if (wall(x + 1, y)) { g.moveTo(X, Y); g.lineTo(X + T, Y); } if (wall(x, y + 1)) { g.moveTo(X, Y); g.lineTo(X, Y + T); } if (wall(x + 1, y) && wall(x, y + 1) && wall(x + 1, y + 1)) for (const k of [0.33, 0.66]) { g.moveTo(X, Y + T * k); g.lineTo(X + T, Y + T * k); } } };
  for (const [w, col] of [[0.72, '#2fb7ab'], [0.56, '#0c2b33'], [0.5, '#0f3a40']]) { g.lineWidth = T * w; g.strokeStyle = col; path(); g.stroke(); }
  g.fillStyle = '#ff9ad0'; g.fillRect(9 * T, 8.42 * T, T, T * 0.16);
  art.set(T, c);
  return c;
}

export function ghost(g, x, y, r, color, dir, state, t) {
  g.save(); g.translate(x, y);
  if (state !== 2) {
    const flash = state === 1 && t < 2 && Math.floor(t * 6) % 2;
    g.fillStyle = state === 1 ? (flash ? '#f7ecd9' : '#3346c9') : color;
    g.beginPath(); g.arc(0, -r * 0.1, r, Math.PI, 0); g.lineTo(r, r * 0.85);
    const n = 3, w = 2 * r / n, k = Math.sin(performance.now() / 90) * 0.12;
    for (let i = 0; i < n; i++) { g.quadraticCurveTo(r - w * (i + 0.25), r * (1.15 + k), r - w * (i + 0.5), r * 0.72); g.quadraticCurveTo(r - w * (i + 0.75), r * (1.15 - k), r - w * (i + 1), r * 0.85); }
    g.fill();
    if (state === 1) { g.fillStyle = flash ? '#c8372f' : '#f7ecd9'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * 0.35, -r * 0.2, r * 0.13, 0, 7); g.fill(); } g.strokeStyle = g.fillStyle; g.lineWidth = r * 0.1; g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo((i / 6 - 0.5) * r * 1.2, r * (0.32 + (i % 2 ? 0.13 : 0))); g.stroke(); }
  }
  if (state !== 1) { const [dx, dy] = DIRS[dir]; for (const s of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(s * r * 0.38 + dx * r * 0.1, -r * 0.2 + dy * r * 0.1, r * 0.27, r * 0.34, 0, 0, 7); g.fill(); g.fillStyle = '#1c2a6b'; g.beginPath(); g.arc(s * r * 0.38 + dx * r * 0.22, -r * 0.2 + dy * r * 0.24, r * 0.15, 0, 7); g.fill(); } }
  g.restore();
}
export function muncher(g, x, y, r, dir, mouth) {
  g.save(); g.translate(x, y); g.rotate([-Math.PI / 2, Math.PI, Math.PI / 2, 0][dir]); if (dir === 1) g.scale(1, -1);
  g.fillStyle = MUNCH; g.beginPath(); g.moveTo(-r * 0.15, 0); g.arc(0, 0, r, mouth, Math.PI * 2 - mouth); g.closePath(); g.fill();
  g.fillStyle = '#10211f'; g.beginPath(); g.arc(r * 0.12, -r * 0.5, r * 0.13, 0, 7); g.fill();
  g.strokeStyle = '#3f9b4f'; g.lineWidth = r * 0.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(-r * 0.25, -r * 0.93); g.quadraticCurveTo(-r * 0.5, -r * 1.35, -r * 0.9, -r * 1.25); g.stroke();
  g.restore();
}

const text = (g, s, x, y, size, color, align = 'center', w = 800) => { g.font = `${w} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
// v: the latest view, pos(i): where actor i is right now, names: actor -> label or null
export function drawMaze(g, cw, ch, v, pos, { names, floats = [], me = -1 } = {}) {
  const T = Math.floor(Math.min(cw / W, ch / (H + 2.4)) * 2) / 2, now = performance.now() / 1000;
  g.fillStyle = '#08161c'; g.fillRect(0, 0, cw, ch);
  g.save(); g.translate((cw - T * W) / 2, (ch - T * (H + 2.4)) / 2);
  text(g, v ? String(v.sc) : '', T * 0.4, T * 0.62, T * 0.9, '#f7ecd9', 'left');
  if (v?.best[0] && v.solo) text(g, `Best ${v.best[0].sc}`, T * (W - 0.4), T * 0.62, T * 0.72, '#b9c8bd', 'right', 600);
  g.save(); g.translate(0, T * 1.2);
  if (v?.ph === 'clear' && Math.floor(now * 5) % 2) g.globalAlpha = 0.5;
  g.drawImage(walls(T), 0, 0); g.globalAlpha = 1;
  g.beginPath(); g.rect(0, 0, W * T, H * T); g.clip();
  const P = (n) => (n + 0.5) * T, has = (i) => !v || v.ph === 'lobby' || (parseInt(v.d[i >> 2], 16) >> (i & 3)) & 1;
  DOTS.forEach(([x, y, big], i) => { if (!has(i)) return; g.fillStyle = big ? '#ffd93b' : '#f7d9b0'; g.beginPath(); g.arc(P(x), P(y), T * (big ? 0.25 + 0.06 * Math.sin(now * 7) : 0.1), 0, 7); g.fill(); });
  if (v?.fruit) { const x = P(9), y = P(11); g.fillStyle = '#7a2d5c'; g.beginPath(); g.arc(x, y + T * 0.05, T * 0.38, 0, 7); g.fill(); g.fillStyle = '#4e8f3a'; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(x + (i - 1.5) * T * 0.17, y - T * 0.3, T * 0.14, T * 0.09, 0, 0, 7); g.fill(); } }
  if (v?.a.length && v.ph !== 'lobby') {
    v.a.forEach((a, i) => {
      if (!i) return;
      if (v.ph === 'dying' || v.ph === 'clear') return;
      const p = pos(i);
      for (const o of [0, W, -W]) { const x = p.x + o; if (x < -1 || x > W) continue; ghost(g, P(x), P(p.y), T * 0.44, GHOSTS[i - 1], a[2], a[3], v.fr); if (i === me && a[3] !== 2) { g.strokeStyle = '#fff'; g.lineWidth = T * 0.07; g.beginPath(); g.arc(P(x), P(p.y), T * 0.62, 0, 7); g.stroke(); } }
    });
    const p = pos(0), m = v.a[0], mouth = v.ph === 'dying' ? Math.min(Math.PI - 0.01, (1.6 - v.tm) * 2.4) : v.ph === 'play' ? 0.05 + 0.65 * Math.abs(Math.sin(now * 14)) : 0.35;
    if (!(v.ph === 'over' && !v.lives)) for (const o of [0, W, -W]) { const x = p.x + o; if (x > -1 && x < W) muncher(g, P(x), P(p.y), T * 0.46, m[2], mouth); }
    if (names && v.ph !== 'dying') v.a.forEach((a, i) => { if (names[i] && (v.ph === 'ready' || !v.solo)) { const q = pos(i); text(g, names[i], P(q.x), P(q.y) - T * 0.95, T * 0.5, '#fff', 'center', 700); } });
  }
  for (const f of floats) text(g, f.s, P(f.x), P(f.y) - f.t * T, T * 0.62, '#7dff9a', 'center', 800);
  if (v?.ph === 'ready') text(g, v.solo && v.lvl > 1 && v.lives > 0 ? `Maze ${v.lvl}` : 'Ready!', P(9), P(11), T * 0.95, MUNCH);
  g.restore();
  if (v && v.ph !== 'lobby') { for (let i = 0; i < v.lives - (v.ph === 'play' || v.ph === 'ready' ? 1 : 0); i++) muncher(g, T * (0.8 + i * 1.1), T * (H + 1.85), T * 0.4, 3, 0.4); text(g, v.solo ? `Maze ${v.lvl}` : `${v.d ? DOTS.filter((_, i) => has(i)).length : 0} dots left   ${Math.floor(v.left / 60)}:${String(v.left % 60).padStart(2, "0")}`, T * (W - 0.4), T * (H + 1.85), T * 0.72, '#b9c8bd', 'right', 600); }
  g.restore();
}
export function mazeTitle(g, cw, ch) {
  drawMaze(g, cw, ch, null, null);
  const t = performance.now() / 1000, s = Math.min(cw / 19, ch / 23);
  g.fillStyle = '#08161cd0'; g.fillRect(0, ch * 0.3, cw, ch * 0.4);
  text(g, 'MUNCH!', cw / 2, ch * 0.42, s * 4.2, MUNCH, 'center', 900);
  const x = ((t * 3) % 16 - 4) * s * 1.6; muncher(g, x + s * 8, ch * 0.59, s * 1.2, 3, 0.05 + 0.65 * Math.abs(Math.sin(t * 12)));
  GHOSTS.forEach((c, i) => ghost(g, x + s * (4.6 - i * 2.9), ch * 0.59, s * 1.15, c, 3, 0, 9));
}
