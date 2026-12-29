// The backyard behind the villa: walls, garden, supercar garage, basketball court
// and the kart track that swings out over the sea on both sides of the house.
import * as F from './furniture.js';
import { TRACK, YARD, FINISH, PADS, PYLONS, spot, nearTrack } from './track.js';
import { RING } from './boxing.js';
import { COURT, HOOPS, RIM, R } from './hoops-physics.js';
const { C } = F, PI = Math.PI;
const zone = (b, name, x0, x1, z0, z1, y = 0) => b.zones.push({ name, x0, x1, z0, z1, y, yard: true });
export const GARAGE = { x0: -56, x1: -21, z0: 12.6, z1: 23 };
export const BOARDS = { laps: { x: 2, y: 3.5, z: 47.1, ry: PI, w: 5.4, h: 2.7 }, hoops: { x: 28.35, y: 3.6, z: 20, ry: -PI / 2, w: 3.6, h: 1.8 } };

export function yard(b) {
  const inside = b.lights;
  b.lights = b.yardLights = []; // the yard gets its own, coarser, lamp light
  zone(b, 'Backyard', YARD.x0, YARD.x1, YARD.z0, YARD.z1);
  ground(b); walls(b); track(b); garage(b); court(b); garden(b); paddock(b); ring(b);
  b.lights = inside;
}

// ---------- ground and walls ----------
function ground(b) {
  const { x0, x1, z0, z1 } = YARD, s = 4, flat = (a, e, c, d, y, col, v) => b.quad([a, y, d], [e, y, d], [e, y, c], [a, y, c], col, 'solid', v);
  const greens = ['#6aa84f', '#629f4a', '#71af56'];
  for (let x = x0; x < x1; x += s) for (let z = z0, k = 0; z < z1; z += s, k++) flat(x, Math.min(x + s, x1), z, Math.min(z + s, z1), 0, greens[(((x - x0) / s | 0) + k) % 2 ? 0 : 1 + (b.rand() > 0.7)], 0.03);
  b.collide(x0, -1, 10.1, x1, 0, z1, { cam: true });
  const paving = (a, e, c, d) => { for (let x = a; x < e - 0.01; x += 1.25) for (let z = c; z < d - 0.01; z += 1.25) flat(x + 0.03, Math.min(x + 1.22, e), z + 0.03, Math.min(z + 1.22, d), 0.02, '#cfc3ad', 0.07); };
  paving(-6, 6, 10.2, 24); paving(-20, 28, 24, 29); paving(-3, 3, 29, 47); paving(-56, -20, 23.2, 29);
}

function walls(b) {
  const o = { solid: true, cam: true, vary: 0.02 }, H = 5, { x0, x1, z1 } = YARD, z0 = 11.2;
  const side = (axis, c, a, e) => {
    const m = (a + e) / 2, w = e - a, box = (y, h, t, col, q) => (axis === 'x' ? b.box(m, y, c, w, h, t, col, q) : b.box(c, y, m, t, h, w, col, q));
    box(0, H, 0.5, C.plaster, o); box(0, 0.5, 0.62, C.stone); box(H, 0.18, 0.95, C.clay); box(H + 0.18, 0.12, 0.5, '#a5553a');
    for (let p = a + 2; p < e; p += 8) axis === 'x' ? b.box(p, 0, c, 0.7, H + 0.05, 0.8, '#e6dac6') : b.box(c, 0, p, 0.8, H + 0.05, 0.7, '#e6dac6');
  };
  side('x', z1, x0, x1); side('z', x0, z0, z1); side('z', x1, z0, z1);
  for (const s of [-1, 1]) { // front walls, with a gate where the track leaves for the sea
    const g = spot(TRACK.S.findIndex((p) => Math.sign(p.x) === s && Math.abs(p.z - z0) < 0.6 && p.y < 1) * TRACK.step).x, q = 5.2;
    const spans = [[24.2, Math.abs(g) - q], [Math.abs(g) + q, 72]];
    for (const [a, e] of spans) side('x', z0, Math.min(s * a, s * e), Math.max(s * a, s * e));
    for (const k of [-1, 1]) { b.box(g + k * (q - 0.1), 0, z0, 1, 7.2, 1.3, C.stone, { vary: 0.08 }); b.box(g + k * (q - 0.1), 7.2, z0, 1.3, 0.3, 1.6, C.clay); b.box(g + k * (q - 0.68), 1.2, z0 + 0.5, 0.1, 5, 0.1, C.neonBlue, { mat: 'glow' }); }
    b.box(s * 24.3, 0, 10.6, 0.5, H, 1.5, C.plaster, o); // closes the gap beside the house
    b.box(g, 6.1, z0, q * 2, 0.8, 0.6, C.dark).box(g, 6.3, z0 + 0.32, 7.6, 0.35, 0.05, C.neonPink, { mat: 'glow' }).box(g, 6.3, z0 - 0.32, 7.6, 0.35, 0.05, C.neonPink, { mat: 'glow' });
    b.light(g, 5.4, z0, '#ff9ad0', 1.4, 16);
  }
}

