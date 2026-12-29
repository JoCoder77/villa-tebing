// The villa. Ocean is toward -z, the hillside toward +z. Three storeys:
// y = -4 (lower suites, cinema, spa), y = 0 (living, kitchen, games, pool), y = 4 (upper suites).
import * as F from './furniture.js';
const { C } = F;
import { DOCK } from './jetski.js';
import { yard } from './yard.js';
const PI = Math.PI;
export const LEVELS = { lower: -4, main: 0, upper: 4 };
export const POOL = { x0: -9, x1: 9, z0: -24.6, z1: -18, y: -0.12, floor: -1.5 };
const TH = 0.24;

// ---------- structure helpers ----------
const run = (b, axis, c, a0, a1, y0, y1, t, color, o = {}) => {
  if (a1 - a0 < 0.01 || y1 - y0 < 0.01) return;
  const m = (a0 + a1) / 2, w = a1 - a0;
  axis === 'x' ? b.box(m, y0, c, w, y1 - y0, t, color, o) : b.box(c, y0, m, t, y1 - y0, w, color, o);
};

// A wall along an axis with rectangular holes: { a, b, y0, y1, glass }, heights relative to y0.
function wall(b, axis, c, a0, a1, y0, y1, color, holes = [], t = TH) {
  const o = { solid: true, cam: true, vary: 0.015 };
  let at = a0;
  for (const h of [...holes].sort((p, q) => p.a - q.a)) {
    const lo = y0 + (h.y0 || 0), hi = y0 + (h.y1 ?? 2.6);
    run(b, axis, c, at, h.a, y0, y1, t, color, o);
    run(b, axis, c, h.a, h.b, y0, lo, t, color, o);
    run(b, axis, c, h.a, h.b, hi, y1, t, color, o);
    const trim = h.trim || C.teak;
    run(b, axis, c, h.a - 0.04, h.a + 0.04, lo, hi, t + 0.08, trim);
    run(b, axis, c, h.b - 0.04, h.b + 0.04, lo, hi, t + 0.08, trim);
    run(b, axis, c, h.a - 0.04, h.b + 0.04, hi - 0.04, hi + 0.06, t + 0.09, trim);
    if (h.glass) {
      run(b, axis, c, h.a - 0.04, h.b + 0.04, lo - 0.05, lo + 0.04, t + 0.12, trim);
      run(b, axis, c, h.a, h.b, lo, hi, 0.04, '#cfe9ee', { mat: 'glass', solid: true, cam: true });
      const n = Math.max(1, Math.round((h.b - h.a) / 1.6));
      for (let i = 1; i < n; i++) { const m = h.a + (h.b - h.a) * i / n; run(b, axis, c, m - 0.03, m + 0.03, lo, hi, 0.09, trim); }
    }
    at = h.b;
  }
  run(b, axis, c, at, a1, y0, y1, t, color, o);
}

// Floor to ceiling glazing with walk-through gaps.
function glazing(b, axis, c, a0, a1, y0, y1, doors = [], step = 2.5) {
  const pane = { mat: 'glass', solid: true, cam: true };
  const spans = [];
  let at = a0;
  for (const [d0, d1] of doors) {
    spans.push([at, d0]);
    run(b, axis, c, d0, d1, y0 + 2.7, y1, 0.04, '#cfe9ee', pane);
    run(b, axis, c, d0, d1, y0 + 2.62, y0 + 2.74, 0.14, C.dark);
    // sliding leaf parked beside the gap
    run(b, axis, c + 0.1, d1, Math.min(d1 + 1.2, a1), y0 + 0.02, y0 + 2.6, 0.03, '#cfe9ee', { mat: 'glass' });
    at = d1;
  }
  spans.push([at, a1]);
  for (const [s0, s1] of spans) {
    run(b, axis, c, s0, s1, y0, y1, 0.04, '#cfe9ee', pane);
    const n = Math.max(1, Math.round((s1 - s0) / step));
    for (let i = 0; i <= n; i++) { const m = s0 + (s1 - s0) * i / n; run(b, axis, c, m - 0.05, m + 0.05, y0, y1, 0.14, C.dark); }
  }
  run(b, axis, c, a0, a1, y1 - 0.12, y1, 0.18, C.dark);
}

function railing(b, axis, c, a0, a1, y) {
  run(b, axis, c, a0, a1, y, y + 0.98, 0.03, '#cfe9ee', { mat: 'glass' });
  run(b, axis, c, a0, a1, y + 0.98, y + 1.05, 0.1, C.teak);
  run(b, axis, c, a0, a1, y, y + 0.06, 0.08, C.dark);
  run(b, axis, c, a0, a1, y, y + 1.05, 0.1, null, { solid: true });
  const n = Math.max(1, Math.round((a1 - a0) / 2));
  for (let i = 0; i <= n; i++) { const m = a0 + (a1 - a0) * i / n; run(b, axis, c, m - 0.03, m + 0.03, y, y + 1, 0.06, C.dark); }
}

function slab(b, x0, x1, z0, z1, y, finish = 'teak', th = 0.3) {
  b.box((x0 + x1) / 2, y - th, (z0 + z1) / 2, x1 - x0, th - 0.02, z1 - z0, C.plaster, { vary: 0.01 });
  b.collide(x0, y - th, z0, x1, y, z1, { cam: true });
  const q = (a0, a1, c0, c1, col, v) => b.quad([a0, y, c1], [a1, y, c1], [a1, y, c0], [a0, y, c0], col, 'solid', v);
  if (finish === 'marble' || finish === 'stone') {
    const s = finish === 'marble' ? 1.5 : 1, col = finish === 'marble' ? C.marble : '#c9bfae';
    for (let x = x0; x < x1 - 0.01; x += s) for (let z = z0; z < z1 - 0.01; z += s) q(x, Math.min(x + s, x1), z, Math.min(z + s, z1), col, finish === 'marble' ? 0.03 : 0.08);
    return;
  }
  const col = { teak: '#b07a48', pale: '#cda679', deck: '#99683f', dark: '#6d4a34' }[finish] || finish;
  let i = 0;
  for (let z = z0; z < z1 - 0.01; z += 0.45, i++) {
    for (let x = x0 - (i % 3) * 1.1; x < x1; x += 3.3) {
      const a = Math.max(x, x0), e = Math.min(x + 3.3, x1);
      if (e > a) q(a, e, z, Math.min(z + 0.45, z1), col, 0.1);
    }
  }
}

function flight(b, x0, dir, y, { fill = false } = {}) {
  const n = 16, rise = 0.25, going = 0.35;
  for (let i = 0; i < n; i++) {
    const xc = x0 + dir * (i + 0.5) * going, top = y + (i + 1) * rise;
    b.box(xc, top - 0.09, 9, going + 0.05, 0.09, 1.98, C.teak);
    b.box(xc, fill ? y : top - 0.3, 9, going, fill ? top - y - 0.09 : 0.21, 1.9, C.plaster, { vary: 0.01 });
    b.collide(xc - going / 2, fill ? y : top - 0.3, 8, xc + going / 2, top, 10);
    b.collide(xc - going / 2, top, 7.95, xc + going / 2, top + 1, 8.05);
    if (i % 2 === 0) b.box(xc, top, 8, 0.03, 0.95, 0.03, C.brass);
    b.box(xc, top - 0.13, 8.02, 0.25, 0.03, 0.03, C.warm, { mat: 'glow' });
  }
  b.beam([x0, y + 1.1, 8], [x0 + dir * n * going, y + n * rise + 0.95, 8], 0.045, C.teak);
}

