// Low poly people: built from a look, posed procedurally.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { C, leaf } from './furniture.js';
import { cleanLook } from './looks.js';
import { BLOWS } from './boxing.js';
const PI = Math.PI, R = 0.19; // head radius

const shade = (hex, k) => { const c = new THREE.Color(hex); c.r *= k; c.g *= k; c.b *= k; return '#' + c.getHexString(); };
const ICO = (() => { const g = new THREE.IcosahedronGeometry(1, 3); return (g.index ? g.toNonIndexed() : g).attributes.position.array; })();

// A shell over part of the skull: keeps the facets whose centre passes `keep`.
function shell(b, scale, color, keep, { y = 0, z = 0, sy = 1.08, vary = 0.08 } = {}) {
  for (let i = 0; i < ICO.length; i += 9) {
    const c = [0, 1, 2].map((k) => (ICO[i + k] + ICO[i + 3 + k] + ICO[i + 6 + k]) / 3);
    if (!keep(...c)) continue;
    const t = [];
    for (let k = 0; k < 9; k += 3) t.push(ICO[i + k] * R * scale * 0.95, ICO[i + k + 1] * R * scale * sy + y, ICO[i + k + 2] * R * scale + z);
    b.emit(t, null, color, 'solid', vary);
  }
}
const scalp = (x, y, z) => (z > 0.1 ? y > 0.42 + z * 0.16 : z > -0.12 ? y > 0.12 : y > -0.42);

// Alternate strands are lifted slightly so dark hair still reads as separate locs.
const lift = (hex, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color('#a87c5c'), k).getHexString();
function strand(b, pts, r0, r1, color, cuff) {
  color = lift(color, [0, 0.07, 0.16][(b.rand() * 3) | 0]);
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) b.beam(pts[i], pts[i + 1], r0 + (r1 - r0) * i / n, color, { r1: r0 + (r1 - r0) * (i + 1) / n, seg: 5, vary: 0.18 });
  if (cuff) { const p = pts[n - 1], q = pts[n]; b.beam([p[0] * 0.5 + q[0] * 0.5, p[1] * 0.5 + q[1] * 0.5, p[2] * 0.5 + q[2] * 0.5], [p[0] * 0.3 + q[0] * 0.7, p[1] * 0.3 + q[1] * 0.7, p[2] * 0.3 + q[2] * 0.7], r0 * 1.25, C.brass, { seg: 6 }); }
}

// Locs that start on the scalp, roll over it and hang.
function hangingLocs(b, color, { count, len, r0, r1, hat, backOnly = false, cuffs = 0.15 }) {
  for (let ring = 0; ring < 3; ring++) {
    const n = Math.round(count * [0.45, 0.33, 0.22][ring]), el = [0.12, 0.42, 0.75][ring];
    if (hat && ring === 2) continue;
    const gap = backOnly ? 1.35 : [0.92, 0.75, 0.5][ring];
    for (let i = 0; i < n; i++) {
      const a = gap + (2 * PI - 2 * gap) * (n > 1 ? i / (n - 1) : 0.5) + (b.rand() - 0.5) * 0.1; // 0 = face
      const sx = Math.sin(a), sz = Math.cos(a), h = Math.cos(el), out = 1.1 + ring * 0.055 + b.rand() * 0.04;
      // the front ones fall to the sides, clear of the eyes
      const px = sz > 0.45 ? Math.sign(sx || 1) * Math.max(Math.abs(sx), 0.8) : sx, pz = sz > 0.45 ? Math.min(sz, 0.5) : sz;
      const l = len * (0.86 + b.rand() * 0.28), j = () => (b.rand() - 0.5) * 0.022;
      strand(b, [
        [sx * h * R * 0.9, Math.sin(el) * R * 1.05 + 0.015, sz * h * R * 0.95],
        [px * R * out, Math.sin(el) * R * 0.72, pz * R * out * 1.02],
        [px * R * (out + 0.06) + j(), -l * 0.45, pz * R * (out + 0.05) + j()],
        [px * R * (out + 0.02) + j(), -l, pz * R * out + j() - 0.01],
      ], r0, r1, color, b.rand() < cuffs);
    }
  }
}