// ---------- the track ----------
function track(b) {
  const { S, N, q } = TRACK, L = (p, lat, dy = 0) => [p.x + p.tz * lat, p.y + p.bank * lat + dy, p.z - p.tx * lat];
  const top = (a, e, l0, l1, dy, col, v = 0.02, mat = 'solid') => b.quad(L(a, l0, dy), L(e, l0, dy), L(e, l1, dy), L(a, l1, dy), col, mat, v);
  const wall = (a, e, l, y0, y1, col, mat = 'leaf') => b.quad(L(a, l, y0), L(e, l, y0), L(e, l, y1), L(a, l, y1), col, mat, 0.02);
  const solid = (p) => !p.hole;
  for (let i = 0; i < N; i += 2) {
    const a = q(i), e = q(i + 2), m = q(i + 1);
    if (!solid(a) || !solid(m)) continue;
    const end = solid(e) ? e : m, dark = i % 4 ? '#4b4d55' : '#50525b';
    top(a, end, -a.w, 0, 0.04, dark); top(a, end, 0, a.w, 0.04, dark);
    if (i % 8 === 0) top(a, end, -0.09, 0.09, 0.06, '#d9d4c4');
    const bend = Math.abs(a.k) > 0.035, stripe = (i / 2) % 2;
    for (const s of [-1, 1]) {
      const lo = Math.min(s * (a.w - 0.5), s * a.w), hi = Math.max(s * (a.w - 0.5), s * a.w);
      top(a, end, lo, hi, 0.065, bend ? (stripe ? '#d8433b' : C.white) : '#e9e2d2');
      const w0 = s * a.w, w1 = s * (a.w + 0.3), col = bend ? (stripe ? '#d8433b' : C.white) : stripe ? '#2f8f8c' : '#f3ead8';
      wall(a, end, w0, -0.1, 0.72, col); wall(a, end, w1, -0.55, 0.72, col);
      top(a, end, Math.min(w0, w1), Math.max(w0, w1), 0.72, col, 0.02, 'leaf');
      wall(a, end, w0 - s * 0.02, 0.5, 0.58, a.sea ? C.neonBlue : a.y > 1 ? C.neonPink : C.warm, 'glow');
      if (a.high && i % 8 === 0) b.beam(L(a, s * (a.w + 0.15), 0.7), L(a, s * (a.w + 0.15), 1.5), 0.05, C.dark);
      if (a.high) b.beam(L(a, s * (a.w + 0.15), 1.5), L(end, s * (end.w + 0.15), 1.5), 0.035, C.sun);
      if (a.high || a.y > 0.1) wall(a, end, s * (a.w + 0.3), -0.95, -0.55, C.dark);
    }
    if (a.high || a.y > 0.1) b.quad(L(a, a.w + 0.3, -0.6), L(a, -a.w - 0.3, -0.6), L(end, -end.w - 0.3, -0.6), L(end, end.w + 0.3, -0.6), '#8d8577', 'leaf', 0.03);
    // people stay off it, except where a bridge is high enough to walk under
    if (a.z > 10 && a.y < 2.2) for (const p of [a, m]) for (const s of [-1, 1]) { const [x, , z] = L(p, s * (p.w + 0.35)); b.collide(x - 0.6, 0, z - 0.6, x + 0.6, p.y + 2.4, z + 0.6); }
  }
  // chequered line and gantry
  for (let r = 0; r < 3; r++) for (let k = 0; k < 16; k++) { const p = spot(r * 0.7 - 1), e = spot(r * 0.7 - 0.3), w = 5.4, l0 = -w + k * w / 8, l1 = l0 + w / 8; b.quad([p.x, 0.075, 54 - l0], [p.x, 0.075, 54 - l1], [e.x, 0.075, 54 - l1], [e.x, 0.075, 54 - l0], (r + k) % 2 ? C.black : C.white, 'leaf', 0); }
  gantry(b, FINISH.x, FINISH.z);
  // boost pads: glowing chevrons
  for (const [i, n] of PADS) for (let k = 0; k < n - 1; k += 2) { const a = q(i + k), m = q(i + k + 1), e = q(i + k + 2); for (const s of [-1, 1]) { const c = [L(m, 0, 0.09), L(e, 0, 0.09), L(m, s * 2, 0.09), L(a, s * 2, 0.09)]; b.quad(...(s > 0 ? c : c.reverse()), k % 4 ? C.neonGreen : '#ffe14d', 'glow', 0); } }
  // supports
  let last = -20;
  for (let i = 0; i < N; i += 1) {
    const p = S[i];
    if (p.z > 10 && p.y > 1.3 && i - last > 11 && S.every((o) => Math.abs(((o.i - i + N * 1.5) % N) - N / 2) < 14 || Math.hypot(o.x - p.x, o.z - p.z) > o.w + p.w + 0.6)) { last = i; for (const s of [-1, 1]) { const [x, y, z] = L(p, s * (p.w - 0.7), -0.6); b.cyl(x, 0, z, 0.42, 0.34, y, '#d8cfbd', { seg: 8, solid: true }); } }
  }
  for (const [x, z, , y, i] of PYLONS) {
    const p = S[i];
    b.cyl(x, -62, z, 1.5, 0.95, y + 62 - 6, '#d8cfbd', { seg: 10, vary: 0.03 }).cyl(x, -47.4, z, 2.3, 2, 2.6, '#8f8674', { seg: 10 });
    for (const s of [-1, 1]) b.beam([x, y - 7, z], L(p, s * (p.w - 0.3), -0.7), 0.6, '#d8cfbd', { seg: 6 });
    b.box(x, y - 8, z, 2.1, 0.3, 2.1, C.neonBlue, { mat: 'glow' });
  }
  for (const s of [TRACK.lip - 2, TRACK.lip + 17]) for (const k of [-1, 1]) { const p = q(s); b.beam(L(p, k * (p.w + 0.6), -0.6), L(p, k * (p.w + 0.6), 7), 0.16, C.dark, { seg: 6 }).ball(...L(p, k * (p.w + 0.6), 7.2), 0.45, C.neonPink, { mat: 'glow' }); }
  { const p = q(TRACK.lip - 2), a = L(p, p.w + 0.6, 6.4), e = L(p, -p.w - 0.6, 6.4); b.beam(a, e, 0.14, C.dark); for (let k = 1; k < 9; k++) { const t = k / 9; b.ball(a[0] + (e[0] - a[0]) * t, a[1] - 0.35 - Math.sin(t * PI) * 0.4, a[2] + (e[2] - a[2]) * t, 0.2, [C.sun, C.neonGreen, C.neonBlue][k % 3], { mat: 'glow', detail: 0 }); } }
  for (let i = 0; i < N; i += 34) { const p = q(i); if (!p.hole) b.light(...L(p, 0, 3.4), p.sea ? '#7fd8ff' : '#ffd9a0', 1.5, 17); }
}