// Hipped alang-alang thatch in overlapping courses, with a timber underside.
function thatchRoof(b, x0, x1, z0, z1, eave, rise) {
  const half = Math.min(x1 - x0, z1 - z0) / 2, courses = 7;
  const ring = (t, dy = 0) => { const i = half * t * 0.97; return [x0 + i, x1 - i, z0 + i, z1 - i, eave + rise * t + dy]; };
  const face = (A, B, col, mat, n, rag) => {
    const [ax0, ax1, az0, az1, ay] = A, [bx0, bx1, bz0, bz1, by] = B;
    const sides = [
      [[ax0, az1], [ax1, az1], [bx1, bz1], [bx0, bz1]], [[ax1, az0], [ax0, az0], [bx0, bz0], [bx1, bz0]],
      [[ax1, az1], [ax1, az0], [bx1, bz0], [bx1, bz1]], [[ax0, az0], [ax0, az1], [bx0, bz1], [bx0, bz0]]];
    for (const [p, q, r, s] of sides) {
      const lerp = (u, v, t) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
      let d0 = 0;
      for (let i = 0; i < n; i++) {
        const P = lerp(p, q, i / n), Q = lerp(p, q, (i + 1) / n), R = lerp(s, r, (i + 1) / n), S = lerp(s, r, i / n);
        const d1 = i === n - 1 ? 0 : rag * b.rand();
        b.quad([P[0], ay - d0, P[1]], [Q[0], ay - d1, Q[1]], [R[0], by, R[1]], [S[0], by, S[1]], col, mat, rag ? 0.13 : 0.03);
        d0 = d1;
      }
    }
  };
  for (let i = 0; i < courses; i++) {
    const A = ring(i / courses), B = ring((i + 1) / courses, 0.02), o = 0.2;
    face([A[0] - o, A[1] + o, A[2] - o, A[3] + o, A[4] - 0.02 + 0.2], [B[0], B[1], B[2], B[3], B[4] + 0.34], i % 2 ? '#ad8a55' : '#a07c48', 'leaf', 26, 0.13);
  }
  face(ring(0), ring(1), '#9a6a40', 'leaf', 1, 0);
  const [e0, e1, e2, e3, ey] = ring(0), [r0, r1, r2, r3, ry] = ring(1);
  for (const [p, q] of [[[e0, ey, e2], [r0, ry, r2]], [[e1, ey, e2], [r1, ry, r2]], [[e0, ey, e3], [r0, ry, r3]], [[e1, ey, e3], [r1, ry, r3]]]) b.beam(p, q, 0.14, C.dark);
  // rafters
  const nx = Math.round((x1 - x0) / 1.8), nz = Math.round((z1 - z0) / 1.8);
  const lift = (x, z) => Math.min(x - x0, x1 - x, z - z0, z1 - z) / half * rise + eave - 0.06;
  for (let i = 1; i < nx; i++) {
    const x = x0 + (x1 - x0) * i / nx, reach = Math.min(half * 0.96, x - x0, x1 - x);
    b.beam([x, ey - 0.06, z0], [x, lift(x, z0 + reach), z0 + reach], 0.055, C.dark).beam([x, ey - 0.06, z1], [x, lift(x, z1 - reach), z1 - reach], 0.055, C.dark);
  }
  for (let i = 1; i < nz; i++) {
    const z = z0 + (z1 - z0) * i / nz, reach = Math.min(half * 0.96, z - z0, z1 - z);
    b.beam([x0, ey - 0.06, z], [x0 + reach, lift(x0 + reach, z), z], 0.055, C.dark).beam([x1, ey - 0.06, z], [x1 - reach, lift(x1 - reach, z), z], 0.055, C.dark);
  }
  const rx = (r0 + r1) / 2, rz = (r2 + r3) / 2;
  b.box(rx, ry + 0.2, rz, r1 - r0 + 0.7, 0.35, r3 - r2 + 0.7, '#7d5e35');
  for (const s of [-1, 1]) b.cyl(rx, ry + 0.5, rz + s * (r3 - r2) / 2, 0.2, 0.03, 0.9, C.clay, { seg: 6 });
}

function cladding(b, x0, x1, y0, y1, z, dir) {
  for (let y = y0, r = 0; y < y1 - 0.02; y += 0.32, r++) {
    for (let x = x0 - (r % 2) * 0.45; x < x1; x += 0.9) {
      const a = Math.max(x, x0), e = Math.min(x + 0.88, x1);
      if (e - a > 0.05) b.box((a + e) / 2, y, z + dir * 0.03, e - a, Math.min(0.305, y1 - y), 0.05 + b.rand() * 0.07, C.stone, { vary: 0.13 });
    }
  }
}

function vines(b, x0, x1, y, z, max = 1.6) {
  for (let x = x0; x < x1; x += 0.2) {
    const len = max * (0.25 + 0.75 * b.rand()) * (0.55 + 0.45 * Math.sin(x * 1.7));
    for (let d = 0; d < len; d += 0.17) {
      F.leaf(b, x + (b.rand() - 0.5) * 0.12, y - d, z - 0.05 - b.rand() * 0.1, -PI / 2 + (b.rand() - 0.5) * 2, 0.24, 0.17, -0.7, b.rand() > 0.5 ? C.leaf : C.leaf2);
    }
  }
}

const zone = (b, name, x0, x1, z0, z1, y) => b.zones.push({ name, x0, x1, z0, z1, y });

// ---------- suites ----------
// Each suite is 7.5 m wide, z from -10 (ocean) to 5 (corridor). s = +1/-1 picks
// the side of the entry passage; the bathroom fills the other side.
function suite(b, xc, y, s, { name, floor = 'teak', color, wallColor = C.plaster, furnish, bedOpts = {}, noBed }) {
  zone(b, name, xc - 3.75, xc + 3.75, -10, 5, y);
  b.at(xc, y, 0, 0, () => {
    const lo = Math.min(-s * 3.75, s * 0.75), hi = Math.max(-s * 3.75, s * 0.75);
    wall(b, 'x', 1, lo, hi, 0, 3.7, wallColor);
    wall(b, 'z', s * 0.75, 1, 5, 0, 3.7, wallColor, [{ a: 1.5, b: 2.8, y1: 2.4 }]);
    // bathroom
    b.box((lo + hi) / 2, 0.005, 3, hi - lo - 0.2, 0.015, 3.8, C.slate, { vary: 0 });
    b.at(-s * 2.4, 0, 1.85, 0, F.bathtub);
    b.at(-s * 2.0, 0, 4.5, PI, F.vanity);
    b.at(-s * 3.3, 0, 3.3, s * PI / 2, F.toilet);
    b.at(-s * 0.15, 0, 4.25, PI, F.shower);
    b.at(-s * 0.9, 0, 1.4, 0, () => F.pottedPlant(b, { kind: 'snake', s: 0.7, pot: C.white }));
    b.light(-s * 1.8, 3, 3, '#ffe0b8', 0.7, 6);
    // passage
    b.at(s * 3.35, 0, 3.05, -s * PI / 2, F.wardrobe);
    // sleeping
    b.at(-s * 1.5, 0, -1.3, 0, () => F.rug(b, { w: 4.2, d: 3, color: C.cream, accent: color }));
    if (!noBed) {
      b.at(-s * 1.5, 0, -0.42, PI, () => F.bed(b, { color, ...bedOpts }));
      for (const k of [-1, 1]) b.at(-s * 1.5 + k * 1.6, 0, 0.5, PI, F.nightstand);
      b.at(-s * 1.5, 0, 0.86, PI, () => F.art(b, { w: 1.7, h: 0.95, y: 1.75, kind: b.suites || 0 }));
    }
    b.suites = (b.suites || 0) + 1;
    b.at(0, 3.7, -5, 0, () => F.pendant(b, { drop: 0.5, r: 0.45 }));
    b.light(-s * 1.5, 1.4, 0, '#ffbf85', 0.7, 7);
    // curtains
    for (const k of [-1, 1]) for (let i = 0; i < 5; i++) b.box(k * (3.5 - i * 0.12), 0.05, -9.7 + (i % 2) * 0.07, 0.13, 3.5, 0.08, C.white, { vary: 0.03 });
    furnish(b, s, color);
  });
}

