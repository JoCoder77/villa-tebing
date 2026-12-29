// The kart track: a closed ribbon through the backyard and out over the sea, and
// the handling of the karts on it. No DOM or three.js, so tests and server share it.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), clamp01 = (v) => clamp(v, 0, 1), smooth = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };

// x, z, height, in driving order from the start straight
const POINTS = [
  [0, 54, 0], [28, 54, 0], [49, 52, 0], [61, 43, 0], [64, 27, 0], [63, 9, 0], [62, -9, 0], [60, -27, -0.8], [54, -45, -3.6], [40, -57, -6.8], [21, -62, -9.6],
  [0, -63, -12.4], [-22, -62, -12.6], [-42, -56, -10.2], [-56, -43, -6.4], [-62, -26, -2.6], [-63, -8, 0], [-63.5, 10, 0], [-64, 30, 0], [-63, 48, 0.1],
  [-58, 67, 1.3], [-44, 78, 3], [-24, 80, 5], [-4, 80, 6], [16, 79, 6], [36, 80, 5.6], [51, 87, 4.8], [51, 100, 3.6], [34, 106, 2.4], [15, 103, 1.3],
  [4, 93, 0.4], [1, 80, 0], [-6, 70, 0], [-22, 67, 0], [-37, 69, 0], [-47, 64, 0], [-45, 56, 0], [-30, 54, 0],
];
export const YARD = { x0: -72, x1: 72, z0: 10.5, z1: 112 };
export const FINISH = { x: 16, z: 54 };

function build() {
  const n = POINTS.length, fine = [];
  for (let i = 0; i < n; i++) {
    const p = [-1, 0, 1, 2].map((k) => POINTS[(i + k + n) % n]);
    for (let j = 0; j < 40; j++) {
      const t = j / 40, t2 = t * t, t3 = t2 * t;
      fine.push([0, 1, 2].map((a) => 0.5 * (2 * p[1][a] + (p[2][a] - p[0][a]) * t + (2 * p[0][a] - 5 * p[1][a] + 4 * p[2][a] - p[3][a]) * t2 + (3 * p[1][a] - p[0][a] - 3 * p[2][a] + p[3][a]) * t3)));
    }
  }
  let first = 0, best = 1e9;
  fine.forEach(([x, z], i) => { const d = Math.hypot(x - FINISH.x, z - FINISH.z); if (d < best) { best = d; first = i; } });
  const loop = [...fine.slice(first), ...fine.slice(0, first), fine[first]], at = [0];
  for (let i = 1; i < loop.length; i++) at.push(at[i - 1] + Math.hypot(loop[i][0] - loop[i - 1][0], loop[i][1] - loop[i - 1][1]));
  const total = at[at.length - 1], N = Math.round(total), step = total / N, S = [];
  for (let i = 0, j = 0; i < N; i++) {
    const s = i * step;
    while (at[j + 1] < s) j++;
    const t = (s - at[j]) / (at[j + 1] - at[j]);
    S.push({ x: loop[j][0] + (loop[j + 1][0] - loop[j][0]) * t, z: loop[j][1] + (loop[j + 1][1] - loop[j][1]) * t, y: loop[j][2] + (loop[j + 1][2] - loop[j][2]) * t });
  }
  const q = (i) => S[((i % N) + N) % N];
  // iron out the height so nobody gets bounced around
  for (let k = 0; k < 6; k++) { const y = S.map((_, i) => (q(i - 2).y + q(i - 1).y + q(i).y + q(i + 1).y + q(i + 2).y) / 5); S.forEach((p, i) => { p.y = y[i]; }); }
  S.forEach((p, i) => {
    const a = q(i - 1), b = q(i + 1), l = Math.hypot(b.x - a.x, b.z - a.z);
    p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; p.i = i;
    if (Math.abs(p.y) < 0.12 && p.z > 0) p.y = 0;
    p.w = 3.8 + 2.2 * smooth((p.z > 52.5 && p.z < 56.5 && p.x > -36 && p.x < 34) ? Math.min(p.x + 36, 34 - p.x) / 8 : 0); // wide start straight
    p.sea = p.z < -8; p.high = p.y > 0.3 || p.sea; p.hole = false;
  });
  S.forEach((p, i) => {
    let k = 0;
    for (let d = -4; d <= 4; d++) { const a = q(i + d - 1), b = q(i + d + 1); k += Math.atan2(b.tx * a.tz - b.tz * a.tx, a.tx * b.tx + a.tz * b.tz) / (2 * step); }
    p.k = k / 9; // + is a left hander
    p.bank = clamp(-p.k * 3.2, -0.26, 0.26) * smooth(p.sea ? (-p.z - 8) / 14 : (p.y - 0.8) / 2.5);
  });
  // The leap: a kicker, 14 m of nothing with the sea underneath, and a lower landing.
  const lip = S.findIndex((p) => p.z < -50 && p.x < 12);
  for (let k = -12; k <= 0; k++) { q(lip + k).y += 2.4 * ((k + 12) / 12) ** 1.6; q(lip + k).bank = 0; }
  for (let k = 1; k <= 14; k++) { q(lip + k).hole = true; q(lip + k).bank = 0; }
  for (let k = 15; k <= 22; k++) q(lip + k).bank = 0;
  return { S, N, step, total, lip, q };
}
export const TRACK = build();
const { S, N, step, total, lip, q } = TRACK;
export const LAP = total;
export const PADS = [[lip - 34, 9], [lip - 19, 9]].concat([[-49, 80 ], [36, 80], [-63, 0]].map(([x, z]) => { let b = 0, d = 1e9; S.forEach((p, i) => { const e = Math.hypot(p.x - x, p.z - z); if (e < d) { d = e; b = i; } }); return [b, 7]; }));
// Legs standing in the sea, which jet skis have to steer around.
export const PYLONS = [];
for (let i = 0, last = -99; i < N; i++) if (S[i].z < -30 && !S[i].hole && !q(i + 3).hole && !q(i - 3).hole && i - last > 24) { PYLONS.push([S[i].x, S[i].z, 1.5, S[i].y, i]); last = i; }