function gantry(b, x, z) {
  for (const s of [-1, 1]) { const w = z + s * 7; for (const d of [-0.5, 0.5]) b.beam([x + d, 0, w], [x + d, 6.2, w], 0.09, C.steel); for (let y = 0; y < 6; y += 1) b.beam([x - 0.5, y, w], [x + 0.5, y + 1, w], 0.05, C.steel); }
  b.box(x, 5.2, z, 0.9, 1.5, 14.8, C.black);
  for (const s of [-1, 1]) for (let r = 0; r < 2; r++) for (let k = 0; k < 24; k++) b.box(x + s * 0.46, 5.25 + r * 0.32, z - 7.1 + (k + 0.5) * 0.59, 0.03, 0.31, 0.58, (r + k) % 2 ? C.black : C.white);
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) b.box(x + s * 0.48, 6.1, z - 3 + k * 1.5, 0.05, 0.42, 0.8, [C.neonPink, C.sun, C.neonGreen, C.neonBlue, C.coral][k], { mat: 'glow' });
}

// ---------- garage and its cars ----------
const sect = (b, list, color, mat = 'leaf') => { // loft: [z, half width at the bottom, half width at the top, y0, y1]
  for (let i = 0; i < list.length - 1; i++) {
    const [z0, a0, c0, l0, h0] = list[i], [z1, a1, c1, l1, h1] = list[i + 1];
    for (const s of [-1, 1]) b.quad([s * a0, l0, z0], [s * a1, l1, z1], [s * c1, h1, z1], [s * c0, h0, z0], color, mat, 0.03);
    b.quad([-c0, h0, z0], [c0, h0, z0], [c1, h1, z1], [-c1, h1, z1], color, mat, 0.03);
  }
  for (const k of [0, list.length - 1]) { const [z, a, c, l, h] = list[k]; b.quad([-a, l, z], [a, l, z], [c, h, z], [-c, h, z], color, mat, 0.03); }
};
function wheels(b, w, zs, r, rim = C.steel, t = 0.26) {
  for (const z of zs) for (const s of [-1, 1]) {
    b.cyl(s * w, r - t / 2, z, r, r, t, '#1b1c20', { seg: 14, rz: PI / 2 }).cyl(s * (w + t / 2), r - 0.015, z, r * 0.66, r * 0.66, 0.03, rim, { seg: 10, rz: PI / 2 });
    for (let k = 0; k < 5; k++) { const a = k * 1.257; b.beam([s * (w + t / 2 + 0.025), r, z], [s * (w + t / 2 + 0.025), r + Math.sin(a) * r * 0.6, z + Math.cos(a) * r * 0.6], 0.03, C.slate); }
  }
}
const lampPair = (b, x, y, z, w = 0.3, h = 0.08, col = '#fff6dc') => { for (const s of [-1, 1]) b.box(s * x, y, z, w, h, 0.05, col, { mat: 'glow' }); };
const GLASS = '#1c2b36';
export const CARS = {
  'Apex GT hypercar'(b) {
    sect(b, [[-2.25, 0.9, 0.8, 0.3, 0.82], [-1.5, 1.02, 0.92, 0.16, 0.92], [-0.2, 0.95, 0.82, 0.14, 0.72], [1.2, 1, 0.86, 0.14, 0.66], [2.3, 0.78, 0.6, 0.18, 0.38]], '#ff6a13');
    sect(b, [[-1.6, 0.6, 0.36, 0.86, 0.92], [-0.65, 0.74, 0.5, 0.72, 1.13], [0.1, 0.76, 0.5, 0.68, 1.12], [1.05, 0.72, 0.6, 0.64, 0.68]], GLASS);
    b.box(0, 1.15, -2.1, 1.85, 0.05, 0.4, C.black); for (const s of [-1, 1]) b.box(s * 0.6, 0.8, -2.08, 0.06, 0.36, 0.2, C.black).box(s * 1, 0.3, -0.75, 0.08, 0.3, 0.7, C.black);
    b.box(0, 0.1, 2.15, 1.7, 0.05, 0.5, C.black).box(0, 0.62, -2.27, 1.5, 0.05, 0.04, C.red, { mat: 'glow' }); lampPair(b, 0.62, 0.42, 2.12, 0.34, 0.05); wheels(b, 0.93, [-1.42, 1.42], 0.36, C.brass, 0.3);
  },
  'Seventy muscle'(b) {
    sect(b, [[-2.5, 0.9, 0.86, 0.36, 0.92], [-1.2, 0.98, 0.92, 0.26, 0.96], [0.4, 0.98, 0.92, 0.26, 0.92], [2.3, 0.94, 0.88, 0.3, 0.84], [2.45, 0.9, 0.86, 0.36, 0.8]], '#1e3f8f');
    sect(b, [[-1.9, 0.76, 0.6, 0.92, 0.96], [-0.9, 0.8, 0.62, 0.92, 1.36], [-0.05, 0.8, 0.62, 0.92, 1.38], [0.65, 0.8, 0.7, 0.9, 0.94]], GLASS); sect(b, [[-1.0, 0.64, 0.6, 1.34, 1.4], [0, 0.64, 0.6, 1.36, 1.42]], '#1e3f8f');
    for (const s of [-1, 1]) b.box(s * 0.27, 0.9, 1.55, 0.26, 0.025, 1.8, C.white, { rx: 0.045 }).box(s * 0.27, 1.42, -0.5, 0.26, 0.02, 1, C.white);
    b.box(0, 0.93, 1.3, 0.5, 0.12, 0.6, C.black).box(0, 0.5, 2.47, 1.7, 0.22, 0.04, C.black).box(0, 0.38, 2.5, 1.85, 0.09, 0.1, C.steel).box(0, 0.42, -2.54, 1.85, 0.09, 0.1, C.steel); lampPair(b, 0.68, 0.54, 2.5, 0.2, 0.17); lampPair(b, 0.55, 0.62, -2.53, 0.5, 0.12, C.red); wheels(b, 0.9, [-1.5, 1.5], 0.38);
  },
  'Jungle 4x4'(b) {
    b.box(0, 0.55, -0.1, 1.8, 0.62, 3.9, '#4f6b3c').box(0, 1.17, -0.75, 1.72, 0.78, 2.5, '#4f6b3c').box(0, 1.3, -0.75, 1.76, 0.5, 2.1, GLASS).box(0, 1.28, 0.52, 1.5, 0.52, 0.04, GLASS, { rx: -0.08 });
    for (const x of [-0.86, 0.86]) for (const z of [-1.95, -0.7, 0.48]) b.box(x, 1.17, z, 0.09, 0.78, 0.12, '#4f6b3c');
    b.box(0, 2.0, -0.75, 1.6, 0.06, 2.3, C.black); for (let i = 0; i < 6; i++) b.box(0, 2.07, -1.75 + i * 0.4, 1.6, 0.05, 0.05, C.black); for (let i = 0; i < 4; i++) b.box(-0.6 + i * 0.4, 2.08, 0.42, 0.26, 0.16, 0.08, '#fff6dc', { mat: 'glow' });
    b.box(-0.35, 2.12, -1, 0.6, 0.25, 0.9, C.clay).box(0.35, 2.12, -0.9, 0.5, 0.35, 0.6, C.teak); b.cyl(0, 1.0, -2.2, 0.42, 0.42, 0.24, '#1b1c20', { seg: 12, rx: PI / 2 });
    b.box(0, 0.5, 1.92, 1.9, 0.22, 0.16, C.black).box(0, 0.75, 1.86, 1.1, 0.34, 0.04, C.black); lampPair(b, 0.7, 0.85, 1.87, 0.24, 0.22); for (const s of [-1, 1]) b.beam([s * 0.75, 0.9, 1.7], [s * 0.72, 1.9, 0.55], 0.03, C.black).box(s * 0.98, 0.42, -0.1, 0.18, 0.06, 1.7, C.black); wheels(b, 0.88, [-1.35, 1.3], 0.48, C.white, 0.32);
  },
  'Riviera roadster'(b) {
    sect(b, [[-2.1, 0.62, 0.5, 0.36, 0.72], [-1.3, 0.86, 0.72, 0.24, 0.94], [-0.4, 0.86, 0.76, 0.24, 0.84], [0.5, 0.86, 0.74, 0.24, 0.84], [1.5, 0.84, 0.66, 0.24, 0.82], [2.15, 0.58, 0.46, 0.34, 0.62]], '#b3202c');
    b.box(0, 0.62, -0.35, 1.2, 0.26, 1.2, '#7a4a2a'); for (const s of [-1, 1]) b.box(s * 0.33, 0.85, -0.75, 0.46, 0.36, 0.14, '#a5673a', { rx: -0.2 }).ball(s * 0.6, 0.6, 2.0, 0.15, '#fff6dc', { mat: 'glow' });
    b.box(0, 0.86, 0.42, 1.3, 0.34, 0.03, '#cfe9ee', { rx: -0.45, mat: 'glass' }).torus(0.33, 0.96, 0.12, 0.17, 0.02, C.teak, { rx: 0.35, seg: 14 }); b.ball(0, 0.5, 2.12, 0.24, C.steel, { sy: 0.8, sz: 0.3 }).box(0, 0.32, 2.16, 1.3, 0.07, 0.08, C.steel).box(0, 0.36, -2.1, 1.2, 0.07, 0.08, C.steel); wheels(b, 0.76, [-1.3, 1.35], 0.35, C.brass, 0.2);
  },
  'Surf bus'(b) {
    sect(b, [[-2.1, 0.86, 0.88, 0.34, 1.1], [2.0, 0.88, 0.9, 0.34, 1.1], [2.18, 0.74, 0.76, 0.4, 1.05]], C.teal); sect(b, [[-2.1, 0.88, 0.76, 1.1, 1.9], [1.75, 0.9, 0.78, 1.1, 1.92], [2.12, 0.78, 0.62, 1.08, 1.84]], C.cream);
    for (const s of [-1, 1]) for (const z of [-1.45, -0.4, 0.65, 1.45]) b.box(s * 0.85, 1.24, z, 0.05, 0.46, z > 1 ? 0.5 : 0.85, GLASS, { rz: s * 0.14 }); for (const s of [-1, 1]) b.box(s * 0.36, 1.25, 2.0, 0.62, 0.45, 0.05, GLASS, { rx: -0.36 });
    b.box(0, 1.25, -2.12, 1.3, 0.42, 0.04, GLASS).cyl(0, 0.78, 2.18, 0.2, 0.2, 0.04, C.white, { seg: 14, rx: PI / 2 }).box(0, 0.36, 2.22, 1.7, 0.1, 0.08, C.white); lampPair(b, 0.55, 0.62, 2.17, 0.24, 0.24); for (const z of [-1.2, 1]) b.box(0, 1.98, z, 1.6, 0.06, 0.06, C.dark);
    [[C.coral, -0.35], [C.sun, 0.3]].forEach(([c, x]) => b.ball(x, 2.1, 0, 1, c, { sx: 0.27, sy: 0.045, sz: 1.35 }).box(x, 2.12, 0, 0.04, 0.03, 2.3, C.white)); wheels(b, 0.76, [-1.3, 1.3], 0.35, C.white, 0.2);
  },
  'Slab electric'(b) {
    sect(b, [[-2.6, 0.95, 0.9, 0.5, 1.12], [-0.1, 1, 0.72, 0.46, 1.78], [1.6, 0.98, 0.9, 0.46, 1.02], [2.6, 0.92, 0.88, 0.52, 0.86]], '#b9c0c4'); sect(b, [[-1.7, 0.94, 0.86, 1.02, 1.3], [-0.12, 0.96, 0.74, 1.04, 1.72], [1.45, 0.96, 0.92, 0.98, 1.05]], GLASS);
    b.box(0, 0.88, 2.58, 1.76, 0.04, 0.05, '#fff6dc', { mat: 'glow' }).box(0, 1.1, -2.6, 1.76, 0.04, 0.05, C.red, { mat: 'glow' }).box(0, 0.36, 0, 1.8, 0.14, 4.7, C.black); wheels(b, 0.9, [-1.6, 1.6], 0.45, C.slate, 0.3);
  },
  'Grand prix racer'(b) {
    sect(b, [[-2.3, 0.2, 0.14, 0.24, 0.66], [-1, 0.42, 0.24, 0.16, 0.98], [-0.35, 0.44, 0.34, 0.14, 0.72], [0.9, 0.32, 0.24, 0.16, 0.6], [2.4, 0.13, 0.1, 0.2, 0.34]], '#1c9c6b');
    for (const s of [-1, 1]) b.at(s * 0.62, 0, 0, 0, () => sect(b, [[-1.5, 0.22, 0.18, 0.14, 0.42], [-0.6, 0.3, 0.26, 0.14, 0.56], [0.35, 0.28, 0.24, 0.16, 0.54]], '#1c9c6b'));
    b.box(0, 0.66, -0.18, 0.5, 0.06, 0.62, C.black).torus(0, 0.92, -0.05, 0.3, 0.035, C.black, { arc: PI, seg: 10, rx: -PI / 2 + 0.1 }).box(0, 0.14, 2.35, 1.8, 0.04, 0.42, C.sun).box(0, 0.98, -2.35, 1.1, 0.05, 0.36, C.sun).box(0, 0.8, -2.42, 1.1, 0.05, 0.2, C.sun);
    for (const s of [-1, 1]) b.box(s * 0.9, 0.1, 2.35, 0.03, 0.24, 0.5, C.white).box(s * 0.55, 0.62, -2.36, 0.03, 0.42, 0.42, C.white).beam([s * 0.25, 0.4, 1.5], [s * 0.72, 0.35, 1.55], 0.03, C.black).beam([s * 0.25, 0.4, -1.7], [s * 0.7, 0.35, -1.65], 0.03, C.black); wheels(b, 0.84, [-1.65, 1.55], 0.34, C.sun, 0.36);
  },
};
function garage(b) {
  const G = GARAGE, o = { solid: true, cam: true, vary: 0.02 }, w = G.x1 - G.x0, cx = (G.x0 + G.x1) / 2, cz = (G.z0 + G.z1) / 2, H = 4.2, n = 7, bay = w / n;
  zone(b, 'Supercar Garage', G.x0, G.x1, G.z0, G.z1);
  for (let i = 0; i < n * 3; i++) for (let k = 0; k < 6; k++) { const x = G.x0 + i * bay / 3, z = G.z0 + k * (G.z1 - G.z0) / 6; b.quad([x, 0.03, z + 1.74], [x + bay / 3, 0.03, z + 1.74], [x + bay / 3, 0.03, z], [x, 0.03, z], (i + k) % 2 ? '#3a3d45' : '#e9e4d9', 'solid', 0.02); }
  b.box(cx, 0, G.z0, w, H, 0.3, '#8b96a3', o).box(G.x0, 0, cz, 0.3, H, G.z1 - G.z0, C.plaster, o).box(G.x1, 0, cz, 0.3, H, G.z1 - G.z0, C.plaster, o);
  b.box(cx, H, cz + 0.4, w + 1.2, 0.35, G.z1 - G.z0 + 1.8, '#2c313a', o).box(cx, H + 0.35, cz + 0.4, w + 0.4, 0.08, G.z1 - G.z0 + 1, '#6d8f5a');
  b.box(cx, H - 0.25, G.z1 + 0.6, w, 0.12, 0.08, C.neonPink, { mat: 'glow' }).box(cx, 0.12, G.z0 + 0.18, w - 0.5, 0.06, 0.04, C.neonBlue, { mat: 'glow' });
  const names = Object.keys(CARS);
  for (let i = 0; i <= n; i++) if (i % n) b.box(G.x0 + i * bay, 0, G.z1 - 0.2, 0.35, H, 0.35, C.dark, { solid: true });
  names.forEach((name, i) => {
    const x = G.x0 + (i + 0.5) * bay;
    b.cyl(x, 0.02, cz + 0.2, 2.85, 2.8, 0.09, '#22262e', { seg: 28 }).torus(x, 0.1, cz + 0.2, 2.82, 0.035, [C.neonBlue, C.neonPink, C.sun][i % 3], { seg: 28, mat: 'glow' });
    b.at(x, 0.11, cz + 0.2, (i % 2 ? 0.32 : -0.32), () => { CARS[name](b); b.collide(-1, 0, -2.4, 1, 1.25, 2.4); });
    for (const k of [-1, 1]) b.box(x + k * 0.9, H - 0.1, cz, 0.16, 0.06, 7, C.warm, { mat: 'glow' });
    b.light(x, H - 0.7, cz + 0.4, '#fff0d8', 1.7, 9);
    b.interact(x, 1, G.z1 - 1, 2.1, `Admire the ${name}`, `car:${name}`);
  });
  for (const [i, k] of [[1, 0], [3, 1], [5, 2]]) b.at(G.x0 + i * bay, 0, G.z0 + 0.45, 0, () => { b.box(0, 0, 0, 1.5, 0.95, 0.5, [C.red, C.sun, C.teal][k], { solid: true }); for (let y = 0; y < 4; y++) b.box(0, 0.1 + y * 0.22, 0.26, 1.35, 0.02, 0.02, C.steel); b.box(0, 0.95, 0, 1.55, 0.04, 0.55, C.black); });
}