const SUITES = {
  ocean: { name: 'Ocean Master Suite', color: C.navy, floor: 'teak', bedOpts: { w: 2.4, canopy: true }, furnish(b, s) {
    b.at(-s * 1.7, 0, -6, s * PI / 2, () => F.sofa(b, { w: 3, color: C.cream, accent: C.navy }));
    b.at(s * 0.4, 0, -6, 0, () => { F.rug(b, { w: 3.4, round: true, accent: C.navy }); F.coffeeTable(b); });
    b.at(s * 3.5, 0, -6, -s * PI / 2, () => F.tv(b, { w: 2.2 }));
    b.at(-s * 2.9, 0, -8.7, PI, F.telescope);
    b.at(s * 2.6, 0, -8.6, 0, () => F.pottedPlant(b, { kind: 'palm', s: 1.1, pot: C.white }));
  } },
  frangipani: { name: 'Frangipani Suite', color: C.pink, wallColor: '#f4e0d3', bedOpts: { canopy: true, frame: C.pale }, furnish(b, s) {
    b.at(-s * 1.9, 0, -7, s * 2.2, () => F.eggChair(b, { color: C.pink }));
    b.at(s * 0.4, 0, -6.2, 0, () => { F.rug(b, { w: 3.6, round: true, accent: C.pink }); F.coffeeTable(b, { wood: C.pale }); });
    b.at(s * 2.5, 0, -6.4, -s * PI / 2, () => F.armchair(b, { color: C.pink }));
    b.at(0.2, 0, -4.4, PI, () => F.armchair(b, { color: C.cream }));
    b.at(-s * 2.9, 0, -4.6, 0, () => { b.cyl(0, 0, 0, 0.4, 0.5, 0.5, C.white, { seg: 8, solid: true }); b.at(0, 0.45, 0, 0, () => F.frangipani(b, { s: 0.7 })); });
    b.at(s * 3.3, 0, -3.2, -s * PI / 2, () => F.desk(b, { w: 1.4 }));
  } },
  volcano: { name: 'Mount Agung Suite', color: C.clay, wallColor: '#ead9c4', bedOpts: { frame: C.dark, head: 1.6 }, furnish(b, s) {
    b.at(s * 3.5, 0, -6.2, -s * PI / 2, () => F.bookshelf(b, { w: 3.6 }));
    b.at(s * 1.2, 0, -6.2, 0, () => F.rug(b, { w: 3.4, d: 3.4, accent: C.clay }));
    b.at(s * 1.4, 0, -7.4, 0, () => F.armchair(b, { color: C.clay }));
    b.at(s * 1.4, 0, -4.9, PI, () => F.armchair(b, { color: C.sun }));
    b.at(s * 1.4, 0, -6.15, 0, () => F.coffeeTable(b, { r: 0.5 }));
    b.at(-s * 3.2, 0, -5.2, s * PI / 2, F.guitar);
    b.at(-s * 2.6, 0, -8, 0, () => F.pottedPlant(b, { s: 1.2 }));
    b.at(-s * 1.6, 0, -8.3, 0, F.floorLamp);
  } },
  sunset: { name: 'Sunset Suite', color: C.coral, wallColor: '#f6e3cd', furnish(b, s) {
    b.at(s * 3.5, 0, -6, -s * PI / 2, () => F.tv(b, { w: 2.4, color: '#e0704a' }));
    b.at(0, 0, -6, 0, () => F.rug(b, { w: 3.6, d: 3.6, accent: C.sun }));
    b.at(-s * 1.8, 0, -6, s * PI / 2, () => F.sofa(b, { w: 2.7, color: C.coral, accent: C.plum }));
    b.at(s * 0.6, 0, -7.7, 0.4 * s, () => F.beanbag(b, { color: C.sun }));
    b.at(s * 0.6, 0, -4.4, PI - 0.4 * s, () => F.beanbag(b, { color: C.plum }));
    b.at(-s * 2.9, 0, -8.7, 0, () => F.pottedPlant(b, { kind: 'palm', s: 1 }));
  } },
  gamer: { name: 'Neon Gamer Den', color: C.plum, wallColor: '#4a4560', bedOpts: { frame: C.black }, furnish(b, s) {
    b.at(s * 3.3, 0, -7.6, -s * PI / 2, () => F.desk(b, { w: 2, gamer: true }));
    b.at(s * 3.3, 0, -5, -s * PI / 2, () => F.desk(b, { w: 2, gamer: true }));
    b.at(-s * 3.3, 0, -8.2, s * PI / 2, () => F.arcade(b, { id: 'maze-den', game: 'maze', color: C.neonGreen }));
    b.at(-s * 3.3, 0, -7.2, s * PI / 2, () => F.arcade(b, { id: 'brawl-den', game: 'brawl' }));
    b.at(-s * 1.4, 0, -5, s * 1.2, () => F.beanbag(b, { color: C.neonPink }));
    b.at(-s * 0.7, 0, -6.6, s * 2, () => F.beanbag(b, { color: C.teal }));
    for (const [y, c] of [[3.45, C.neonPink], [0.1, C.neonBlue]]) b.box(s * 3.6, y, -4.6, 0.03, 0.04, 9.6, c, { mat: 'glow' });
    b.torus(-s * 3.58, 2.4, -5, 0.5, 0.03, C.neonPink, { mat: 'glow', rx: 0, ry: PI / 2, seg: 18 });
    b.light(0, 2.6, -6.5, '#c864ff', 1.1, 8);
  } },
  surf: { name: 'Surf Shack Suite', color: C.sky, wallColor: '#dcebea', bedOpts: { frame: C.pale }, furnish(b, s) {
    [C.coral, C.sun, C.teal, C.white].forEach((color, i) => b.at(s * 3.45, 0, -8 + i * 0.75, -s * PI / 2, () => F.surfboard(b, { color, h: 2 + (i % 2) * 0.35 })));
    b.at(-s * 1.1, 0, -7.4, 0, () => F.hammock(b, { color: C.sky }));
    b.at(s * 1, 0, -4.4, -s * PI / 2, () => F.armchair(b, { color: C.sky }));
    b.at(-s * 0.6, 0, -4.6, 0, () => F.coffeeTable(b, { wood: C.pale, r: 0.5 }));
    b.at(-s * 2.2, 0, -4.4, s * PI / 2, () => F.beanbag(b, { color: C.sun }));
    b.at(s * 3.4, 0, -3, 0, () => F.pottedPlant(b, { kind: 'snake' }));
  } },
  zen: { name: 'Zen Garden Suite', color: C.sage, wallColor: '#e8e2d0', bedOpts: { frame: C.pale, head: 0.7 }, furnish(b, s) {
    b.box(s * 2.6, 0.01, -6.5, 2, 0.05, 5, '#e6dcc3');
    for (let i = 0; i < 8; i++) b.box(s * (1.75 + i * 0.24), 0.06, -6.5, 0.03, 0.02, 4.8, '#cfc3a5');
    for (const [z, r] of [[-7.8, 0.45], [-7.2, 0.25], [-5.2, 0.35]]) b.ball(s * 2.6, r * 0.5, z, r, C.slate, { sy: 0.7 }).collide(s * 2.6 - r * 0.8, 0, z - r * 0.8, s * 2.6 + r * 0.8, r, z + r * 0.8);
    for (let i = 0; i < 9; i++) { const z = -8.7 + i * 0.5, x = s * (3.35 + b.rand() * 0.15); b.cyl(x, 0, z, 0.045, 0.04, 3.2, C.leaf2, { seg: 6 }); for (let k = 0; k < 4; k++) F.leaf(b, x, 1.6 + k * 0.45, z, b.rand() * 6.3, 0.4, 0.1, -0.4, C.leaf); }
    b.at(-s * 1.4, 0, -6.4, 0, () => { F.rug(b, { w: 2.6, round: true, accent: C.sage }); F.coffeeTable(b, { r: 0.55, wood: C.pale }); });
    for (const [x, z, r] of [[0, -1.1, 0], [0, 1.1, PI], [-1.1, 0, PI / 2], [1.1, 0, -PI / 2]]) b.at(-s * 1.4 + x, 0, -6.4 + z, r, () => { b.cyl(0, 0.03, 0, 0.32, 0.3, 0.12, C.clay, { seg: 9 }); b.seat(0, 0.15, 0, 0, { pose: 'cross', label: 'Sit on the cushion' }); });
    b.at(-s * 3, 0, -8.8, s * 0.8, F.statue);
  } },
  bunk: { name: 'The Bunkhouse', color: C.teal, wallColor: '#e6ead9', noBed: true, furnish(b, s) {
    b.at(-s * 2.95, 0, -0.45, PI, () => F.bunk(b, { color: C.coral }));
    b.at(-s * 0.6, 0, -0.45, PI, () => F.bunk(b, { color: C.teal }));
    b.at(-s * 2.5, 0, -8.2, s * PI / 2, () => F.bunk(b, { color: C.sun }));
    b.at(s * 3.5, 0, -6, -s * PI / 2, () => F.tv(b, { w: 2.4 }));
    b.at(0, 0, -5.4, 0, () => F.rug(b, { w: 3.6, d: 3.4, accent: C.teal }));
    b.at(-s * 0.6, 0, -4.6, s * PI / 2, () => F.beanbag(b, { color: C.coral }));
    b.at(-s * 0.6, 0, -6, s * PI / 2, () => F.beanbag(b, { color: C.sun }));
    b.at(s * 0.9, 0, -8.6, 0, () => F.pottedPlant(b, {}));
  } },
};
export const BEDROOMS = Object.values(SUITES).map((s) => s.name);