const HAIR = {
  bald() {},
  buzz(b, c) { shell(b, 1.025, c, scalp); },
  short(b, c, hat) {
    shell(b, 1.08, c, scalp);
    if (!hat) for (let i = 0; i < 16; i++) { const a = i * 2.4, q = Math.sqrt(i / 16) * 0.75; b.ball(Math.sin(a) * q * R, R * 1.06 * Math.sqrt(1 - q * q) + 0.012, Math.cos(a) * q * R, 0.055, c, { detail: 0, sy: 0.6, vary: 0.1 }); }
  },
  swept(b, c, hat) {
    shell(b, 1.08, c, scalp);
    if (!hat) for (let i = 0; i < 9; i++) b.ball(-0.1 + i * 0.026, R * (0.98 + 0.12 * Math.sin(i * 0.35)), 0.1 - i * 0.004, 0.07, c, { detail: 0, sx: 1.2, sy: 0.7, rz: -0.35, vary: 0.1 });
  },
  curly(b, c, hat) {
    shell(b, 1.06, c, scalp);
    for (let i = 0; i < 80; i++) {
      const y = 1 - (i + 0.5) / 80 * 1.45, q = Math.sqrt(1 - y * y), a = i * 2.39996, x = Math.sin(a) * q, z = Math.cos(a) * q;
      if (!scalp(x, y - 0.03, z) || (hat && y > 0.35)) continue;
      b.ball(x * R * 1.1, y * R * 1.2, z * R * 1.12, 0.042 + b.rand() * 0.018, c, { detail: 0, ry: a, vary: 0.13 });
    }
  },
  afro(b, c, hat) { shell(b, 1.62, c, (x, y, z) => scalp(x, y + 0.16, z) && !(hat && y > 0.42), { y: 0.045, z: -0.025, vary: 0.16 }); shell(b, 1.1, c, scalp); },
  fade(b, c, hat) {
    shell(b, 1.02, shade(c, 1.5), scalp);
    if (hat) return;
    b.cyl(0, R * 0.62, -0.012, 0.155, 0.172, 0.2, c, { seg: 9, vary: 0.03 });
    for (let i = 0; i < 22; i++) { const a = i * 2.4, q = Math.sqrt(i / 22) * 0.155; b.ball(Math.sin(a) * q, R * 0.62 + 0.2, Math.cos(a) * q - 0.012, 0.03, c, { detail: 0, vary: 0.15 }); }
  },
  mohawk(b, c, hat) {
    shell(b, 1.02, shade(c, 1.4), scalp);
    if (!hat) for (let i = 0; i < 9; i++) { const a = -0.85 + i * 0.3, s = 0.15 - Math.abs(i - 3) * 0.012; b.beam([0, Math.cos(a) * R, -Math.sin(a) * R], [0, Math.cos(a) * (R + s), -Math.sin(a) * (R + s)], 0.04, c, { r1: 0.012, seg: 4 }); }
  },
  dreads(b, c, hat) { shell(b, 1.05, c, scalp); hangingLocs(b, c, { count: 40, len: 0.33, r0: 0.024, r1: 0.016, hat, cuffs: 0.22 }); },
  dreadsShort(b, c, hat) {
    shell(b, 1.05, c, scalp);
    for (let i = 0; i < 74; i++) {
      const y = 1 - (i + 0.5) / 74 * 1.35, q = Math.sqrt(1 - y * y), a = i * 2.39996, x = Math.sin(a) * q, z = Math.cos(a) * q;
      if (!scalp(x, y - 0.02, z) || (hat && y > 0.35)) continue;
      const l = 0.085 + b.rand() * 0.04, k = (R + l) / R;
      strand(b, [[x * R, y * R * 1.06, z * R], [x * R * (1 + (k - 1) * 0.6), y * R * 1.08 + l * 0.5, z * R * (1 + (k - 1) * 0.6)], [x * R * (k + 0.12), y * R * 1.08 + l * 0.32, z * R * (k + 0.12)]], 0.022, 0.015, c, b.rand() < 0.06);
    }
  },
  dreadsBun(b, c, hat) {
    shell(b, 1.03, c, scalp);
    const top = [0, R * 1.12, -0.09];
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * 2 * PI, sx = Math.sin(a), sz = Math.cos(a), y0 = sz > 0.25 ? 0.7 : sz > -0.2 ? 0.34 : -0.3, q = Math.sqrt(1 - y0 * y0);
      const m = 0.72, my = Math.sqrt(1 - (m * 0.75) ** 2);
      strand(b, [[sx * q * R * 0.96, y0 * R * 1.06, sz * q * R * 0.96], [sx * R * m * 0.9, my * R * 1.08, sz * R * m - 0.03], top], 0.019, 0.02, c);
    }
    if (hat) return hangingLocs(b, c, { count: 18, len: 0.2, r0: 0.022, r1: 0.016, hat, backOnly: true });
    for (let i = 0; i < 9; i++) { const a = i * 0.7; b.torus(top[0] + Math.sin(a) * 0.025, top[1] + 0.03 + i * 0.008, top[2] + Math.cos(a) * 0.025, 0.055 - i * 0.002, 0.021, c, { rx: PI / 2 + Math.sin(a) * 0.6, ry: Math.cos(a) * 0.6, seg: 8, vary: 0.18 }); }
    for (let i = 0; i < 5; i++) { const a = i * 1.3; strand(b, [[top[0], top[1] + 0.08, top[2]], [Math.sin(a) * 0.055, top[1] + 0.115, top[2] + Math.cos(a) * 0.055], [Math.sin(a) * 0.085, top[1] + 0.06, top[2] + Math.cos(a) * 0.085]], 0.019, 0.013, c, i === 0); }
  },
  dreadsHalf(b, c, hat) {
    hangingLocs(b, c, { count: 40, len: 0.36, r0: 0.023, r1: 0.016, hat: true });
    HAIR.dreadsBun(b, c, hat);
  },
  braids(b, c, hat) { shell(b, 1.05, c, scalp); hangingLocs(b, c, { count: 66, len: 0.5, r0: 0.016, r1: 0.012, hat, cuffs: 0.3 }); },
  cornrows(b, c) {
    shell(b, 1.012, shade(c, 1.7), scalp);
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.21, q = Math.sqrt(1 - x * x), pts = [];
      for (let k = 0; k <= 8; k++) { const a = -0.98 + k * 0.36; pts.push([x * R * 0.98, Math.cos(a) * q * R * 1.09, -Math.sin(a) * q * R * 1.02]); }
      const e = pts[8]; pts.push([e[0] * 0.8, e[1] - 0.09, e[2] - 0.012]);
      strand(b, pts, 0.017, 0.013, c, i % 2 === 0);
    }
  },
  long(b, c, hat) {
    shell(b, 1.1, c, scalp);
    for (let i = 0; i < 15; i++) { const a = 1.12 + i / 14 * (2 * PI - 2.24), s = Math.sin(a), z = Math.cos(a); strand(b, [[s * R * 0.98, 0.06, z * R], [s * R * 1.13, -0.1, z * R * 1.1], [s * R * 1.12, -0.34 - b.rand() * 0.05, z * R * 1.08]], 0.052, 0.026, c); }
    if (!hat) b.ball(0, R * 0.92, 0.02, 0.13, c, { sy: 0.42, sx: 1.1 });
  },
  ponytail(b, c) { shell(b, 1.07, c, scalp); b.torus(0, 0.07, -R * 1.12, 0.035, 0.014, C.coral, { rx: 0.4 }); strand(b, [[0, 0.07, -R], [0, 0.05, -R * 1.55], [0, -0.12, -R * 1.7], [0, -0.32, -R * 1.45]], 0.055, 0.014, c); },
  bun(b, c, hat) { shell(b, 1.07, c, scalp); b.ball(0, hat ? -0.02 : R * 1.12, hat ? -R * 1.25 : -0.09, 0.085, c); },
};