// ---------- basketball ----------
function court(b) {
  const { x0, x1, z0, z1 } = COURT, cx = 38, cz = 29, flat = (a, e, c, d, y, col, m = 'solid', v = 0.03) => b.quad([a, y, d], [e, y, d], [e, y, c], [a, y, c], col, m, v);
  zone(b, 'Basketball Court', x0, x1, z0, z1);
  flat(x0, x1, z0, z1, 0.02, '#2a7f86', 'solid', 0.01);
  for (let x = 30.5; x < 45.4; x += 1.5) for (let z = 15.2; z < 42.7; z += 2.76) flat(x, x + 1.5, z, z + 2.76, 0.03, '#d98b4a', 'solid', 0.05);
  const line = (x, z, w, d) => flat(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0.045, C.white, 'leaf', 0), W = 0.07;
  line(cx, 15.2, 15, W); line(cx, 42.8, 15, W); line(30.5, cz, W, 27.6); line(45.5, cz, W, 27.6); line(cx, cz, 15, W);
  const arc = (x, z, r, a0, a1, n = 26) => { for (let i = 0; i < n; i++) { const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n, P = (a, k) => [x + Math.cos(a) * k, 0.046, z + Math.sin(a) * k]; b.quad(P(p, r), P(q, r), P(q, r - W), P(p, r - W), C.white, 'leaf', 0); } };
  arc(cx, cz, 1.8, 0, PI * 2);
  HOOPS.forEach((h, i) => {
    const s = h.d, base = s > 0 ? 15.2 : 42.8;
    flat(cx - 2.45, cx + 2.45, Math.min(base, base + s * 5.8), Math.max(base, base + s * 5.8), 0.036, i ? '#7b52c7' : '#c4423a', 'solid', 0);
    line(cx - 2.45, base + s * 2.9, W, 5.8); line(cx + 2.45, base + s * 2.9, W, 5.8); line(cx, base + s * 5.8, 4.9, W); arc(cx, base + s * 5.8, 1.8, 0, PI * 2);
    const t = Math.acos(6.4 / 6.75); arc(cx, h.z, 6.75, s > 0 ? t : -t, s > 0 ? PI - t : -(PI - t), 30); for (const k of [-1, 1]) line(cx + k * 6.4, (base + h.z + s * Math.sin(t) * 6.75) / 2, W, Math.abs(h.z + s * Math.sin(t) * 6.75 - base));
    // stand, glass board, rim and net
    const bz = h.z - s * (R + 0.17), pz = base - s * 0.55;
    b.box(cx, 0, pz, 0.34, 3.3, 0.34, C.navy, { solid: true }).box(cx, 0, pz, 0.7, 1.9, 0.7, C.sun, { solid: true }).beam([cx, 3.1, pz], [cx, 3.5, bz - s * 0.06], 0.1, C.navy).beam([cx, 2.3, pz], [cx, 3.1, bz - s * 0.06], 0.07, C.navy);
    b.box(cx, RIM - 0.12, bz, 1.8, 1.07, 0.04, '#dff3f7', { mat: 'glass' }).box(cx, RIM - 0.12, bz, 1.8, 1.07, 0.02, '#dff3f7', { mat: 'glass' });
    for (const [x, y, w, d] of [[0, -0.14, 1.86, 0.06], [0, 0.93, 1.86, 0.06], [-0.9, -0.12, 0.06, 1.07], [0.9, -0.12, 0.06, 1.07], [0, 0.1, 0.6, 0.05], [0, 0.55, 0.6, 0.05], [-0.3, 0.1, 0.05, 0.5], [0.3, 0.1, 0.05, 0.5]]) b.box(cx + x, RIM + y, bz + s * 0.025, w, d, 0.03, Math.abs(x) > 0.5 || w > 1 ? C.white : C.coral);
    b.torus(h.x, RIM, h.z, R, 0.017, '#ff5a1f', { seg: 20 }).box(cx, RIM - 0.05, (bz + h.z - s * R) / 2, 0.16, 0.05, 0.18, '#ff5a1f');
    for (let k = 0; k < 12; k++) for (const e of [-1, 1]) { const A = (j, y, r) => [h.x + Math.cos(j * PI / 6) * r, RIM + y, h.z + Math.sin(j * PI / 6) * r]; b.beam(A(k, -0.01, R), A(k + e * 0.5, -0.2, R * 0.78), 0.006, C.white, { seg: 3 }).beam(A(k + e * 0.5, -0.2, R * 0.78), A(k + e, -0.42, R * 0.6), 0.006, C.white, { seg: 3 }); }
  });
  // fence, open on the garden side
  const posts = (axis, c, a, e) => {
    const m = (a + e) / 2, w = e - a, box = (y, h, t, col, q) => (axis === 'x' ? b.box(m, y, c, w, h, t, col, q) : b.box(c, y, m, t, h, w, col, q));
    box(0.05, 3.5, 0.02, '#cfe9ee', { mat: 'glass' }); for (const y of [0.05, 1.8, 3.55]) box(y, 0.05, 0.06, C.navy); box(0, 4, 0.12, null, { solid: true });
    const n = Math.round(w / 3); for (let i = 0; i <= n; i++) { const p = a + w * i / n; axis === 'x' ? b.box(p, 0, c, 0.09, 3.7, 0.09, C.navy) : b.box(c, 0, p, 0.09, 3.7, 0.09, C.navy); }
  };
  posts('x', z0, x0, x1); posts('x', z1, x0, x1); posts('z', x1, z0, z1); posts('z', x0, z0, 26.6); posts('z', x0, 31.4, z1);
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { b.beam([x, 0, z], [x, 7.4, z], 0.1, C.navy, { seg: 6 }).box(x, 7.4, z, 1.1, 0.5, 0.5, C.black, { ry: PI / 4 }).box(x, 7.36, z, 0.9, 0.05, 0.4, '#fff6dc', { mat: 'glow', ry: PI / 4 }); b.light(x + (cx - x) * 0.35, 5.4, z + (cz - z) * 0.35, '#eaf2ff', 2.1, 16); }
  for (const z of [22, 36]) b.at(48.6, 0, z, -PI / 2, () => bench(b, 5));
}
function bench(b, w) { b.box(0, 0.4, 0, w, 0.07, 0.45, C.teak); for (const s of [-1, 1]) b.box(s * (w / 2 - 0.4), 0, 0, 0.1, 0.4, 0.4, C.black); b.collide(-w / 2, 0, -0.22, w / 2, 0.45, 0.22); }