// ---------- the build ----------
export function buildHouse(b) {
  b.zones = [];
  structure(b);
  lowerLevel(b);
  mainLevel(b);
  upperLevel(b);
  terraces(b);
  dock(b);
  yard(b);
  return b;
}

function structure(b) {
  // floors, leaving the stairwells (|x| 2..7.6, z 8..10) open
  const strips = [[-24, -7.6], [-2, 2], [7.6, 24]];
  slab(b, -24, 24, -13.5, 10, -4, 'pale', 0.4);
  slab(b, -24, -9, -10, 8, 0, 'teak');
  slab(b, -9, 9, -10, 8, 0, 'marble');
  slab(b, 9, 24, -10, 8, 0, 'dark');
  for (const [a, e] of strips) slab(b, a, e, 8, 10, 0, Math.abs(a + e) < 1 ? 'marble' : 'teak');
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -24 : 9, x1 = s < 0 ? -9 : 24;
    slab(b, x0, x1, -13, 8, 4, 'pale');
    slab(b, x0, x1, 8, 10, 4, 'pale');
    slab(b, Math.min(s * 7.6, s * 9), Math.max(s * 7.6, s * 9), 8, 10, 4, 'pale');
    // ceiling over the upper suites and their balconies
    b.box((x0 + x1) / 2, 7.7, -1.6, 15, 0.2, 23.4, '#e9d9bf', { solid: true, cam: true });
    slab(b, s < 0 ? -24 : 13, s < 0 ? -13 : 24, -14, -10, 0, 'deck');
  }
  slab(b, -9, 9, 5, 8, 4, 'pale');
  slab(b, -2, 2, 8, 10, 4, 'pale');
  slab(b, -13, 13, -14, -10, 0, 'deck');
  slab(b, -13, 13, -18, -14, 0, 'deck');
  slab(b, -13, -9, -25, -18, 0, 'deck');
  slab(b, 9, 13, -25, -18, 0, 'deck');

  // outer walls
  for (const [y, name] of [[-4, 'lower'], [0, 'main'], [4, 'upper']]) {
    const lower = name === 'lower';
    const side = lower ? [{ a: -8, b: -4, y0: 0.9, y1: 2.9, glass: true }] : [{ a: -8.5, b: -2.5, y0: 0.5, y1: 3, glass: true }, { a: 5.8, b: 9.2, y0: 0.9, y1: 2.8, glass: true }];
    for (const x of [-24, 24]) wall(b, 'z', x, -10, 10, y, y + 3.7, C.plaster, side);
    const back = name === 'upper' ? [[-22, -18], [-15, -11], [-1.6, 1.6], [11, 15], [18, 22]].map(([a, e]) => ({ a, b: e, y0: 0.7, y1: 3, glass: true })) : name === 'main' ? [{ a: -1.4, b: 1.4, y1: 3 }] : [];
    wall(b, 'x', 10, -24, 24, y, y + 3.7, lower ? '#cbbfa9' : C.plaster, back);
    // between bedrooms and the middle of the house
    if (name !== 'main') for (const x of [-9, 9]) wall(b, 'z', x, -10, 10, y, y + 3.7, C.plaster, [{ a: 5.2, b: 7.9, y1: 2.9 }]);
    if (name !== 'main') for (const x of [-16.5, 16.5]) wall(b, 'z', x, -10, 5, y, y + 3.7, C.plaster);
  }
  for (const x of [-9, 9]) wall(b, 'z', x, -10, 10, 0, 3.7, C.plaster, [{ a: -8.6, b: -1.2, y1: 3.1 }, { a: 5.2, b: 7.9, y1: 3.1 }]);
  // upper part of the double-height hall
  for (const x of [-9, 9]) { run(b, 'z', x, -10, 10, 7.7, 8.9, TH, C.plaster, { solid: true, cam: true }); run(b, 'z', x, -10, 10, 3.7, 4, TH, C.plaster); }
  run(b, 'x', 10, -9, 9, 7.7, 8.9, TH, C.plaster, { solid: true, cam: true });
  run(b, 'x', 10, -24, 24, 3.7, 4, TH, C.plaster);
  run(b, 'x', 10, -24, 24, -0.3, 0, TH, C.plaster);
  for (const x of [-24, 24]) for (const y of [-0.3, 3.7]) run(b, 'z', x, -10, 10, y, y + 0.3, TH, C.plaster);

  // ocean glazing
  glazing(b, 'x', -10, -9, 9, 0, 8.9, [[-6.6, -3.2], [-1.9, 1.9], [3.2, 5.2]], 3);
  for (const s of [-1, 1]) {
    const span = (a, e) => (s > 0 ? [a, e] : [-e, -a]);
    glazing(b, 'x', -10, ...span(9, 24), 0, 3.7, s > 0 ? [[11, 13.4], [18, 20.4]] : [[-20.4, -18], [-13.4, -11]]);
    for (const y of [-4, 4]) for (const xc of [12.75, 20.25]) {
      const [a, e] = span(xc - 3.75, xc + 3.75), m = (a + e) / 2;
      glazing(b, 'x', -10, a, e, y, y + 3.7, [[m - 1.1, m + 1.1]]);
    }
  }
  wall(b, 'x', -10, -9, 0, -4, -0.3, '#33303c');
  glazing(b, 'x', -10, 0, 9, -4, -0.3, [[2.8, 5.2]]);

  // stairs: one pair up, one pair down, stacked
  for (const d of [-1, 1]) {
    flight(b, d * 2, d, 0);
    flight(b, d * 2, d, -4, { fill: true });
    const [a, e] = d < 0 ? [-7.6, -2] : [2, 7.6];
    railing(b, 'x', 8, a, e, 0);
    railing(b, 'x', 8, a, e, 4);
    railing(b, 'z', d * 2, 8, 10, 4);
  }
  railing(b, 'x', 5, -8.88, 8.88, 4);

  // roofs
  thatchRoof(b, -10.5, 10.5, -11.7, 11.7, 8.1, 6.2);
  thatchRoof(b, -25.6, -9.15, -13.6, 11.6, 7.75, 4.4);
  thatchRoof(b, 9.15, 25.6, -13.6, 11.6, 7.75, 4.4);
  for (const x of [-23.8, -16.5, -9.2, 9.2, 16.5, 23.8]) {
    for (const [y, h, z] of [[-4, 3.7, -13.2], [0, 3.7, -12.75], [4, 3.7, -12.75]]) b.box(x, y, z, 0.22, h, 0.22, C.dark, { solid: true });
  }

  // hanging it off the cliff
  for (const x of [-22, -15.5, -9, -3, 3, 9, 15.5, 22]) {
    b.beam([x, -4.4, -13], [x, -15, -5], 0.2, C.dark).beam([x, -4.4, -8.5], [x, -11, -4.6], 0.16, C.dark);
    b.box(x, -4.75, -8.5, 0.3, 0.35, 10, C.dark);
  }
  for (const x of [-12.2, 12.2]) b.beam([x, -0.4, -23.5], [x, -17, -6], 0.26, C.dark).beam([x, -0.4, -17], [x, -9, -15.2], 0.16, C.dark);
  for (const x of [-7, 0, 7]) b.beam([x, -1.9, -22.5], [x, -19, -6.5], 0.24, C.dark);
  for (const x of [-12.8, -4, 4, 12.8]) b.box(x, -0.55, -17.5, 0.25, 0.25, 15, C.dark);
}

