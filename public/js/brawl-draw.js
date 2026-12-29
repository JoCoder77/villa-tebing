// Draws Bali Brawl. Fighters are jointed figures wearing each player's own look.
import { STYLES, MOVES, CAST } from './brawl.js';
import { cleanLook } from './looks.js';
const FONT = '"Gabarito", system-ui, sans-serif', GY = 460;
export const castLook = (i) => cleanLook({ top: 'tank', ...CAST[i]?.look });
const mix = (hex, to, k) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), a = p(hex), b = p(to); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`; };
const dark = (c, k = 0.3) => mix(c, '#0a0f18', k);

// ---------- the stage: a temple courtyard above the sea at sunset ----------
let stage = null;
function backdrop() {
  if (stage) return stage;
  const c = (stage = document.createElement('canvas')), g = c.getContext('2d'); c.width = 1920; c.height = 1080; g.scale(2, 2);
  const sky = g.createLinearGradient(0, 0, 0, 330); [[0, '#3a2a63'], [0.45, '#c2557a'], [0.8, '#ff9a62'], [1, '#ffd27d']].forEach(([k, v]) => sky.addColorStop(k, v)); g.fillStyle = sky; g.fillRect(0, 0, 960, 330);
  g.fillStyle = '#fff0b8'; g.beginPath(); g.arc(610, 262, 52, 0, 7); g.fill();
  const poly = (col, ...p) => { g.fillStyle = col; g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.fill(); };
  for (const [x, y, w] of [[140, 90, 170], [330, 140, 120], [760, 80, 200], [880, 160, 130]]) poly('#ffb98a66', [x - w / 2, y], [x - w / 4, y - 14], [x + w / 5, y - 18], [x + w / 2, y], [x, y + 7]);
  const sea = g.createLinearGradient(0, 300, 0, 400); sea.addColorStop(0, '#e78a6c'); sea.addColorStop(1, '#2d5c86'); g.fillStyle = sea; g.fillRect(0, 300, 960, 110);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,236,180,${0.5 - i * 0.01})`; g.fillRect(610 - (70 + i * 1.6) / 2 + Math.sin(i * 7) * 24, 304 + i * 2.4, 70 - (i % 5) * 9, 1.4); }
  poly('#4b3560', [0, 200], [60, 176], [150, 214], [210, 262], [258, 300], [272, 336], [0, 340]); poly('#6a4367', [0, 236], [90, 232], [170, 284], [206, 340], [0, 340]);
  // the villa, hanging off its cliff
  g.fillStyle = '#2b2138'; g.fillRect(40, 168, 110, 30); poly('#2b2138', [28, 170], [95, 142], [162, 170]); g.fillStyle = '#ffd27d'; for (let i = 0; i < 6; i++) g.fillRect(48 + i * 17, 177, 10, 13);
  // split gate, one tower on each side
  for (const s of [-1, 1]) { const X = (v) => 480 + s * v; for (let k = 0; k < 6; k++) { const w = 104 - k * 15, y = 400 - k * 38; poly(k % 2 ? '#5d3a4c' : '#6d4453', [X(330), y], [X(330 + w), y], [X(330 + w - 7), y - 38], [X(330), y - 38]); poly('#8a5a5c', [X(326), y - 32], [X(334 + w), y - 32], [X(326 + w), y - 40], [X(326), y - 40]); } }
  const palm = (x, y, h, l) => { g.strokeStyle = '#2b1d33'; g.lineWidth = 9; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * 0.2, y - h * 0.6, x + l, y - h); g.stroke(); for (let i = 0; i < 8; i++) { const a = i * 0.785, dx = Math.cos(a), dy = Math.sin(a) * 0.45 - 0.16; poly('#24303a', [x + l, y - h], [x + l + dx * 55, y - h + dy * 60 - 16], [x + l + dx * 96, y - h + dy * 90 + 22], [x + l + dx * 50, y - h + dy * 60 + 3]); } };
  palm(22, 440, 330, 44); palm(945, 450, 300, -50);
  const floor = g.createLinearGradient(0, 395, 0, 540); floor.addColorStop(0, '#8f6a5c'); floor.addColorStop(1, '#4c3743'); g.fillStyle = floor; g.fillRect(0, 398, 960, 142);
  g.strokeStyle = '#00000030'; g.lineWidth = 2; for (let i = -14; i <= 14; i++) { g.beginPath(); g.moveTo(480 + i * 40, 398); g.lineTo(480 + i * 108, 540); g.stroke(); } for (const y of [410, 428, 455, 495]) { g.beginPath(); g.moveTo(0, y); g.lineTo(960, y); g.stroke(); }
  for (const x of [120, 840]) { g.fillStyle = '#3a2a3c'; g.fillRect(x - 13, 366, 26, 36); poly('#3a2a3c', [x - 22, 366], [x, 344], [x + 22, 366]); g.fillStyle = '#ffd98a'; g.fillRect(x - 7, 374, 14, 18); }
  return c;
}