// ---------- garden, paddock ----------
function garden(b) {
  b.at(-12, 0, 36.5, 0, () => {
    zone(b, 'Fire Pit Lounge', -18, -6, 31, 42);
    b.cyl(0, 0, 0, 4.6, 4.6, 0.04, '#d8ccb4', { seg: 22 }); F.firepit(b);
    for (const a of [0, PI / 2, PI, -PI / 2]) b.at(Math.sin(a) * -3.2, 0, Math.cos(a) * -3.2, a, () => F.sofa(b, { w: 2.6, color: C.linen, accent: a ? C.coral : C.teal }));
  });
  for (const [x, z] of [[8.5, 32.5], [12, 32.5], [15.5, 32.5], [19, 32.5]]) b.at(x, 0, z, 0, () => F.lounger(b, {}));
  b.at(10.2, 0, 31.6, 0, () => F.umbrella(b, { color: C.coral })).at(17.2, 0, 31.6, 0, () => F.umbrella(b, { color: C.sun }));
  b.at(-28, 0, 37, 0.4, () => F.hammock(b, { color: C.teal })).at(-34, 0, 38, -0.3, () => F.hammock(b, { color: C.sun }));
  for (const s of [-1, 1]) { b.at(s * 5.2, 0, 13, 0, () => F.frangipani(b, { s: 1.5 })).at(s * 2.4, 0, 11.2, 0, () => F.lantern(b, { h: 0.9, lit: true })); for (let z = 14; z < 24; z += 3) b.box(s * 7.2, 0, z, 1.1, 0.95, 2.6, C.leaf2, { solid: true, vary: 0.1, mat: 'leaf' }); }
  b.light(0, 3.4, 12.5, '#ffc890', 1.4, 11).light(0, 3, 26, '#ffd29a', 1.4, 14).light(-22, 3, 34, '#ffd29a', 1.3, 14).light(18, 3, 30, '#ffd29a', 1.2, 13).light(-40, 3, 34, '#ffd29a', 1.3, 15).light(0, 3, 40, '#ffd29a', 1.2, 13);
  // string lights over the crossing
  const poles = [[-6.5, 23.5], [6.5, 23.5], [6.5, 30], [-6.5, 30]];
  poles.forEach(([x, z], i) => { const [ex, ez] = poles[(i + 1) % 4]; b.beam([x, 0, z], [x, 4.4, z], 0.06, C.dark, { seg: 6 }).collide(x - 0.1, 0, z - 0.1, x + 0.1, 3, z + 0.1); for (const [px, pz] of [[ex, ez], poles[(i + 2) % 4]]) for (let k = 1; k < 12; k++) { const t = k / 12; b.ball(x + (px - x) * t, 4.35 - Math.sin(t * PI) * 0.7, z + (pz - z) * t, 0.07, C.warm, { mat: 'glow', detail: 0 }); } });
  // planting wherever nothing else is
  const taken = (x, z, r) => (Math.abs(x - RING.x) < 7 + r && Math.abs(z - RING.z) < 7 + r) || nearTrack(x, z) < r + 1.2 || (z < 48.5 && Math.abs(x) < 57 && !(x > -56 && x < -22 && z > 32 && z < 45 && Math.hypot(x + 31, z - 37.5) > 7) && !(x > 50 && z < 46)) || Math.abs(x) > 70 || z > 110 || z < 13;
  for (let i = 0, k = 0; i < 900 && k < 46; i++) { const x = (b.rand() - 0.5) * 140, z = 12 + b.rand() * 98; if (taken(x, z, 2.2)) continue; k++; F.palmFronds(b, x, 0, z, { h: 5 + b.rand() * 4.5, len: 2.5 + b.rand(), n: 9, trunk: 0.19, lean: (b.rand() - 0.5) * 2 }); b.collide(x - 0.25, 0, z - 0.25, x + 0.25, 3, z + 0.25); }
  for (let i = 0, k = 0; i < 1500 && k < 130; i++) { const x = (b.rand() - 0.5) * 142, z = 12 + b.rand() * 98, s = 0.5 + b.rand() * 1.1; if (taken(x, z, s)) continue; k++; b.ball(x, s * 0.4, z, s, [C.leaf, C.leaf2, '#4b8f3f', '#79a84a', C.pink][(b.rand() * 5) | 0], { sy: 0.75, vary: 0.1 }).collide(x - s * 0.6, 0, z - s * 0.6, x + s * 0.6, s, z + s * 0.6); }
  for (let i = 0, k = 0; i < 400 && k < 14; i++) { const x = (b.rand() - 0.5) * 136, z = 50 + b.rand() * 58; if (taken(x, z, 1)) continue; k++; for (let y = 0; y < 3; y++) b.torus(x, 0.17 + y * 0.32, z, 0.4, 0.17, y % 2 ? C.white : '#d8433b', { seg: 12 }); }
}