function terraces(b) {
  const P = POOL;
  zone(b, 'Infinity Pool', -13, 13, -25, -17.5, 0);
  zone(b, 'Ocean Terrace', -24, 24, -17.5, -10, 0);
  zone(b, 'Lower Balcony', -24, 24, -13.5, -10, -4);
  zone(b, 'Upper Balcony', -24, 24, -13, -10, 4);
  // pool shell
  const tile = '#3fa7b5', o = { solid: true, vary: 0.05 };
  b.box(0, P.floor - 0.3, (P.z0 + P.z1) / 2, 18.4, 0.3, 7, tile, o);
  for (let x = -8.5; x < 9; x += 1) for (let z = P.z0 + 0.45; z < P.z1; z += 1) b.quad([x - 0.5, P.floor + 0.01, z + 0.5], [x + 0.5, P.floor + 0.01, z + 0.5], [x + 0.5, P.floor + 0.01, z - 0.5], [x - 0.5, P.floor + 0.01, z - 0.5], tile, 'solid', 0.13);
  for (const s of [-1, 1]) b.box(s * 9.1, P.floor, (P.z0 + P.z1) / 2, 0.2, 1.47, 7, tile, o);
  b.box(0, P.floor, P.z1 + 0.1, 18.2, 1.47, 0.2, tile, o);
  b.box(0, P.floor - 0.3, P.z0 - 0.12, 18.4, 1.7, 0.24, '#2f8c9b', o);
  for (let i = 0; i < 3; i++) b.box(-8.8 + i * 0.4, P.floor, -19.2, 0.42, 1.12 - i * 0.38, 2.3, '#64bcc6', o);
  for (let x = -7; x <= 7; x += 3.5) b.box(x, -0.8, P.z1 - 0.02, 0.4, 0.16, 0.04, '#bff6ff', { mat: 'glow' });
  b.light(-4.5, -0.7, -21.3, '#58d9ee', 1.1, 9).light(4.5, -0.7, -21.3, '#58d9ee', 1.1, 9);
  // floating lounger and donut
  b.torus(5.5, -0.06, -21, 0.42, 0.17, C.pink, { seg: 14 }).torus(-3.5, -0.06, -22.6, 0.42, 0.17, C.sun, { seg: 14 });

  for (const s of [-1, 1]) {
    const f = (a, e) => (s > 0 ? [a, e] : [-e, -a]);
    railing(b, 'x', -13.95, ...f(13, 24), 0);
    railing(b, 'z', s * 12.95, -25, -13.95, 0);
    railing(b, 'x', -24.95, ...f(9.1, 13), 0);
    railing(b, 'x', -12.95, ...f(9, 24), 4);
    railing(b, 'z', s * 9.05, -13, -10.1, 4);
    for (const [y, z] of [[-4, -13.5], [0, -14], [4, -13]]) wall(b, 'z', s * 23.95, z, -10, y, y + (y ? 1.4 : 2.2), C.plaster, [], 0.16);
    vines(b, ...f(9.2, 24), 3.95, -13.02, 1.1);
    vines(b, ...f(13.2, 24), -0.05, -14.02, 1.7);
    vines(b, ...f(9.2, 13), -0.05, -25.02, 2.2);
    b.at(s * 12, 0, -14.8, 0, () => { b.cyl(0, 0, 0, 0.5, 0.65, 0.7, C.stone, { seg: 9, solid: true }); F.palmFronds(b, 0, 0.6, 0, { h: 3.4, len: 1.9, trunk: 0.13, lean: s * 0.4 }); });
    for (const x of [4.4, 6.3]) b.at(s * x, 0, -16.4, PI, F.lounger);
    b.at(s * 5.35, 0, -15.4, 0, () => F.umbrella(b, { color: s > 0 ? C.coral : C.sun }));
    b.at(s * 9.6, 0, -18.4, 0, () => F.lantern(b, { h: 0.7, lit: true }));
    b.at(s * 12.4, 0, -24.4, 0, () => F.lantern(b, { h: 0.7, lit: true }));
    // upper balconies
    for (const x of [12.75, 20.25]) {
      b.at(s * (x + 1.9), 4, -11.6, PI, () => F.armchair(b, { color: C.linen }));
      b.at(s * (x + 3), 4, -11.5, 0, () => F.pottedPlant(b, { kind: 'snake', s: 0.8 }));
      b.at(s * (x + 2.6), -4, -11.9, PI, F.lounger);
      b.light(s * x, 6.8, -11.6, '#ffc489', 0.6, 7).light(s * x, -1.2, -11.8, '#ffc489', 0.6, 7);
    }
    b.at(s * 11.3, 4, -11.6, PI, () => F.eggChair(b));
  }
  railing(b, 'x', -13.45, -24, 24, -4);
  b.at(-11, 0, -21.6, PI, F.daybed);
  b.at(11.05, 0, -21.9, 0, () => F.hotTub(b, { r: 1.35 }));
  // west terrace: games and breakfast
  b.at(-16, 0, -12.1, 0, () => F.gameTable(b, { id: 'ttt-terrace', game: 'ttt' }));
  b.at(-21.6, 0, -12, PI, () => F.daybed(b, { drape: C.linen }));
  // east terrace: fire pit
  b.at(17, 0, -12, 0, F.firepit);
  b.at(15.1, 0, -12, PI / 2, () => F.armchair(b, { color: C.clay }));
  b.at(18.9, 0, -12, -PI / 2, () => F.armchair(b, { color: C.clay }));
  b.at(22.2, 0, -12, -PI / 2, () => F.hammock(b, { w: 2.8 }));
  b.at(-2, -4, -11.8, PI, () => F.sofa(b, { w: 2.6 }));
  b.at(-7, 0, -11, 0, () => F.pottedPlant(b, { kind: 'palm', s: 1.3, pot: C.stone })).at(7.4, 0, -11, 0, () => F.pottedPlant(b, { kind: 'palm', s: 1.3, pot: C.stone }));
}