const HATS = {
  none() {},
  cap(b, c) { shell(b, 1.19, c, (x, y) => y > 0.3, { sy: 1.12 }); b.box(0, 0.068, 0.235, 0.25, 0.018, 0.17, c, { rx: 0.14 }).ball(0, R * 1.34, 0, 0.018, c); },
  bucket(b, c) { b.cyl(0, 0.08, 0, 0.225, 0.19, 0.16, c, { seg: 11 }).cyl(0, 0.03, 0, 0.32, 0.225, 0.07, c, { seg: 11, open: true, mat: 'leaf' }); },
  beanie(b, c) { shell(b, 1.2, c, (x, y) => y > 0.26, { sy: 1.2 }); b.torus(0, 0.075, 0, 0.205, 0.028, shade(c, 0.8), { seg: 14 }).ball(0, R * 1.5, 0, 0.045, C.white); },
  straw(b) { b.cyl(0, 0.09, 0, 0.21, 0.165, 0.14, C.bamboo, { seg: 11 }).cyl(0, 0.075, 0, 0.42, 0.38, 0.022, C.bamboo, { seg: 13 }).cyl(0, 0.1, 0, 0.214, 0.208, 0.035, C.clay, { seg: 11 }); },
  flower(b) { b.at(0.185, 0.075, 0.075, 0, () => { for (let i = 0; i < 5; i++) { const a = i * 1.257; b.ball(0.02, Math.sin(a) * 0.036, Math.cos(a) * 0.036, 0.034, C.white, { sx: 0.4, vary: 0.02 }); } b.ball(0.034, 0, 0, 0.02, C.sun); }); },
  phones(b, c) { b.torus(0, 0.01, 0, 0.225, 0.016, C.black, { rx: 0, arc: PI, seg: 10 }); for (const s of [-1, 1]) b.cyl(s * 0.215, -0.03, 0, 0.06, 0.06, 0.05, c, { seg: 9, rz: PI / 2 }); },
};

function head(b, L) {
  const s = L.skin, dark = shade(s, 0.6);
  b.cyl(0, -0.27, -0.01, 0.062, 0.058, 0.14, s, { seg: 7, vary: 0 });
  b.ball(0, 0, 0, R, s, { detail: 2, sx: 0.93, sy: 1.1, sz: 0.98, vary: 0 }).ball(0, -0.095, 0.035, 0.125, s, { detail: 1, sy: 0.8, vary: 0 });
  for (const k of [-1, 1]) {
    b.ball(k * 0.178, -0.015, -0.005, 0.042, s, { sx: 0.45, sy: 1.15, vary: 0 });
    b.ball(k * 0.067, 0.006, 0.163, 0.031, '#fdfbf6', { sz: 0.55, sy: 1.1, vary: 0 }).ball(k * 0.065, 0.004, 0.178, 0.02, '#2a1a12', { sz: 0.45, sy: 1.15, vary: 0 }).ball(k * 0.065 + 0.007, 0.014, 0.187, 0.0055, '#ffffff', { detail: 0, vary: 0 });
    b.box(k * 0.068, 0.052, 0.168, 0.062, 0.012, 0.016, L.hair === 'bald' ? '#1e1512' : shade(L.hairColor, 0.8), { rz: k * 0.03 });
  }
  b.ball(0, -0.036, 0.186, 0.026, shade(s, 0.93), { sy: 0.95, sx: 1.05, vary: 0 });
  b.torus(0, -0.072, 0.168, 0.036, 0.007, dark, { rx: 0.1, rz: PI + 0.45, arc: PI - 0.9, seg: 7 });
  const hc = L.hairColor;
  if (L.beard === 'full') shell(b, 1.07, hc, (x, y, z) => z > -0.05 && y < -0.3 && !(z > 0.7 && y > -0.52 && Math.abs(x) < 0.3), { y: -0.012, z: 0.012 });
  if (L.beard === 'stubble') shell(b, 1.012, shade(s, 0.72), (x, y, z) => z > 0 && y < -0.35 && !(z > 0.75 && y > -0.5 && Math.abs(x) < 0.26), { y: -0.006, z: 0.006, vary: 0.03 });
  if (L.beard === 'goatee') b.ball(0, -0.137, 0.135, 0.042, hc, { sx: 1.05 });
  if (['goatee', 'mustache', 'full'].includes(L.beard)) for (const k of [-1, 1]) b.box(k * 0.026, -0.068, 0.187, 0.052, 0.015, 0.018, hc, { rz: -k * 0.22 });
  const covered = ['cap', 'bucket', 'beanie', 'straw'].includes(L.hat);
  HAIR[L.hair](b, hc, covered);
  HATS[L.hat](b, L.hatColor);
  if (L.eyewear === 'shades') { b.box(0, 0.026, 0.192, 0.27, 0.016, 0.018, C.black); for (const k of [-1, 1]) b.box(k * 0.068, -0.024, 0.194, 0.098, 0.056, 0.02, '#15181c', { vary: 0 }).box(k * 0.182, 0.018, 0.09, 0.012, 0.018, 0.2, C.black); }
  if (L.eyewear === 'round') { for (const k of [-1, 1]) b.torus(k * 0.068, 0.005, 0.197, 0.044, 0.006, C.brass, { rx: 0, seg: 12 }).box(k * 0.18, 0.004, 0.09, 0.008, 0.01, 0.2, C.brass); b.box(0, 0.006, 0.2, 0.04, 0.008, 0.008, C.brass); }
}