function paddock(b) {
  zone(b, 'Kart Paddock', -34, 26, 42, 48.3);
  for (let x = -34; x < 24; x += 2) b.quad([x, 0.025, 48], [x + 2, 0.025, 48], [x + 2, 0.025, 44], [x, 0.025, 44], (x / 2) % 2 ? '#5b5e66' : '#64676f', 'solid', 0.03);
  // canopy
  for (const x of [-33, -23, -13]) for (const z of [44.3, 47]) b.box(x, 0, z, 0.14, 3, 0.14, C.dark, { solid: true });
  for (let i = 0; i < 10; i++) b.box(-33.5 + (i + 0.5) * 2.1, 3 + (i % 2) * 0.01, 45.6, 2.1, 0.1, 3.6, i % 2 ? C.white : '#d8433b', { solid: true, cam: true });
  for (const x of [-30, -16]) b.at(x, 0, 44.4, 0, () => { b.box(0, 0, 0, 2.2, 0.9, 0.55, C.navy, { solid: true }); for (let i = 0; i < 4; i++) b.ball(-0.75 + i * 0.5, 1.06, 0, 0.17, [C.red, C.sun, C.white, C.teal][i], { sy: 1.05 }).box(-0.75 + i * 0.5, 1.02, 0.13, 0.22, 0.09, 0.08, C.black); });
  b.light(-28, 2.6, 46, '#ffe2bd', 1.3, 11).light(-14, 2.6, 46, '#ffe2bd', 1.3, 11).light(2, 3, 45, '#ffe2bd', 1.2, 11).light(18, 3.4, 45, '#ffe2bd', 1.3, 12);
  const B = BOARDS.laps; // the lap record board stands here
  for (const s of [-1, 1]) b.box(B.x + s * 2.2, 0, B.z + 0.12, 0.14, B.y + 1.4, 0.14, C.dark, { solid: true });
  b.box(B.x, B.y - B.h / 2 - 0.1, B.z + 0.1, B.w + 0.2, B.h + 0.2, 0.12, C.black);
  const H = BOARDS.hoops; for (const s of [-1, 1]) b.box(H.x + 0.12, 0, H.z + s * 1.5, 0.1, H.y + 0.9, 0.1, C.navy); b.box(H.x + 0.08, H.y - H.h / 2 - 0.08, H.z, 0.1, H.h + 0.16, H.w + 0.16, C.black);
  // grandstand by the finish line
  b.at(17, 0, 0, 0, () => { for (let r = 0; r < 4; r++) { b.box(0, 0, 47 - r * 1.05, 13, 0.4 + r * 0.42, 1.05, C.plaster, { solid: true }).box(0, 0.4 + r * 0.42, 47 - r * 1.05 - 0.1, 13, 0.05, 0.5, [C.coral, C.sun, C.teal, C.coral][r]); for (let i = 0; i < 6; i++) b.seat(-5.4 + i * 2.15, 0.45 + r * 0.42, 47 - r * 1.05, 0, { label: 'Watch the race' }); } });
}