// Floating dock at the foot of the cliff, and the lift down to it.
function dock(b) {
  const D = DOCK, xm = (D.x0 + D.x1) / 2, zm = (D.z0 + D.z1) / 2, lx = 14.4, lz = -19.2, col = C.dark;
  b.zones.push({ name: 'Jet Ski Dock', x0: D.x0, x1: D.x1, z0: D.z0, z1: D.z1, y: D.y, lift: true });
  slab(b, D.x0, D.x1, D.z0, D.z1, D.y, 'deck', 0.35);
  for (let x = D.x0 + 1; x < D.x1; x += 3.4) for (const z of [D.z0 + 0.5, D.z1 - 0.6]) b.cyl(x, D.y - 3.6, z, 0.28, 0.28, 3.3, '#6b5a48', { seg: 7 });
  for (let i = 0; i < 6; i++) { b.box(6 + i * 3, D.y, D.z0 + 0.25, 0.16, 0.5, 0.16, C.slate); b.beam([6 + i * 3, D.y + 0.35, D.z0 + 0.2], [6 + i * 3, D.y - 1, D.z0 - 1.1], 0.02, C.cream); }
  for (let i = 0; i < 4; i++) b.torus(D.x0 - 0.05, D.y - 0.35 - i * 0.5, -24, 0.3, 0.03, C.steel, { rx: 0, ry: PI / 2, arc: PI, rz: PI / 2 });
  for (const z of [-24.35, -23.65]) b.beam([D.x0 - 0.1, D.y - 2.4, z], [D.x0 - 0.1, D.y + 0.9, z], 0.04, C.steel, { seg: 6 });
  b.at(D.x1 - 2.4, D.y, -22, -PI / 2, () => F.daybed(b, { color: C.cream }));
  b.at(8, D.y, -21.4, PI, () => F.surfboard(b, { color: C.sun, h: 2.2 })).at(9, D.y, -21.4, PI, () => F.surfboard(b, { color: C.coral, h: 2 }));
  b.at(D.x0 + 1, D.y, D.z0 + 1.4, 0, () => F.lantern(b, { h: 0.8 })).at(D.x1 - 0.8, D.y, D.z0 + 1, 0, () => F.lantern(b, { h: 0.8 }));
  for (const [x, c] of [[10.4, C.coral], [11, C.sun], [11.6, C.teal]]) b.box(x, D.y + 0.75, -21, 0.42, 0.6, 0.14, c); // life vests
  b.box(11, D.y + 1.4, -21, 1.9, 0.05, 0.05, C.teak); for (const x of [10.1, 11.9]) b.box(x, D.y, -21, 0.07, 1.45, 0.07, C.teak);
  // lift tower
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(lx + sx, D.y, lz + sz, 0.16, -D.y + 3, 0.16, col);
  for (let y = D.y + 3; y < 2.5; y += 3.2) for (const s of [-1, 1]) { b.box(lx, y, lz + s, 2, 0.1, 0.1, col).box(lx + s, y, lz, 0.1, 0.1, 2, col); b.beam([lx - 1, y, lz + s], [lx + 1, Math.min(y + 3.2, 2.9), lz + s], 0.05, col); }
  b.box(lx, 3, lz, 2.5, 0.16, 2.5, C.teak);
  for (const y of [D.y, 0]) { b.box(lx, y, lz, 1.7, 0.1, 1.7, C.teak).box(lx, y + 2.4, lz, 1.7, 0.1, 1.7, C.teak).box(lx, y + 2.34, lz, 0.9, 0.05, 0.9, C.warm, { mat: 'glow' }); for (const s of [-1, 1]) b.box(lx, y + 0.1, lz + s * 0.83, 1.7, 2.3, 0.04, '#cfe9ee', { mat: 'glass' }); }
  b.collide(lx - 1.1, D.y, lz - 1.1, lx + 1.1, D.y + 3, lz + 1.1);
  b.box(12.95, 1.05, lz, 0.14, 0.1, 1.9, C.sun, { mat: 'glow' });
  b.interact(12.7, 0.9, lz, 2.2, 'Take the lift down to the jet skis', 'lift-down');
  b.interact(lx, D.y + 0.9, lz - 1.1, 2.6, 'Take the lift up to the villa', 'lift-up');
}