const left = (p) => [p.tz, -p.tx];
export function spot(s, lat = 0) { // a place on the track, s metres past the finish line
  const f = (((s / step) % N) + N) % N, a = q(Math.floor(f)), b = q(Math.floor(f) + 1), t = f - Math.floor(f), m = (k) => a[k] + (b[k] - a[k]) * t, [lx, lz] = left(a);
  return { x: m('x') + lx * lat, z: m('z') + lz * lat, y: m('y') + m('bank') * lat, yaw: Math.atan2(a.tx, a.tz), i: a.i };
}
export function nearTrack(x, z) { let d = 1e9; for (const p of S) d = Math.min(d, Math.hypot(p.x - x, p.z - z) - p.w); return d; }

// Where are we on the track? Looks around the last known place, so crossing
// under the bridge does not teleport you onto it.
export function locate(x, z, hint) {
  let i = 0, best = 1e9;
  for (let k = hint < 0 ? 0 : hint - 14, e = hint < 0 ? N : hint + 14; k <= e; k++) { const p = q(k), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; i = p.i; } }
  const p = q(i), along = clamp((x - p.x) * p.tx + (z - p.z) * p.tz, -step, step), [lx, lz] = left(p), edge = !p.hole && ((along >= 0 && q(i + 1).hole) || (along < 0 && q(i - 1).hole)), n = q(i + (along < 0 ? -1 : 1)), m = q(i + (along < 0 ? 1 : -1)), o = edge ? { ...n, y: 2 * p.y - m.y, bank: p.bank } : n, t = Math.abs(along) / step;
  const lat = (x - p.x - p.tx * along) * lx + (z - p.z - p.tz * along) * lz, y = p.y + (o.y - p.y) * t, bank = p.bank + (o.bank - p.bank) * t;
  return { i, s: i * step + along, lat, w: p.w + (o.w - p.w) * t, y: y + bank * lat, bank, grade: along < 0 ? (p.y - o.y) / step : (o.y - p.y) / step, hole: p.hole, p };
}