// ---------- boxing ring ----------
function ring(b) {
  const D = RING.deck, Y = RING.y, red = '#c8372f', blue = '#2c5fb8', E = 3.28;
  zone(b, 'Boxing Ring', RING.x - 6.6, RING.x + 6.6, RING.z - 6.6, RING.z + 6.6);
  b.at(RING.x, 0, RING.z, 0, () => {
    b.quad([-6.4, 0.02, 6.4], [6.4, 0.02, 6.4], [6.4, 0.02, -6.4], [-6.4, 0.02, -6.4], '#5d6068', 'solid', 0.02);
    b.box(0, 0, 0, D * 2, Y - 0.05, D * 2, '#1d2430', { solid: true, cam: true }).box(0, Y - 0.05, 0, D * 2, 0.05, D * 2, '#a9a498', { vary: 0.01 }).box(0, Y, 0, 6.2, 0.012, 6.2, '#2f6f90', { vary: 0.01 });
    b.cyl(0, Y + 0.012, 0, 1.15, 1.15, 0.006, '#b9b2a2', { seg: 28 }).cyl(0, Y + 0.018, 0, 1.02, 1.02, 0.004, '#2f6f90', { seg: 28 }); b.ball(0, Y + 0.02, 0, 0.5, '#c98f22', { sy: 0.02 });
    for (const s of [-1, 1]) { b.box(0, 0.25, s * (D + 0.02), 5.4, 0.45, 0.02, C.sun, { mat: 'glow' }); b.box(s * (D + 0.02), 0.25, 0, 0.02, 0.45, 5.4, C.neonPink, { mat: 'glow' }); }
    for (const [x, z] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) {
      const c = x === z ? (x < 0 ? red : blue) : C.white;
      b.cyl(x * E, Y, z * E, 0.09, 0.09, 1.5, C.steel, { seg: 8 }).box(x * (E - 0.13), Y + 0.42, z * (E - 0.13), 0.3, 1.0, 0.16, c, { ry: x === z ? PI / 4 : -PI / 4 });
      b.box(x * 4.7, 0, z * 4.7, 0.22, 5.3, 0.22, C.black, { solid: true });
    }
    for (const s of [-1, 1]) for (const [i, y] of [0.45, 0.85, 1.25].entries()) { const c = [blue, C.white, red][i]; b.beam([-E, Y + y, s * E], [E, Y + y, s * E], 0.028, c, { seg: 6 }).beam([s * E, Y + y, -E], [s * E, Y + y, E], 0.028, c, { seg: 6 }); }
    for (const s of [-1, 1]) { b.collide(-D, 0, s * E - 0.1, D, Y + 1.9, s * E + 0.1).collide(s * E - 0.1, 0, -D, s * E + 0.1, Y + 1.9, D); b.box(0, 5.1, s * 4.7, 9.6, 0.2, 0.2, C.black).box(s * 4.7, 5.1, 0, 0.2, 0.2, 9.6, C.black).box(s * 1.6, 5.1, 0, 0.2, 0.2, 9.4, C.black); for (const z of [-1.6, 1.6]) b.cyl(s * 1.6, 4.72, z, 0.42, 0.18, 0.36, C.black, { seg: 9 }).cyl(s * 1.6, 4.7, z, 0.38, 0.38, 0.03, '#fff6dc', { seg: 9, mat: 'glow' }); }
    b.light(0, 5.6, 0, '#ffe9c8', 0.75, 12);
    for (const s of [-1, 1]) { // corner steps, stools and somewhere to watch from
      const c = s < 0 ? red : blue;
      b.at(s * 4.05, 0, s * 2.2, 0, () => b.box(0, 0, 0, 0.7, 0.33, 1.1, c, { solid: true }).box(-s * 0.18, 0.33, 0, 0.36, 0.33, 1.1, c, { solid: true }));
      b.cyl(s * 4.1, 0, s * 3.4, 0.2, 0.16, 0.5, c, { seg: 8 });
      b.interact(s * 4.4, 0.9, s * 2.2, 2.1, `Step into the ${s < 0 ? 'red' : 'blue'} corner`, `ring:${s < 0 ? 0 : 1}`);
      b.at(0, 0, s * 5.7, s > 0 ? PI : 0, () => { bench(b, 6); for (let i = 0; i < 4; i++) b.seat(-2.1 + i * 1.4, 0.47, 0, 0); });
    }
    // punch bags
    for (const x of [-5.9, 5.9]) b.box(x, 0, 2.6 * Math.sign(-x), 0.14, 2.9, 0.14, C.black, { solid: true }).box(x - Math.sign(x) * 0.35, 2.8, 2.6 * Math.sign(-x), 0.85, 0.1, 0.1, C.black).cyl(x - Math.sign(x) * 0.65, 1.0, 2.6 * Math.sign(-x), 0.2, 0.2, 1.25, x < 0 ? red : blue, { seg: 9, solid: true }).beam([x - Math.sign(x) * 0.65, 2.2, 2.6 * Math.sign(-x)], [x - Math.sign(x) * 0.65, 2.85, 2.6 * Math.sign(-x)], 0.015, C.steel);
  });
}