const BODY = { slim: [0.86, 0.88, 0.88], regular: [1, 1, 1], broad: [1.2, 1.03, 1.14], curvy: [0.94, 1.2, 1.02] }; // chest, hips, limbs

function parts(L) {
  const [ch, hp, lm] = BODY[L.body], top = L.topColor, bot = L.bottomColor, s = L.skin;
  const bareTorso = L.top === 'none', P = {};
  const make = (name, fn) => { const b = new Builder(name.length * 31 + 3); fn(b); P[name] = b; };
  const long = L.top === 'hoodie', sleeve = ['tee', 'aloha', 'hoodie', 'crop'].includes(L.top);
  make('torso', (b) => {
    const t = bareTorso ? s : top, belly = L.top === 'crop' || bareTorso ? s : top;
    b.cyl(0, 0.02, 0, 0.142 * hp, 0.135 * (ch + hp) / 2, 0.2, belly, { seg: 9, sz: 0.72, vary: 0.02 });
    b.cyl(0, 0.2, 0, 0.137 * (ch + hp) / 2, 0.185 * ch, 0.22, t, { seg: 9, sz: 0.68, vary: 0.02 });
    b.cyl(0, 0.42, 0, 0.185 * ch, 0.085, 0.1, L.top === 'tank' ? s : t, { seg: 9, sz: 0.66, vary: 0.02 });
    b.cyl(0, -0.09, 0, 0.135 * hp, 0.15 * hp, 0.13, bot, { seg: 9, sz: 0.76, vary: 0.02 });
    if (L.top === 'tank') for (const k of [-1, 1]) b.box(k * 0.085, 0.4, 0.0, 0.05, 0.1, 0.2 * ch, top);
    if (bareTorso && L.body !== 'curvy') for (const k of [-1, 1]) b.ball(k * 0.075 * ch, 0.345, 0.085 * ch, 0.07, s, { sy: 0.7, sz: 0.55, vary: 0 });
    if (L.body === 'curvy') for (const k of [-1, 1]) b.ball(k * 0.07, 0.31, 0.075, 0.078, L.top === 'none' ? '#2a2a30' : t, { sz: 0.75, vary: 0.02 });
    if (L.body === 'curvy' && bareTorso) b.cyl(0, 0.27, 0, 0.168, 0.176, 0.08, '#2a2a30', { seg: 9, sz: 0.7 });
    if (long) { b.torus(0, 0.47, -0.045, 0.105, 0.045, shade(top, 0.88), { rx: PI / 2 + 0.35 }).box(0, 0.05, 0.1, 0.19, 0.11, 0.03, shade(top, 0.88)); for (const k of [-1, 1]) b.box(k * 0.035, 0.31, 0.135, 0.01, 0.13, 0.01, C.white); }
    if (L.top === 'aloha') {
      const pop = [C.sun, C.coral, C.white, C.pink];
      for (let i = 0; i < 26; i++) { const a = i * 2.4, h = 0.05 + (i / 26) * 0.34, q = (0.14 + (h > 0.2 ? (h - 0.2) * 0.2 : 0)) * ch * 1.03; b.ball(Math.sin(a) * q, h, Math.cos(a) * q * 0.7, 0.025, i % 3 === 2 ? C.leaf2 : pop[i % 4], { detail: 0, sy: 1.1, vary: 0 }); }
      b.tri([-0.05, 0.49, 0.1], [0, 0.3, 0.142 * ch], [0.05, 0.49, 0.1], s, 'leaf', 0);
      for (const k of [-1, 1]) b.box(k * 0.065, 0.42, 0.105 * ch, 0.07, 0.04, 0.03, shade(top, 1.2), { rz: k * 0.9 });
    }
    if (L.chain === 'gold') b.torus(0, 0.43, 0.035, 0.1, 0.012, C.brass, { rx: PI / 2 + 0.75, seg: 14 }).ball(0, 0.35, 0.142 * ch, 0.024, C.brass);
    if (L.chain === 'shell') for (let i = 0; i < 13; i++) { const a = -1.9 + i * 0.317; b.ball(Math.sin(a) * 0.1, 0.455 - Math.max(0, Math.cos(a)) * 0.045, Math.cos(a) * 0.1 + 0.015, 0.015, i % 2 ? C.white : C.pale, { detail: 0 }); }
  });
  make('head', (b) => head(b, L));
  make('arm', (b) => {
    const c = sleeve ? top : s;
    b.ball(0, 0, 0, 0.062 * lm, c, { vary: 0.01 });
    b.cyl(0, -0.27, 0, 0.041 * lm, 0.056 * lm, 0.27, long ? top : s, { seg: 7, vary: 0.01 });
    if (sleeve && !long) b.cyl(0, -0.16, 0, 0.068 * lm, 0.064 * lm, 0.17, top, { seg: 7, vary: 0.01 });
  });
  make('fore', (b) => {
    b.ball(0, 0, 0, 0.042 * lm, long ? top : s, { detail: 0, vary: 0.01 }).cyl(0, -0.24, 0, 0.034 * lm, 0.042 * lm, 0.24, long ? top : s, { seg: 7, vary: 0.01 });
    b.ball(0, -0.275, 0.005, 0.045, s, { sx: 0.72, sy: 1.15, vary: 0 }).box(0, -0.285, 0.035, 0.02, 0.045, 0.03, s, { vary: 0 });
  });
  const wrap = L.bottom === 'sarong' || L.bottom === 'skirt';
  make('leg', (b) => {
    b.cyl(0, -0.42, 0, 0.055 * lm, 0.082 * lm * (hp > 1.1 ? 1.12 : 1), 0.44, L.bottom === 'pants' ? bot : s, { seg: 8, vary: 0.01 });
    if (L.bottom === 'shorts') b.cyl(0, -0.29, 0, 0.09 * lm, 0.094 * lm, 0.31, bot, { seg: 8, vary: 0.01 });
    if (wrap) { b.cyl(0, L.bottom === 'skirt' ? -0.26 : -0.44, 0, 0.125, 0.098 * hp, L.bottom === 'skirt' ? 0.3 : 0.48, bot, { seg: 9, vary: 0.02 }); if (L.bottom === 'sarong') b.cyl(0, -0.4, 0, 0.128, 0.126, 0.04, shade(bot, 0.6), { seg: 9 }).cyl(0, -0.33, 0, 0.126, 0.122, 0.02, C.brass, { seg: 9 }); }
  });
  make('shin', (b) => {
    b.ball(0, 0, 0, 0.055 * lm, L.bottom === 'pants' ? bot : s, { detail: 0, vary: 0.01 }).cyl(0, -0.4, 0, 0.038 * lm, 0.055 * lm, 0.4, L.bottom === 'pants' ? bot : s, { seg: 7, vary: 0.01 });
    if (L.shoes === 'sneakers') b.box(0, -0.46, 0.035, 0.1, 0.03, 0.25, C.white).box(0, -0.43, 0.02, 0.092, 0.06, 0.2, L.shoeColor).ball(0, -0.41, 0.12, 0.048, L.shoeColor, { sy: 0.65 }).cyl(0, -0.4, -0.02, 0.05, 0.048, 0.07, L.shoeColor, { seg: 7 });
    else {
      b.box(0, -0.445, 0.04, 0.08, 0.045, 0.2, s, { vary: 0 }).ball(0, -0.425, -0.03, 0.043, s, { vary: 0 });
      if (L.shoes === 'slides') b.box(0, -0.465, 0.035, 0.1, 0.022, 0.25, L.shoeColor).box(0, -0.42, 0.075, 0.1, 0.032, 0.075, L.shoeColor);
    }
  });
  return P;
}