// ---------- fighters ----------
// Angles: 0 hangs straight down, positive swings forward. a: arms, l: legs, each [upper, lower bend].
const P = (lean, a1, a2, l1, l2, o = {}) => ({ lean, a: [...a1, ...a2], l: [...l1, ...l2], head: 0, rot: 0, ...o });
const POSE = {
  idle: P(0.1, [0.75, 1.75], [0.35, 2.05], [0.42, -0.5], [-0.38, -0.32]),
  crouch: P(0.35, [0.85, 1.7], [0.5, 2], [1.35, -2.0], [0.25, -1.75]),
  jump: P(0.15, [0.9, 1.2], [-0.4, 1.4], [1.3, -1.7], [0.3, -1.3]),
  guard: P(-0.12, [1.25, 1.55], [1.0, 1.9], [0.45, -0.55], [-0.5, -0.25], { head: -0.1 }),
  hit: P(-0.42, [0.2, 0.7], [-0.5, 0.8], [0.3, -0.35], [-0.35, -0.4], { head: -0.4 }),
  down: P(0, [1.9, 0.3], [2.5, 0.2], [0.35, -0.5], [0.05, -0.15], { rot: -1.5 }),
  punch0: P(0.0, [0.5, 1.9], [-0.35, 2.2], [0.4, -0.5], [-0.4, -0.3]), punch: P(0.34, [1.62, 0.02], [-0.3, 2.1], [0.7, -0.6], [-0.65, -0.1]),
  kick0: P(-0.05, [0.7, 1.7], [0.3, 1.8], [1.4, -1.9], [-0.1, -0.2]), kick: P(-0.42, [0.5, 1.4], [-0.5, 1], [1.75, -0.08], [-0.12, -0.14]),
  lowp: P(0.62, [1.45, 0.05], [0.3, 2], [1.35, -2.0], [0.2, -1.7]), sweep: P(-0.3, [0.2, 0.9], [-0.9, 0.2], [1.42, 0.02], [0.75, -2.2]),
  airp: P(0.55, [1.2, 0.2], [0.1, 1.6], [0.9, -1.7], [0.1, -1.4]), airk: P(-0.1, [0.4, 1.3], [-0.7, 0.8], [1.15, -0.1], [0.3, -1.9]),
  ball0: P(-0.22, [-0.6, 1.2], [-0.75, 1.3], [0.55, -0.7], [-0.45, -0.35]), ball: P(0.42, [1.55, 0.1], [1.4, 0.2], [0.85, -0.8], [-0.75, -0.05]),
  rush0: P(0.5, [0.2, 2.1], [-0.6, 1.5], [0.7, -1], [-0.5, -0.5]), rush: P(0.95, [1.75, 0.1], [-1.0, 0.4], [1.0, -1.3], [-1.05, -0.15]),
  rise0: P(0.55, [0.1, 1.3], [0.4, 1.9], [1.3, -1.9], [0.2, -1.6]), rise: P(-0.12, [3.0, 0.05], [0.2, 1.8], [1.3, -1.7], [-0.15, -0.35]),
  grab: P(0.4, [1.45, 0.25], [1.25, 0.35], [0.6, -0.5], [-0.6, -0.15]), win: P(-0.05, [2.9, 0.1], [2.6, 0.5], [0.18, -0.1], [-0.18, -0.08], { head: -0.15 }), lose: P(0.5, [0.2, 0.3], [0.1, 0.3], [0.4, -0.7], [-0.2, -0.5], { head: 0.4 }),
};
const poseOf = (st, t) => {
  const M = MOVES[st];
  if (!M) return POSE[{ walk: 'idle', back: 'idle' }[st] || st] || POSE.idle;
  const k = st === 'super' ? 'ball' : st, ready = POSE[k + '0'];
  if (t < M.start - 2 && ready) return ready;
  if (t >= M.start + M.act + M.rec * 0.55 && !M.air) return POSE[['lowp', 'sweep'].includes(st) ? 'crouch' : 'idle'];
  return POSE[k] || POSE.idle;
};