function mainLevel(b) {
  zone(b, 'Great Room', -9, 9, -10, 5, 0);
  zone(b, 'Entrance Hall', -9, 9, 5, 10, 0);
  zone(b, 'Kitchen', -24, -9, 1, 10, 0);
  zone(b, 'Dining Room', -24, -9, -10, 1, 0);
  zone(b, 'Game Room', 9, 24, -10, 1, 0);
  zone(b, 'Music Lounge', 9, 24, 1, 10, 0);

  // entrance: carved doors, stone wall, guardians
  cladding(b, -8.9, -2.1, 0, 3.9, 9.86, -1);
  cladding(b, 2.1, 8.9, 0, 3.9, 9.86, -1);
  for (const s of [-1, 1]) {
    b.at(s * 1.46, 0, 10.2, -s * PI / 2 + s * 0.15, () => {
      b.at(s * 0.66, 0, 0, 0, () => { b.box(0, 0.05, 0, 1.32, 2.9, 0.08, C.teak); for (const f of [-1, 1]) for (let i = 0; i < 4; i++) b.box(0, 0.25 + i * 0.68, f * 0.05, 0.95, 0.5, 0.04, C.pale).box(0, 0.35 + i * 0.68, f * 0.07, 0.3, 0.3, 0.04, C.teak, { rz: PI / 4 }); });
    });
    b.at(s * 8.3, 0, 4.3, -s * PI / 2, F.statue);
    b.at(s * 1.72, 0, 8.4, 0, () => F.lantern(b, { h: 0.8 }));
  }
  b.at(0, 0, 6.7, 0, () => F.rug(b, { w: 4, round: true, accent: C.teal }));
  b.light(0, 3.2, 7.5, '#ffc890', 1, 10);

  // great room
  b.at(0, 0, -2.9, 0, () => F.rug(b, { w: 9.6, d: 7.2, accent: C.clay }));
  b.at(0, 0, 0.1, PI, () => F.sofa(b, { w: 5.4 }));
  b.at(-3.9, 0, -3.1, PI / 2, () => F.sofa(b, { w: 3.6, accent: C.coral }));
  b.at(3.9, 0, -3.1, -PI / 2, () => F.sofa(b, { w: 3.6, accent: C.coral }));
  b.at(0, 0, -3, 0, () => F.coffeeTable(b, { r: 1.15 }));
  b.at(0, 0, 1.15, 0, () => { b.box(0, 0, 0, 5, 0.8, 0.4, C.teak, { solid: true }); for (const x of [-2, 0.4, 2]) b.cyl(x, 0.8, 0, 0.12, 0.08, 0.35, C.clay, { seg: 7 }); b.ball(0.4, 1.35, 0, 0.28, C.leaf2, { mat: 'leaf' }); });
  b.at(6.3, 0, -7.2, 0, F.piano);
  b.at(-6.4, 0, -7.4, 0, () => { b.cyl(0, 0, 0, 1.2, 1.3, 0.45, C.stone, { seg: 11, solid: true }).cyl(0, 0.44, 0, 1.18, 1.18, 0.03, '#4a3626', { seg: 11 }); b.at(0, 0.4, 0, 0, () => F.frangipani(b, { s: 1.75 })); });
  b.at(-7.9, 0, 0.2, PI / 2, () => F.eggChair(b));
  b.at(7.9, 0, 0.2, -PI / 2, () => F.eggChair(b, { color: C.coral }));
  b.at(-8, 0, 2.4, 0, () => F.pottedPlant(b, { s: 1.4, pot: C.stone })).at(8, 0, 2.4, 0, () => F.pottedPlant(b, { s: 1.4, pot: C.stone }));
  for (const [x, z, d, r] of [[0, -2.8, 6, 0.8], [-1.5, -1.9, 7, 0.5], [1.4, -1.7, 7.6, 0.45], [-1.2, -4, 7.8, 0.45], [1.6, -3.9, 6.8, 0.55]]) b.at(x, 13.6, z, 0, () => F.pendant(b, { drop: d, r, lit: false }));
  b.light(0, 5.8, -2.8, '#ffc182', 2, 17).light(-6, 2.6, -5, '#ffc182', 0.8, 9).light(6, 2.6, -5, '#ffc182', 0.8, 9);
  for (const s of [-1, 1]) for (const y of [2.5, 5.6]) for (const z of [-0.2, 4.2]) b.box(s * 8.84, y, z, 0.06, 0.5, 0.2, C.warm, { mat: 'glow' });
  b.at(-8.86, 4.6, -5, PI / 2, () => F.art(b, { w: 4, h: 2, y: 0.2, kind: 0 })).at(8.86, 4.6, -5, -PI / 2, () => F.art(b, { w: 4, h: 2, y: 0.2, kind: 2 }));

  // kitchen and dining
  b.at(-17, 0, 9.5, PI, () => F.kitchenRun(b, { w: 13.4 }));
  b.at(-17, 0, 6.4, PI, () => F.island(b, { w: 5 }));
  b.at(-16.5, 0, -4.8, 0, () => { F.rug(b, { w: 8, d: 4.4, accent: C.teal }); F.diningTable(b, { w: 6.6, seats: 6 }); });
  for (const x of [-19, -17, -15]) b.at(x, 3.7, 6.4, 0, () => F.pendant(b, { drop: 0.7, r: 0.3, lit: x === -17 }));
  for (const x of [-18.6, -16.5, -14.4]) b.at(x, 3.7, -4.8, 0, () => F.pendant(b, { drop: 0.9, r: 0.42, lit: x !== -16.5 }));
  b.at(-20.6, 0, 1.2, 0, () => { F.rug(b, { w: 3.6, round: true, accent: C.sun }); F.roundTable(b, { r: 0.8 }); });
  b.at(-13, 0, 1.5, 0, () => F.rug(b, { w: 4, d: 3, accent: C.clay }));
  b.at(-13.4, 0, 0.5, 0, () => F.sofa(b, { w: 2.6, color: C.sage, accent: C.coral }));
  b.at(-13.4, 0, 2, 0, () => F.coffeeTable(b, { r: 0.55 }));
  b.at(-15.6, 0, 1.9, PI / 2, () => F.armchair(b, { color: C.clay }));
  b.at(-9.4, 0, 2, -PI / 2, () => F.bookshelf(b, { w: 3 }));
  b.at(-23.3, 0, 1.6, 0, () => F.pottedPlant(b, { kind: 'palm', s: 1.4 })).at(-10, 0, -9.2, 0, () => F.pottedPlant(b, { s: 1.2 })).at(-23.2, 0, -9.2, 0, () => F.pottedPlant(b, { s: 1.2 }));
  for (let x = -23; x < -9.5; x += 2.6) b.box(x, 3.52, 0, 0.2, 0.2, 19.8, C.teak);

  // game room
  wall(b, 'x', 1, 9, 24, 0, 3.7, '#2f5a5c', [{ a: 11.5, b: 15.5, y1: 3 }]);
  b.at(12, 0, -6.9, 0, () => { F.rug(b, { w: 3, d: 3.4, accent: C.navy }); F.gameTable(b, { id: 'chess-1', game: 'chess' }); });
  b.at(12, 0, -2.9, 0, () => { F.rug(b, { w: 3, d: 3.4, accent: C.clay }); F.gameTable(b, { id: 'chess-2', game: 'chess' }); });
  b.at(15.9, 0, -6.9, 0, () => { F.rug(b, { w: 3, d: 3.4, accent: C.teal }); F.gameTable(b, { id: 'connect4-1', game: 'connect4' }); });
  b.at(15.9, 0, -2.9, 0, () => { F.rug(b, { w: 3, d: 3.4, accent: C.sun }); F.gameTable(b, { id: 'ttt-1', game: 'ttt' }); });
  b.at(20.8, 0, -6.4, 0, F.poolTable);
  for (const x of [19.9, 21.7]) b.at(x, 3.7, -6.4, 0, () => { b.beam([0, 0, 0], [0, -1.2, 0], 0.012, C.black); b.cyl(0, -1.5, 0, 0.4, 0.1, 0.32, C.leafDark, { seg: 10 }).cyl(0, -1.52, 0, 0.3, 0.3, 0.02, C.warm, { mat: 'glow', seg: 10 }); });
  [[19.25, 'maze-1', 'maze', 2.1, C.sun], [21.25, 'brawl-1', 'brawl', 1.35, C.neonPink], [22.85, 'brawl-2', 'brawl', 1.35, C.neonBlue]].forEach(([x, id, game, w, color]) => b.at(x, 0, 0.45, PI, () => F.arcade(b, { id, game, w, color })));
  b.at(19.2, 0, -2.6, 2.6, () => F.beanbag(b, { color: C.sun })).at(22.6, 0, -2.6, -2.6, () => F.beanbag(b, { color: C.coral })).at(20.9, 0, -3, PI, () => F.beanbag(b, { color: C.teal }));
  for (const [x, z] of [[12, -5], [15.9, -5]]) b.at(x, 3.7, z, 0, () => F.pendant(b, { drop: 0.4, r: 0.5 }));
  b.light(20.8, 2.3, -5.5, '#ffd9a0', 1, 9).light(20.5, 2, -1, '#d57bff', 0.8, 6);
  b.at(16.9, 0, 0.86, PI, () => F.art(b, { w: 1.4, h: 1, y: 1.5, kind: 3 })).at(10.2, 0, 0.86, PI, () => F.art(b, { w: 1.2, h: 1, y: 1.5, kind: 1 }));

  // music lounge
  b.anchors.dance = { x: 13.6, z: 5.3, y: 0.03, n: 6, m: 5, s: 0.85 };
  b.at(13.6, 0, 9.35, PI, F.djBooth);
  b.torus(13.6, 2.75, 9.8, 0.72, 0.04, C.neonPink, { mat: 'glow', rx: 0, seg: 24 });
  for (let i = 0; i < 3; i++) b.box(13.6, 2.3 + i * 0.16, 9.78, 1.9 - i * 0.35, 0.04, 0.04, C.neonBlue, { mat: 'glow' });
  b.at(23.65, 0, 5.4, -PI / 2, () => F.bottleShelf(b, { w: 4.6 }));
  b.at(21.8, 0, 5.4, -PI / 2, () => F.barCounter(b, { w: 5 }));
  b.at(19.6, 0, 1.4, 0, () => F.bookshelf(b, { w: 3.4 }));
  b.at(18.6, 0, 9.2, PI, () => F.sofa(b, { w: 2.8, color: C.plum, accent: C.sun }));
  b.at(9.9, 0, 2, 0, () => F.pottedPlant(b, { kind: 'palm', s: 1.3 }));
  b.at(17.1, 0, 2, 0.5, F.guitar);
  b.at(13.6, 3.6, 5.3, 0, () => { b.beam([0, 0, 0], [0, -0.4, 0], 0.015, C.black); b.ball(0, -0.72, 0, 0.34, '#dfe9f2', { detail: 2, vary: 0.4 }); });
  b.light(13.6, 2.6, 5.3, '#ff7ad0', 1.1, 9).light(21, 2.8, 5.4, '#ffbe72', 1, 8);
}