// ---------- posing ----------
const Z = () => ({ y: 0.89, rx: 0, rz: 0, ry: 0, tx: 0, ty: 0, tz: 0, hx: 0, hy: 0, hz: 0, alx: 0, alz: 0.1, aly: 0, arx: 0, arz: -0.1, ary: 0, flx: -0.15, frx: -0.15, llx: 0, llz: 0, lrx: 0, lrz: 0, slx: 0, srx: 0 });
export const EMOTES = [
  { id: 'wave', name: 'Wave', icon: '👋', time: 2.6 }, { id: 'cheer', name: 'Cheer', icon: '🙌', time: 3 }, { id: 'clap', name: 'Clap', icon: '👏', time: 3 }, { id: 'laugh', name: 'Laugh', icon: '😂', time: 3 },
  { id: 'groove', name: 'Groove', icon: '🕺' }, { id: 'floss', name: 'Floss', icon: '💃' }, { id: 'shuffle', name: 'Shuffle', icon: '🪩' }, { id: 'flex', name: 'Flex', icon: '💪', time: 3 },
];
const POSES = {
  idle(p, t) { const b = Math.sin(t * 1.8); p.tx = 0.015 * b; p.y += 0.004 * b; p.alz += 0.03 + 0.015 * b; p.arz -= 0.03 + 0.015 * b; p.hy = Math.sin(t * 0.5) * 0.2; p.hx = Math.sin(t * 0.37) * 0.04; },
  walk(p, t) { gait(p, t * 8.6, 0.62, 0.03); },
  run(p, t) { gait(p, t * 11.5, 1.02, 0.055); p.rx = 0.16; p.flx = p.frx = -1.35; },
  jump(p) { p.llx = -0.75; p.slx = 1.1; p.lrx = 0.15; p.srx = 0.7; p.alx = -0.5; p.arx = -0.5; p.alz = 0.9; p.arz = -0.9; },
  swim(p, t) { const s = Math.sin(t * 3); p.rx = 0.18; p.alx = p.arx = -1.05; p.alz = 0.5 + 0.45 * s; p.arz = -0.5 - 0.45 * s; p.flx = p.frx = -0.4; p.llx = Math.sin(t * 5) * 0.5; p.lrx = -p.llx; p.slx = p.srx = 0.5; p.y += 0.03 * s; },
  sit(p, t) { p.y = 0.1; p.llx = p.lrx = -1.48; p.llz = 0.09; p.lrz = -0.09; p.slx = p.srx = 1.4; p.tx = -0.06; p.alx = p.arx = -0.5; p.flx = p.frx = -0.65; p.hy = Math.sin(t * 0.4) * 0.25; p.hx = 0.03; },
  piano(p, t) { POSES.sit(p, t); p.tx = 0.08; p.alx = -0.75 + Math.sin(t * 7) * 0.06; p.arx = -0.75 + Math.sin(t * 6 + 1) * 0.06; p.flx = p.frx = -0.75; p.hx = 0.25; },
  ride(p, t) { p.y = 0.1; p.llx = p.lrx = -1.05; p.llz = 0.42; p.lrz = -0.42; p.slx = p.srx = 1.35; p.tx = 0.3; p.hx = -0.22; p.alx = p.arx = -1.15; p.alz = 0.16; p.arz = -0.16; p.flx = p.frx = -0.25 + Math.sin(t * 9) * 0.015; },
  pillion(p, t) { POSES.ride(p, t); p.tx = 0.2; p.alx = p.arx = -1; p.alz = 0.02; p.arz = -0.02; p.flx = p.frx = -0.55; },
  kart(p, t) { p.y = 0.1; p.llx = p.lrx = -1.38; p.llz = 0.13; p.lrz = -0.13; p.slx = p.srx = 0.55; p.tx = -0.12; p.alx = p.arx = -1.0; p.alz = -0.02; p.arz = 0.02; p.flx = p.frx = -0.35 + Math.sin(t * 13) * 0.02; p.hx = 0.05; },
  dribble(p, t) { const s = Math.sin(t * 9.5); p.y -= 0.07; p.tx = 0.24; p.llx = p.lrx = -0.4; p.llz = 0.13; p.lrz = -0.13; p.slx = p.srx = 0.75; p.arx = -0.5; p.frx = -0.75 + s * 0.3; p.arz = -0.2; p.alx = -0.3; p.alz = 0.6; p.flx = -0.9; p.hx = -0.15; },
  drive(p, t) { gait(p, t * 11.5, 0.95, 0.05); p.rx = 0.2; p.arx = -0.55; p.frx = -0.8 + Math.sin(t * 11.5) * 0.35; p.arz = -0.25; p.hx = -0.15; },
  shoot(p) { p.y -= 0.05; p.llx = p.lrx = -0.3; p.slx = p.srx = 0.55; p.alx = p.arx = -2.3; p.flx = p.frx = -1.15; p.alz = -0.12; p.arz = 0.05; p.hx = -0.25; },
  release(p) { p.llx = p.lrx = -0.08; p.slx = p.srx = 0.25; p.alx = -2.5; p.arx = -2.85; p.flx = -0.5; p.frx = -0.05; p.hx = -0.35; },
  dunk(p) { p.rx = 0.12; p.llx = -1.1; p.slx = 1.6; p.lrx = 0.25; p.srx = 1.2; p.arx = -3.0; p.frx = -0.05; p.alx = -0.6; p.alz = 1.1; p.flx = -0.4; p.hx = -0.45; },
  arcade(p, t) { p.tx = 0.2; p.hx = 0.12; p.alx = p.arx = -0.62; p.flx = -0.8 + Math.sin(t * 11) * 0.09; p.frx = -0.8 + Math.sin(t * 15) * 0.12; p.alz = 0.02; p.arz = -0.02; p.aly = -0.15; p.ary = 0.15; p.lrx = 0.12; p.srx = 0.15; },
  // boxing: left foot forward, gloves by the chin. s is seconds since the move began.
  guard(p, t) { const b = Math.sin(t * 5.5); p.y -= 0.05 + 0.012 * b; p.ry = -0.45; p.hy = 0.4; p.tx = 0.16; p.hx = -0.02; p.alx = -0.95; p.flx = -1.95; p.alz = -0.05; p.arx = -0.75; p.frx = -2.25; p.arz = 0.08; p.llx = -0.42; p.slx = 0.55; p.lrx = 0.2; p.srx = 0.42; p.llz = 0.1; p.lrz = -0.14; },
  step(p, t) { POSES.guard(p, t); const w = Math.sin(t * 13); p.llx -= w * 0.22; p.lrx += w * 0.22; p.slx += Math.max(0, w) * 0.4; p.srx += Math.max(0, -w) * 0.4; },
  jab(p, t, s) { POSES.guard(p, t); if (hot('jab', s)) { p.ry = -0.8; p.hy = 0.7; p.tx = 0.3; p.alx = -1.75; p.flx = -0.04; p.alz = -0.3; p.llx = -0.62; p.lrx = 0.42; } },
  rightx(p, t, s) { POSES.guard(p, t); if (hot('cross', s)) { p.ry = 0.5; p.hy = -0.45; p.tx = 0.36; p.arx = -1.8; p.frx = -0.03; p.arz = 0.3; p.lrx = 0.5; p.llx = -0.6; } else if (s < 0.17) { p.ry = -0.75; p.arx = -0.35; } },
  hookl(p, t, s) { POSES.guard(p, t); if (hot('hookl', s)) { p.ry = 0.45; p.hy = -0.4; p.tx = 0.22; p.alx = -1.55; p.alz = 0.55; p.aly = -0.9; p.flx = -1.1; } else if (s < 0.2) { p.ry = -0.95; p.alx = -0.9; p.alz = 1.1; p.flx = -1.4; } },
  hookr(p, t, s) { POSES.guard(p, t); if (hot('hookr', s)) { p.ry = 0.75; p.hy = -0.6; p.tx = 0.22; p.arx = -1.6; p.arz = -0.2; p.ary = 0.8; p.frx = -1.0; } else if (s < 0.2) { p.ry = -0.8; p.arx = -0.8; p.arz = -1.1; p.frx = -1.4; } },
  upper(p, t, s) { POSES.guard(p, t); if (hot('upper', s)) { p.y += 0.07; p.ry = 0.45; p.hy = -0.4; p.tx = -0.06; p.arx = -2.05; p.frx = -1.05; p.arz = 0.25; } else if (s < 0.25) { p.y -= 0.12; p.tx = 0.4; p.arx = 0.1; p.frx = -1.6; p.llx = -0.7; p.slx = 1; p.lrx = -0.1; p.srx = 0.9; } },
  block(p, t) { POSES.guard(p, t); p.tx = 0.3; p.hx = 0.22; p.alx = -1.25; p.arx = -1.25; p.flx = p.frx = -2.1; p.alz = -0.28; p.arz = 0.28; p.y -= 0.03; },
  slipl(p, t) { POSES.guard(p, t); p.rz = 0.0; p.tz = -0.55; p.tx = 0.35; p.y -= 0.1; p.llx = -0.7; p.slx = 0.95; p.srx = 0.8; }, slipr(p, t) { POSES.slipl(p, t); p.tz = 0.55; },
  slipb(p, t) { POSES.guard(p, t); p.tx = -0.42; p.hx = 0.2; },
  hurt(p, t, s) { POSES.guard(p, t); p.tx = -0.32; p.hx = -0.5; p.hy = 0.9 * (s < 0.1 ? 1 : 0.5); p.alx = -0.6; p.arx = -0.4; p.flx = p.frx = -1.5; },
  dazed(p, t) { POSES.guard(p, t); p.tx = 0.25 + Math.sin(t * 5) * 0.12; p.tz = Math.cos(t * 5) * 0.2; p.hx = 0.35; p.alx = p.arx = -0.2; p.flx = p.frx = -0.5; },
  down(p, t) { p.y = 0.16; p.rx = -PI / 2; p.alz = 1.3; p.arz = -1; p.flx = p.frx = -0.2; p.llz = 0.25; p.lrz = -0.12; p.llx = -0.35; p.slx = 0.8; p.hy = Math.sin(t * 2) * 0.3; },
  cue(p) { p.y -= 0.03; p.tx = 0.72; p.hx = -0.5; p.alx = -1.75; p.flx = -0.1; p.alz = -0.1; p.arx = -0.25; p.arz = -0.35; p.frx = -1.5; p.llx = -0.3; p.lrx = 0.22; p.slx = 0.25; p.srx = 0.12; },
  cross(p, t) { p.y = 0.1; p.llx = p.lrx = -1.3; p.llz = 0.85; p.lrz = -0.85; p.slx = p.srx = 2.2; p.alx = p.arx = -0.55; p.alz = 0.4; p.arz = -0.4; p.flx = p.frx = -0.6; p.y += Math.sin(t) * 0.004; },
  lounge(p) { p.y = 0.12; p.rx = -0.62; p.llx = -0.95; p.lrx = -1.15; p.slx = 0.05; p.srx = 0.55; p.alx = p.arx = -2.7; p.flx = p.frx = -1.9; p.alz = 0.5; p.arz = -0.5; p.hx = 0.15; },
  lie(p, t) { p.y = 0.13 + Math.sin(t * 1.4) * 0.005; p.rx = -PI / 2; p.alz = 0.22; p.arz = -0.22; p.llz = 0.07; p.lrz = -0.07; p.hx = 0.1; },
  wave(p, t) { POSES.idle(p, t); p.arz = -2.6; p.arx = 0; p.frx = 0; p.ary = 0; p.arz += Math.sin(t * 9) * 0.25; p.hz = 0.1; },
  cheer(p, t) { const s = Math.abs(Math.sin(t * 6)); p.y += s * 0.14; p.alz = 2.7; p.arz = -2.7; p.flx = p.frx = -0.3 * s; p.slx = p.srx = 0.35 * (1 - s); p.llx = p.lrx = -0.18 * (1 - s); p.hx = -0.2; },
  clap(p, t) { const s = Math.abs(Math.sin(t * 8)); p.alx = p.arx = -1.05; p.flx = p.frx = -0.85; p.alz = 0.25 * s - 0.28; p.arz = -0.25 * s + 0.28; p.hx = 0.05; },
  laugh(p, t) { const s = Math.sin(t * 16); p.tx = 0.3 + s * 0.05; p.hx = 0.05 + s * 0.06; p.alx = p.arx = -0.7; p.flx = p.frx = -1.5; p.alz = -0.15; p.arz = 0.15; },
  groove(p, t) { const s = Math.sin(t * 6.2), c = Math.sin(t * 3.1); p.y -= 0.035 + 0.03 * Math.abs(s); p.rz = c * 0.07; p.ty = c * 0.35; p.hy = -c * 0.25; p.hx = 0.1 * s; p.alx = -0.9 + 0.45 * s; p.arx = -0.9 - 0.45 * s; p.flx = p.frx = -1.4; p.alz = 0.35; p.arz = -0.35; p.llx = p.lrx = -0.3; p.slx = p.srx = 0.55; p.llz = 0.13 + c * 0.07; p.lrz = -0.13 + c * 0.07; },
  floss(p, t) { const s = Math.sin(t * 9), k = Math.sin(t * 4.5) > 0 ? 1 : -1; p.rz = -s * 0.13; p.alz = 0.62 * s; p.arz = 0.62 * s; p.alx = p.arx = 0.28 * k; p.flx = p.frx = 0; p.llz = 0.1 + s * 0.12; p.lrz = -0.1 + s * 0.12; },
  shuffle(p, t) { const s = Math.sin(t * 9.5); p.y += Math.abs(s) * 0.05; p.llx = -0.65 * Math.max(0, s); p.slx = 0.9 * Math.max(0, s); p.lrx = -0.65 * Math.max(0, -s); p.srx = 0.9 * Math.max(0, -s); p.alx = -2.1 + s * 0.4; p.arx = -2.1 - s * 0.4; p.flx = p.frx = -1; p.ty = s * 0.2; p.ry = Math.sin(t * 1.2) * 0.8; p.hx = -0.05; },
  flex(p, t) { const s = Math.sin(t * 5) * 0.12; p.alz = 1.5; p.arz = -1.5; p.aly = p.ary = 0; p.flz = 1.9 + s; p.frz = -1.9 - s; p.flx = p.frx = 0; p.hy = Math.sin(t * 1.5) * 0.5; p.llz = 0.16; p.lrz = -0.16; },
};
function gait(p, w, amp, bob) {
  const s = Math.sin(w), c = Math.cos(w);
  p.llx = -s * amp; p.lrx = s * amp; p.slx = Math.max(0, c) * amp * 1.35 + 0.08; p.srx = Math.max(0, -c) * amp * 1.35 + 0.08;
  p.alx = s * amp * 0.85; p.arx = -s * amp * 0.85; p.flx = p.frx = -0.4; p.y += Math.abs(c) * bob - bob * 0.6; p.ty = s * 0.1; p.tx = 0.05;
}
const hot = (k, s) => s > BLOWS[k].start * 0.62 && s < BLOWS[k].start + BLOWS[k].act + 0.05; // the moment the arm is out
const SHARP = new Set(['guard', 'step', 'jab', 'rightx', 'hookl', 'hookr', 'upper', 'block', 'slipl', 'slipr', 'slipb', 'hurt']);
export const isPose = (a) => Object.hasOwn(POSES, a);