export class Puppet { // smooths one fighter between poses
  constructor() { this.p = null; }
  update(dt, st, t, face, time) {
    const q = poseOf(st, t), k = this.p ? 1 - Math.exp(-dt * (MOVES[st] ? 38 : 20)) : 1, p = (this.p ||= structuredClone(q));
    const ease = (a, b) => a + (b - a) * k;
    for (const n of ['lean', 'head', 'rot']) p[n] = ease(p[n], q[n]);
    p.a = p.a.map((v, i) => ease(v, q.a[i])); p.l = p.l.map((v, i) => ease(v, q.l[i]));
    this.leg = [...p.l]; this.bob = 0;
    if (st === 'walk' || st === 'back') { const w = Math.sin(time * 11) * (st === 'walk' ? 1 : -1); this.leg = [p.l[0] + w * 0.35 - 0.1, p.l[1] - Math.max(0, w) * 0.4, p.l[2] - w * 0.35 + 0.1, p.l[3] - Math.max(0, -w) * 0.5]; } else if (st === 'idle') this.bob = Math.sin(time * 5) * 2.5;
    if (st === 'win') this.bob = Math.abs(Math.sin(time * 7)) * 12;
  }
}

function fighter(g, x, y, face, pup, L, glow, t) {
  const { p } = pup, UP = 47, LO = 47, TH = 54, SH = 56, TOR = 72, S = Math.sin, C = Math.cos, legs = pup.leg;
  const reach = (a, b) => C(a) * TH + C(a + b) * SH, hip = Math.max(reach(legs[0], legs[1]), reach(legs[2], legs[3])) + 9;
  g.save(); g.translate(x, GY - y - (pup.bob > 0 && y <= 0 ? pup.bob : 0)); g.scale(face, 1);
  if (p.rot < -0.02) { g.translate(0, -30 * Math.min(1, -p.rot)); g.translate(0, -hip * (1 + p.rot / 1.5) ); g.rotate(p.rot); g.translate(0, 0); } else g.translate(0, -hip + (pup.bob < 0 ? -pup.bob : 0));
  const limb = (x0, y0, a, l, w0, w1, col) => { const x1 = x0 + S(a) * l, y1 = y0 + C(a) * l, nx = C(a), ny = -S(a); g.fillStyle = col; g.beginPath(); g.arc(x0, y0, w0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x0 + nx * w0, y0 + ny * w0); g.lineTo(x1 + nx * w1, y1 + ny * w1); g.lineTo(x1 - nx * w1, y1 - ny * w1); g.lineTo(x0 - nx * w0, y0 - ny * w0); g.fill(); g.beginPath(); g.arc(x1, y1, w1, 0, 7); g.fill(); return [x1, y1]; };
  const pants = L.bottom === 'pants', bare = L.top === 'none', skin = L.skin;
  const leg = (i, k) => { const sk = i ? dark(skin, 0.28) : skin, bt = i ? dark(L.bottomColor, 0.32) : L.bottomColor, [kx, ky] = limb(i ? -5 : 5, 0, legs[k], TH, 16, 12, bt), a = legs[k] + legs[k + 1], [fx, fy] = limb(kx, ky, a, SH, 11, 8, pants ? bt : sk); g.save(); g.translate(fx, fy); g.rotate(-a * 0.75); g.fillStyle = L.shoes === 'barefoot' ? sk : i ? dark(L.shoeColor, 0.3) : L.shoeColor; g.beginPath(); g.moveTo(-9, -8); g.lineTo(9, -8); g.lineTo(23, 3); g.lineTo(23, 9); g.lineTo(-10, 9); g.fill(); g.restore(); };
  const sx = S(p.lean) * TOR, sy = -C(p.lean) * TOR, hands = [];
  const arm = (i, k) => { const sl = ['tank', 'none'].includes(L.top) ? skin : L.topColor, up = i ? dark(sl, 0.3) : sl, sk = i ? dark(skin, 0.28) : skin, [ex, ey] = limb(sx + (i ? -4 : 3), sy + 9, p.a[k] , UP, 12, 9, up), [hx, hy] = limb(ex, ey, p.a[k] + p.a[k + 1], LO, 8.5, 7, L.top === 'hoodie' ? up : sk); g.fillStyle = i ? dark('#f7ecd9', 0.25) : '#f7ecd9'; g.beginPath(); g.arc(hx, hy, 11, 0, 7); g.fill(); hands.push([hx, hy]); };
  leg(1, 2); arm(1, 2);
  const hx = sx + S(p.lean * 0.5 + p.head) * 30, hy = sy - 28, hc = L.hairColor;
  const locs = (n, len, w) => { for (let i = 0; i < n; i++) { const a = -2.7 + i * 1.9 / n, bx = hx + C(a) * 19, by = hy + S(a) * 21, sw = S(t * 4 + i) * 3 - 4; g.strokeStyle = i % 2 ? mix(hc, '#a87c5c', 0.18) : hc; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx - 9, by + len * 0.5, bx - 8 + sw - i * 0.6, by + len); g.stroke(); } };
  if (['dreads', 'dreadsHalf', 'braids', 'long'].includes(L.hair)) locs(9, 62, L.hair === 'braids' ? 4 : L.hair === 'long' ? 9 : 6.5);
  if (['dreadsShort', 'dreadsBun', 'cornrows'].includes(L.hair)) locs(8, L.hair === 'dreadsShort' ? 34 : 16, 6);
  if (L.hair === 'ponytail') { g.strokeStyle = hc; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx - 18, hy - 8); g.quadraticCurveTo(hx - 42, hy + 6 + S(t * 4) * 4, hx - 36, hy + 48); g.stroke(); }
  // torso
  g.save(); g.rotate(p.lean); const top = bare ? skin : L.topColor; g.fillStyle = top; g.beginPath(); g.moveTo(-15, 4); g.lineTo(-24, -62); g.lineTo(-12, -76); g.lineTo(12, -76); g.lineTo(24, -60); g.lineTo(16, 4); g.fill(); g.fillStyle = mix(bare ? skin : L.topColor, '#0a0f18', 0.18); g.beginPath(); g.moveTo(-15, 4); g.lineTo(-24, -62); g.lineTo(-12, -76); g.lineTo(-4, -30); g.lineTo(-2, 4); g.fill(); g.fillStyle = '#10151d'; g.fillRect(-16, -6, 32, 9); g.fillStyle = glow; g.fillRect(-4, -7, 9, 14); if (L.top === 'aloha') { g.fillStyle = '#ffd27d'; for (const [a, b] of [[-10, -50], [8, -56], [2, -36], [-9, -24], [10, -20], [13, -40]]) { g.beginPath(); g.arc(a, b, 4, 0, 7); g.fill(); } } g.restore();
  leg(0, 0);
  limb(sx, sy + 4, Math.PI - p.lean * 0.5, 16, 8, 8, dark(skin, 0.15));
  g.save(); g.translate(hx, hy); g.rotate(-p.head * 0.6 + p.lean * 0.25);
  g.fillStyle = skin; g.beginPath(); g.ellipse(0, 0, 20, 23, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(17, -2); g.lineTo(25, 5); g.lineTo(16, 8); g.fill();
  if (L.hair !== 'bald') {
    g.fillStyle = hc; g.beginPath();
    if (['afro', 'curly'].includes(L.hair)) { g.arc(-5, -9, L.hair === 'afro' ? 32 : 26, 2.2, 6.0); g.quadraticCurveTo(10, -10, -8, 4); } else if (L.hair === 'fade') { g.moveTo(-20, 0); g.lineTo(-20, -40); g.lineTo(15, -40); g.lineTo(16, -14); g.lineTo(-8, -8); } else if (L.hair === 'mohawk') { g.moveTo(-22, 4); g.lineTo(-30, -20); g.lineTo(-10, -44); g.lineTo(18, -38); g.lineTo(14, -18); g.lineTo(-12, -14); } else { g.ellipse(-2, -4, 22, 24, 0, 2.4, 6.0); g.quadraticCurveTo(6, -9, -9, 6); }
    g.fill(); if (['bun', 'dreadsBun', 'dreadsHalf'].includes(L.hair)) { g.beginPath(); g.arc(-13, -25, 12, 0, 7); g.fill(); }
  }
  if (L.beard === 'full' || L.beard === 'goatee') { g.fillStyle = hc; g.beginPath(); g.moveTo(L.beard === 'full' ? -8 : 6, 8); g.lineTo(18, 10); g.lineTo(13, 27); g.lineTo(L.beard === 'full' ? -4 : 7, 21); g.fill(); }
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(11, -2, 5, 5, 0, 0, 7); g.fill(); g.fillStyle = '#17110f'; g.beginPath(); g.arc(13, -2, 2.8, 0, 7); g.fill(); g.strokeStyle = '#17110f'; g.lineWidth = 3; g.beginPath(); g.moveTo(5, -10); g.lineTo(18, -7); g.stroke();
  if (L.eyewear !== 'none') { g.fillStyle = '#15181c'; g.fillRect(3, -8, 17, 11); g.fillRect(-16, -7, 20, 3); }
  if (['cap', 'beanie', 'bucket', 'straw'].includes(L.hat)) { g.fillStyle = L.hat === 'straw' ? '#d9b26a' : L.hatColor; g.beginPath(); g.ellipse(-1, -9, 24, 21, 0, Math.PI, 0); g.fill(); if (L.hat !== 'beanie') g.fillRect(L.hat === 'cap' ? 0 : -34, -11, L.hat === 'cap' ? 38 : 68, 5); }
  g.fillStyle = glow; g.fillRect(-20, -14, 38, 5); g.restore();
  arm(0, 0);
  g.restore();
  return hands;
}