function corridors(b, y, list, accents) {
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -24 : 9;
    zone(b, y > 0 ? 'Upper Gallery' : 'Lower Hall', x0, x0 + 15, 5, 10, y);
    const doors = [12.75, 20.25].map((x, i) => { const k = i ? -1 : 1, c = s * (x + k * 2.25); return { a: c - 0.7, b: c + 0.7, y1: 2.5 }; });
    wall(b, 'x', 5, x0, x0 + 15, y, y + 3.7, C.plaster, doors);
    b.at(s * 16.5, y, 7.5, 0, () => F.rug(b, { w: 13, d: 2, accent: accents[0] }));
    b.at(s * 12.8, y, 9.3, PI, () => F.sofa(b, { w: 2.4, color: accents[1] }));
    b.at(s * 16.5, y, 9.6, PI, () => F.bookshelf(b, { w: 2.2, h: 2.2 }));
    b.at(s * 20.4, y, 9.3, PI, () => F.armchair(b, { color: accents[0] }));
    b.at(s * 22.9, y, 9.1, 0, () => F.pottedPlant(b, { s: 1.2, kind: s > 0 ? 'palm' : 'monstera' }));
    b.at(s * 11, y, 5.14, 0, () => F.art(b, { kind: 3 })).at(s * 21.9, y, 5.14, 0, () => F.art(b, { kind: 1 }));
    b.at(s * 12.8, y + 3.7, 7.5, 0, () => F.pendant(b, { drop: 0.35, r: 0.36 })).at(s * 20.2, y + 3.7, 7.5, 0, () => F.pendant(b, { drop: 0.35, r: 0.36 }));
  }
  // outer rooms put the passage toward the middle of the wing so bathrooms sit against outside walls
  suite(b, -20.25, y, 1, SUITES[list[0]]);
  suite(b, -12.75, y, -1, SUITES[list[1]]);
  suite(b, 12.75, y, 1, SUITES[list[2]]);
  suite(b, 20.25, y, -1, SUITES[list[3]]);
}

function upperLevel(b) {
  corridors(b, 4, ['ocean', 'frangipani', 'volcano', 'sunset'], [C.clay, C.linen]);
  zone(b, 'Upper Gallery', -9, 9, 5, 10, 4);
  for (const s of [-1, 1]) b.at(s * 1.05, 4, 9.1, PI - s * 0.3, () => F.armchair(b, { color: s > 0 ? C.sun : C.teal }));
  b.light(0, 7, 7.6, '#ffc890', 0.9, 9);
}

function lowerLevel(b) {
  corridors(b, -4, ['zen', 'surf', 'gamer', 'bunk'], [C.teal, C.sage]);
  zone(b, 'Lower Hall', -9, 9, 5, 10, -4);
  cladding(b, -2, 2, -4, -0.4, 9.86, -1);
  wall(b, 'x', 5, -9, 9, -4, -0.3, C.plaster, [{ a: -5.6, b: -3.6, y1: 2.6 }, { a: 3, b: 5, y1: 2.6 }]);
  wall(b, 'z', 0, -10, 5, -4, -0.3, '#33303c');
  b.at(0, -4, 9.2, PI, F.statue);
  b.at(0, -4, 6.6, 0, () => F.rug(b, { w: 3.4, round: true, accent: C.clay }));
  b.light(0, -1.2, 7.4, '#ffc890', 1, 10);

  // cinema
  zone(b, 'Cinema', -9, 0, -10, 5, -4);
  b.at(0, -4, 0, 0, () => {
    b.box(-4.5, 0.01, -2.5, 8.7, 0.025, 14.7, '#4a2436', { vary: 0 });
    b.anchors.cinema = { x: -4.5, y: -4 + 1.95, z: -9.78, w: 6.6, h: 2.8 };
    b.box(-4.5, 0.45, -9.84, 6.9, 3, 0.08, C.black);
    b.box(-3.8, 0, -0.65, 7.4, 0.35, 3.1, '#5b2c42', { solid: true }).box(-3.8, 0, 2.2, 7.4, 0.7, 2.6, '#5b2c42', { solid: true });
    [[-4.1, 0], [-0.9, 0.35], [1.9, 0.7]].forEach(([z, h]) => b.at(-3.7, h, z, PI, () => F.sofa(b, { w: 6.2, color: '#8c2f3c', accent: C.sun, frame: C.black })));
    b.box(-7.52, 0.3, -0.65, 0.03, 0.04, 3, C.warm, { mat: 'glow' }).box(-7.52, 0.65, 2.2, 0.03, 0.04, 2.5, C.warm, { mat: 'glow' });
    b.at(-1.3, 0, 4.3, PI, F.popcorn);
    for (let i = 0; i < 90; i++) b.box(-8.7 + b.rand() * 8.4, 3.68, -9.6 + b.rand() * 14.2, 0.035, 0.02, 0.035, '#dfe8ff', { mat: 'glow' });
    for (const z of [-6, -1, 3]) { b.box(-8.82, 1.9, z, 0.06, 0.45, 0.16, '#ff9a6a', { mat: 'glow' }); b.box(-0.18, 1.9, z, 0.06, 0.45, 0.16, '#ff9a6a', { mat: 'glow' }); }
    b.interact(-7.6, 1, -8.4, 2.4, 'Change the film', 'film');
    b.box(-8.4, 0, -8.8, 0.5, 0.9, 0.4, C.dark, { solid: true }).box(-8.4, 0.9, -8.8, 0.4, 0.12, 0.3, C.neonBlue, { mat: 'glow' });
    b.light(-4.5, 1.6, -7.5, '#8fb4ff', 0.9, 9).light(-4.5, 2.8, 2.5, '#ff9a6a', 0.5, 7);
  });

  // spa and gym
  zone(b, 'Spa & Gym', 0, 9, -10, 5, -4);
  b.at(0, -4, 0, 0, () => {
    b.box(4.5, 0.01, -2.5, 8.7, 0.025, 14.7, '#b9b3a3', { vary: 0 });
    b.at(6.7, 0, -7, 0, () => F.hotTub(b, { r: 1.7 }));
    b.at(1.4, 0, -8, PI, F.massageTable).at(1.4, 0, -5, PI, F.massageTable);
    b.at(1.25, 0, -1.6, PI, F.treadmill).at(2.45, 0, -1.6, PI, F.treadmill);
    b.at(0.5, 0, 1.4, PI / 2, F.weights);
    for (const [z, c] of [[-3.6, C.coral], [-2.5, C.teal], [-1.4, C.sun]]) b.box(6.4, 0.03, z, 2, 0.02, 0.75, c).seat(6.4, 0.06, z, PI, { pose: 'cross', label: 'Meditate' });
    wall(b, 'x', 0.8, 5.6, 8.9, 0, 3.3, C.pale, [{ a: 6.2, b: 7.2, y1: 2.3 }], 0.14);
    wall(b, 'z', 5.6, 0.8, 5, 0, 3.3, C.pale, [{ a: 1.6, b: 4, y0: 1, y1: 2.3, glass: true }], 0.14);
    b.box(7.25, 3.3, 2.9, 3.4, 0.1, 4.2, C.pale);
    b.box(7.3, 0, 4.3, 3.1, 0.45, 0.8, C.teak, { solid: true });
    for (const x of [6.4, 7.3, 8.2]) b.seat(x, 0.45, 4.25, PI, { label: 'Sit in the sauna' });
    b.box(8.4, 0, 1.4, 0.6, 0.7, 0.6, C.black, { solid: true });
    for (let i = 0; i < 9; i++) b.ball(8.25 + (i % 3) * 0.15, 0.75, 1.25 + ((i / 3) | 0) * 0.15, 0.09, i % 2 ? C.slate : C.coral, { detail: 0, mat: i % 2 ? 'solid' : 'glow' });
    b.light(7.3, 2.6, 2.8, '#ff9a55', 0.8, 5).light(4.5, 2.9, -5, '#ffe2bd', 1, 10).light(3, 2.9, 2, '#ffe2bd', 0.7, 8);
    b.at(3.4, 0, -9.2, 0, () => F.pottedPlant(b, { s: 1.2, pot: C.white })).at(8.3, 0, -0.2, 0, () => F.pottedPlant(b, { kind: 'snake', s: 1, pot: C.white }));
    b.box(0.5, 0, -6.5, 0.45, 0.6, 0.6, C.teak, { solid: true }).at(0.5, 0.6, -6.5, PI / 2, F.towelStack);
  });
}