export class Avatar {
  constructor(look, materials) {
    this.materials = materials;
    this.root = new THREE.Group();
    this.j = {};
    const add = (name, parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); this.j[name] = g; return g; };
    const body = add('body', this.root, 0, 0.89, 0), torso = add('torso', body, 0, 0, 0);
    add('head', torso, 0, 0.72, 0.005);
    for (const [k, s] of [['l', 1], ['r', -1]]) {
      const a = add('arm' + k, torso, s * 0.2, 0.435, 0); add('fore' + k, a, 0, -0.27, 0);
      const l = add('leg' + k, body, s * 0.082, -0.02, 0); add('shin' + k, l, 0, -0.42, 0);
    }
    this.p = Z();
    this.t = Math.random() * 10;
    this.meshes = [];
    this.setLook(look);
  }

  setLook(look) {
    this.look = cleanLook(look);
    this.clearMeshes();
    const P = parts(this.look), ch = BODY[this.look.body][0], lm = BODY[this.look.body][2];
    const put = (name, joint) => {
      for (const mat of P[name].buckets.keys()) {
        const m = new THREE.Mesh((P[name].geo ||= {})[mat] ||= P[name].geometry(mat), this.materials[mat]);
        m.castShadow = m.receiveShadow = true;
        this.j[joint].add(m); this.meshes.push(m);
      }
    };
    put('torso', 'torso'); put('head', 'head');
    for (const k of ['l', 'r']) { put('arm', 'arm' + k); put('fore', 'fore' + k); put('leg', 'leg' + k); put('shin', 'shin' + k); }
    this.j.arml.position.x = 0.175 * ch + 0.045 * lm; this.j.armr.position.x = -this.j.arml.position.x;
  }

  // Boxing gloves on, in a colour, or off again.
  gloves(color) {
    if (this.gloved === color) return;
    this.gloved = color;
    for (const m of this.mitts || []) { m.removeFromParent(); m.geometry.dispose(); }
    this.mitts = [];
    if (!color) return;
    const b = new Builder(5);
    b.ball(0, -0.31, 0.012, 0.088, color, { sy: 1.2, vary: 0.02 }).ball(0.03, -0.27, 0.07, 0.04, color, { vary: 0.02 }).cyl(0, -0.24, 0, 0.056, 0.05, 0.08, '#f7ecd9', { seg: 8 });
    for (const j of ['forel', 'forer']) { const m = new THREE.Mesh(b.geometry('solid'), this.materials.solid); m.castShadow = true; this.j[j].add(m); this.mitts.push(m); }
  }

  clearMeshes() { for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose(); } this.meshes = []; }

  update(dt, action, snap = false) {
    this.t += dt;
    this.since = (this.since || 0) + dt;
    if (action !== this.action) { this.action = action; this.since = 0; if (EMOTES.some((e) => e.id === action)) this.t = 0; }
    const q = Z();
    q.flz = q.frz = 0;
    (POSES[action] || POSES.idle)(q, this.t, this.since);
    const k = snap ? 1 : 1 - Math.exp(-dt * (SHARP.has(action) ? 30 : 14)), p = this.p, j = this.j;
    for (const n in q) p[n] = (p[n] ?? 0) + (q[n] - (p[n] ?? 0)) * k;
    j.body.position.y = p.y; j.body.rotation.set(p.rx, p.ry, p.rz);
    j.torso.rotation.set(p.tx, p.ty, p.tz); j.head.rotation.set(p.hx, p.hy, p.hz);
    j.arml.rotation.set(p.alx, p.aly, p.alz); j.armr.rotation.set(p.arx, p.ary, p.arz);
    j.forel.rotation.set(p.flx, 0, p.flz); j.forer.rotation.set(p.frx, 0, p.frz);
    j.legl.rotation.set(p.llx, 0, p.llz); j.legr.rotation.set(p.lrx, 0, p.lrz);
    j.shinl.rotation.x = p.slx; j.shinr.rotation.x = p.srx;
  }

  dispose() { this.gloves(null); this.clearMeshes(); this.root.removeFromParent(); }
}