const label = (g, s, x, y, size, col, al = 'center', w = 800, edge = true) => { g.font = `${w} ${size}px ${FONT}`; g.textAlign = al; g.textBaseline = 'middle'; if (edge) { g.lineWidth = size * 0.16; g.lineJoin = 'round'; g.strokeStyle = '#140d1cdd'; g.strokeText(s, x, y); } g.fillStyle = col; g.fillText(s, x, y); };
export class BrawlScreen {
  constructor() { this.pup = [new Puppet(), new Puppet()]; this.sparks = []; this.lag = [1, 1]; this.shake = 0; this.t = 0; }
  event(e) {
    const [k, x, y, n] = e, big = ['heavy', 'super', 'ko', 'clash'].includes(k);
    if (['hit', 'heavy', 'block', 'clash', 'thud'].includes(k)) this.sparks.push({ k, x, y, t: 0, big, n: n > 1 ? n : 0 });
    if (big) this.shake = 0.28;
  }
  draw(g, cw, ch, v, pos, { names, looks, dt = 0.016 }) {
    const s = Math.min(cw / 960, ch / 540);
    this.t += dt; this.shake = Math.max(0, this.shake - dt);
    g.fillStyle = '#0b0a12'; g.fillRect(0, 0, cw, ch);
    g.save(); g.translate((cw - 960 * s) / 2, (ch - 540 * s) / 2); g.scale(s, s); g.beginPath(); g.rect(0, 0, 960, 540); g.clip();
    g.save(); if (this.shake) g.translate(Math.sin(this.t * 90) * 14 * this.shake, Math.cos(this.t * 70) * 10 * this.shake);
    g.drawImage(backdrop(), 0, 0, 960, 540);
    const F = v.f.map((f, i) => ({ ...pos(i), face: f[2], st: f[3], t: f[4], hp: f[5], m: f[6], safe: f[7] })), sty = v.pick.map((p) => STYLES[p]);
    for (const f of F) { g.fillStyle = '#0005'; g.beginPath(); g.ellipse(f.x, GY + 4, 46 - Math.min(24, f.y * 0.1), 9, 0, 0, 7); g.fill(); }
    const order = F.length ? (MOVES[F[0].st] ? [1, 0] : [0, 1]) : [];
    for (const i of order) {
      const f = F[i], M = MOVES[f.st];
      this.pup[i].update(dt, f.st, f.t, f.face, this.t + i);
      if (f.safe && Math.floor(this.t * 20) % 2) g.globalAlpha = 0.45;
      if (M?.special && f.t < M.start + M.act + 6) { g.fillStyle = sty[i].color + '44'; g.beginPath(); g.ellipse(f.x, GY - f.y - 100, 66, 122, 0, 0, 7); g.fill(); }
      fighter(g, f.x, f.y, f.face, this.pup[i], looks[i], sty[i].color, this.t);
      g.globalAlpha = 1;
      if (M?.reach && f.t >= M.start && f.t < M.start + M.act + 3 && !M.throw) { const mid = GY - f.y - (M.y0 + M.y1) / 2; g.strokeStyle = M.special ? sty[i].color : '#ffffffb0'; g.lineWidth = M.special ? 13 : 7; g.lineCap = 'round'; g.beginPath(); if (f.st === 'rise') g.arc(f.x + f.face * 24, mid, 74, f.face > 0 ? 1 : Math.PI - 1, f.face > 0 ? -1.3 : Math.PI + 1.3, f.face > 0); else g.arc(f.x + f.face * (M.reach - 62), mid, 62, f.face > 0 ? -0.75 : Math.PI - 0.5, f.face > 0 ? 0.5 : Math.PI + 0.75); g.stroke(); }
    }
    for (const [x, y, d, r, o] of v.shots) { const c = sty[o].color; for (let k = 4; k >= 0; k--) { g.globalAlpha = 0.16 + (4 - k) * 0.2; g.fillStyle = k ? c : '#fff'; g.beginPath(); g.arc(x - d * k * r * 0.5 + Math.sin(this.t * 40 + k) * 2, GY - y + Math.cos(this.t * 30 + k) * r * 0.08, r * (1 - k * 0.15) * (k ? 1 : 0.6), 0, 7); g.fill(); } g.globalAlpha = 1; }
    this.sparks = this.sparks.filter((q) => (q.t += dt) < 0.34);
    for (const q of this.sparks) { const k = q.t / 0.34, R = (q.big ? 62 : 40) * (0.4 + k), X = q.x, Y = GY - q.y; g.globalAlpha = 1 - k; g.fillStyle = q.k === 'block' ? '#8fd3ff' : q.k === 'thud' ? '#cbb09a' : q.big ? '#ffb03b' : '#fff0a8'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + 0.2, r = i % 2 ? R * 0.38 : R; g.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r * (q.k === 'thud' ? 0.3 : 1)); } g.fill(); g.globalAlpha = 1; if (q.n) label(g, `${q.n} hits`, X, Y - 74 - k * 26, 30, '#ffd93b'); }
    g.restore();
    // bars
    F.forEach((f, i) => {
      const w = 370, x = i ? 960 - 40 - w : 40, k = f.hp / sty[i].hp, dir = i ? 1 : -1; this.lag[i] += (Math.max(k, Math.min(this.lag[i], 1)) - this.lag[i]) * (this.lag[i] < k ? 1 : 1 - Math.exp(-dt * 2.4));
      const bar = (y, h, q, col) => { g.fillStyle = col; const L = w * Math.max(0, q); g.fillRect(dir < 0 ? x + w - L : x, y, L, h); };
      g.fillStyle = '#140d1c'; g.fillRect(x - 5, 23, w + 10, 34); bar(28, 24, 1, '#4b2a3a'); bar(28, 24, this.lag[i], '#fff3d6'); bar(28, 24, k, k > 0.3 ? '#ffc34d' : '#ff5d4d');
      g.fillStyle = '#140d1c'; g.fillRect(i ? 920 - 210 : 35, 504, 215, 20); const L = 205 * f.m / 100; g.fillStyle = f.m >= 100 && Math.floor(this.t * 8) % 2 ? '#fff' : sty[i].color; g.fillRect(i ? 920 - L : 40, 509, L, 10); if (f.m >= 100) label(g, 'Super ready', i ? 920 : 40, 490, 19, '#fff', i ? 'right' : 'left', 700);
      label(g, names[i], i ? 920 : 40, 76, 24, '#fff', i ? 'right' : 'left', 700);
      for (let r = 0; r < 2; r++) { g.fillStyle = (v.rounds?.[i] || 0) > r ? '#ffd93b' : '#140d1c'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(i ? 565 + r * 27 : 395 - r * 27, 76, 8, 0, 7); g.fill(); g.stroke(); }
    });
    if (F.length) label(g, String(v.clock), 480, 43, 44, v.clock < 11 ? '#ff7a5d' : '#fff');
    const say = v.ph === 'intro' ? (v.tm > 0.55 ? `Round ${v.round}` : 'Fight!') : v.ph === 'ko' ? v.ko : v.ph === 'next' ? `Next up: ${CAST[v.stage].name}` : '';
    if (say) label(g, say, 480, 205, v.ph === 'ko' ? 116 : 78, '#ffd93b', 'center', 900);
    g.restore();
  }
}
export function brawlTitle(g, cw, ch, screen) {
  const s = Math.min(cw / 960, ch / 540), t = performance.now() / 1000;
  g.fillStyle = '#0b0a12'; g.fillRect(0, 0, cw, ch); g.save(); g.translate((cw - 960 * s) / 2, (ch - 540 * s) / 2); g.scale(s, s); g.drawImage(backdrop(), 0, 0, 960, 540);
  [[270, 1, 4, 'punch'], [690, -1, 1, 'guard']].forEach(([x, face, who, st], i) => { screen.pup[i].update(0.05, Math.sin(t * 2) > 0.3 ? st : 'idle', 5, face, t + i); fighter(g, x, 0, face, screen.pup[i], castLook(who), STYLES[CAST[who].style].color, t); });
  label(g, 'BALI BRAWL', 480, 130, 116, '#ffd93b', 'center', 900); g.restore();
}