export const KARTS = ['#ef4b4b', '#f7b733', '#2fb5a8', '#3b7dd8', '#f27bb5', '#8a5bd6', '#f5f1e6', '#7ac74f'].map((color, id) => ({ id, color, ...spot(-9 - id * 5, 4.4) }));
export const newKart = (d) => ({ id: d.id, x: d.x, y: d.y, z: d.z, yaw: d.yaw, pitch: 0, roll: 0, vx: 0, vz: 0, vy: 0, spin: 0, spd: 0, i: d.i, s: d.i * step, boost: 0, drift: 0, slide: 0, ground: true, falling: 0, run: -1e6, air: 0 });
export function place(k, s, lat = 0) { const p = spot(s, lat); Object.assign(k, newKart({ ...p, id: k.id }), { run: k.run }); return k; }

const ease = (dt, k) => 1 - Math.exp(-dt * k);
// One step of driving. Returns what happened, for sounds and lap counting.
export function rideKart(k, dt, { thr, steer, drift }) {
  const ev = { bump: 0, lap: false, line: false, land: 0, fell: false, launch: 0 };
  if (k.falling) {
    k.falling += dt; k.vy -= 16 * dt; k.y += k.vy * dt; k.x += k.vx * dt; k.z += k.vz * dt; k.pitch += dt * 0.9; k.roll += dt * 0.5;
    if (k.y < -46.4) ev.fell = true;
    return ev;
  }
  const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), f = k.vx * fx + k.vz * fz, l = k.vx * fz - k.vz * fx, was = locate(k.x, k.z, k.i);
  const facing = fx * was.p.tx + fz * was.p.tz;
  let nf = f, nl = l;
  if (k.ground) {
    const sliding = drift && f > 8 && Math.abs(steer) > 0.2;
    if (sliding) k.drift = Math.min(2.2, k.drift + dt); else { if (k.drift > 0.55) k.boost = Math.max(k.boost, 0.35 + k.drift * 0.55); k.drift = 0; }
    k.slide = sliding ? Math.sign(steer) : 0;
    const push = k.boost > 0 ? 27 : thr >= 0 ? thr * 13.5 : thr * (f > 0.5 ? 26 : 8);
    nf += (push - f * Math.abs(f) * 0.0185 - f * 0.12 - was.grade * facing * 7 - (sliding ? f * 0.05 : 0)) * dt;
    if (thr < 0) nf = Math.max(nf, -6);
    nl *= Math.exp(-dt * (sliding ? 2 : 8));
    const bite = clamp(f / 5, -1, 1);
    k.spin += (steer * bite * (sliding ? 2.5 : 2.15) / (1 + Math.abs(f) / 34) - k.spin) * ease(dt, 9);
  } else k.spin *= Math.exp(-dt * 1.2);
  k.boost = Math.max(0, k.boost - dt);
  k.yaw += k.spin * dt;
  const gx = Math.sin(k.yaw), gz = Math.cos(k.yaw);
  // the body turns first, grip then swings the speed round after it
  const vx = fx * nf + fz * nl, vz = fz * nf - fx * nl, keep = k.ground ? Math.exp(-dt * (k.slide ? 2.6 : 11)) : 1, F = vx * gx + vz * gz, sp = Math.hypot(vx, vz) * Math.sign(F || 1);
  const F2 = F * keep + (k.ground ? sp : F) * (1 - keep), L2 = (vx * gz - vz * gx) * (k.ground ? keep : 1);
  k.vx = gx * F2 + gz * L2; k.vz = gz * F2 - gx * L2;
  k.x += k.vx * dt; k.z += k.vz * dt;

  let at = locate(k.x, k.z, k.i);
  const lim = at.w - 0.75, over = Math.abs(at.lat) - lim;
  if (over > 0) {
    const side = Math.sign(at.lat), [lx, lz] = left(at.p), out = (k.vx * lx + k.vz * lz) * side;
    k.x -= lx * side * over; k.z -= lz * side * over;
    if (out > 0) { ev.bump = out; k.vx -= lx * side * out * 1.35; k.vz -= lz * side * out * 1.35; const drag = 1 - Math.min(0.35, out * 0.03); k.vx *= drag; k.vz *= drag; }
    const want = Math.atan2(at.p.tx * (facing < 0 ? -1 : 1), at.p.tz * (facing < 0 ? -1 : 1)); // nudge the nose along the wall
    k.yaw += Math.atan2(Math.sin(want - k.yaw), Math.cos(want - k.yaw)) * Math.min(1, dt * (1.5 + out * 0.4));
    at = locate(k.x, k.z, at.i);
  }
  // up and down
  const flying = !k.ground;
  k.vy -= 16 * dt; k.y += k.vy * dt;
  const under = at.y - k.y;
  if (at.hole) k.ground = false;
  else if (under > 1.1) { k.falling = 0.01; k.ground = false; k.vx *= -0.2; k.vz *= -0.2; return ev; } // hit the far edge
  else if (under >= 0 || (k.ground && under > -0.22)) {
    if (flying && k.vy < -3) { ev.land = -k.vy; ev.air = k.air; }
    k.y = at.y; k.vy = at.grade * (k.vx * at.p.tx + k.vz * at.p.tz); k.ground = true; k.air = 0;
  } else k.ground = false;
  if (!k.ground) { k.air += dt; if (!flying) ev.launch = 1; if (k.y < at.y - 5 || (at.hole && k.y < at.p.y - 6)) { k.falling = 0.01; return ev; } }
  // boost pads
  if (k.ground) for (const [a, n] of PADS) { const d = (at.i - a + N) % N; if (d < n && Math.abs(at.lat) < 2.2) { if (k.boost < 0.5) ev.boost = true; k.boost = Math.max(k.boost, 1.15); } }
  const s = Math.sin(k.yaw) * at.p.tx + Math.cos(k.yaw) * at.p.tz, c = Math.sin(k.yaw) * at.p.tz - Math.cos(k.yaw) * at.p.tx; // how much we face along / left
  const pitch = k.ground ? -Math.atan(at.grade * s + at.bank * c) : clamp(-k.vy * 0.03, -0.3, 0.35), roll = k.ground ? Math.atan(at.bank * s - at.grade * c) - k.spin * F2 * 0.0022 : k.roll;
  k.pitch += (pitch - k.pitch) * ease(dt, k.ground ? 14 : 3); k.roll += (roll - k.roll) * ease(dt, 12);
  // progress and laps
  let ds = at.s - k.s; if (ds > total / 2) ds -= total; if (ds < -total / 2) ds += total;
  if (at.s < 60 && k.s > total - 60) { ev.line = true; ev.lap = k.run > total * 0.9; k.run = 0; } else if (at.s > total - 60 && k.s < 60) k.run = -1e6; else k.run += ds;
  k.s = at.s; k.i = at.i; k.spd = F2; k.wrong = facing < -0.4 && F2 > 4;
  return ev;
}
// Karts are round to each other: push ours out of the way.
export function shove(k, o) {
  const dx = k.x - o.x, dz = k.z - o.z, d = Math.hypot(dx, dz);
  if (d > 1.7 || d < 1e-3 || Math.abs(k.y - o.y) > 1) return 0;
  const nx = dx / d, nz = dz / d, v = k.vx * nx + k.vz * nz;
  k.x += nx * (1.7 - d); k.z += nz * (1.7 - d);
  if (v < 0) { k.vx -= nx * v * 1.4; k.vz -= nz * v * 1.4; }
  return Math.max(0, -v);
}
