// 8-ball physics, shared by the server (which decides) and clients (which animate the
// same shot). Uses only + - * / and sqrt, so every browser gets identical results.
export const POOL_TABLE = { w: 1.2, h: 0.6, r: 0.031 }; // half width, half height, ball radius
export const POCKETS = [[-1.21, -0.61, 0.078], [1.21, -0.61, 0.078], [-1.21, 0.61, 0.078], [1.21, 0.61, 0.078], [0, -0.635, 0.07], [0, 0.635, 0.07]];
export const HEAD = -0.62, FOOT = 0.6, STEP_T = 1 / 240, MAX_SPEED = 5.4;
const ROLL = 0.42, CUSHION = 0.74, BOUNCE = 0.95, { w: W, h: H, r: R } = POOL_TABLE;
export const round5 = (v) => Math.round(v * 1e5) / 1e5;

export function rack() {
  const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 6, 13, 7, 14, 15], balls = [{ n: 0, x: HEAD, z: 0, in: false }];
  let i = 0;
  for (let row = 0; row < 5; row++) for (let k = 0; k <= row; k++) balls.push({ n: order[i++], x: round5(FOOT + row * (R * 1.7321 + 0.0004)), z: round5((k - row / 2) * (2 * R + 0.0006)), in: false });
  return balls.sort((a, b) => a.n - b.n);
}

export const isFree = (balls, x, z, skip = 0) => Math.abs(x) <= W - R && Math.abs(z) <= H - R && balls.every((b) => b.in || b.n === skip || (b.x - x) ** 2 + (b.z - z) ** 2 > (2 * R + 0.001) ** 2)
  && POCKETS.every(([px, pz, pr]) => (px - x) ** 2 + (pz - z) ** 2 > pr * pr);

export class Shot {
  constructor(balls, { dx, dz, p }) {
    this.balls = balls.map((b) => ({ n: b.n, x: b.x, z: b.z, in: b.in, vx: 0, vz: 0 }));
    const l = Math.sqrt(dx * dx + dz * dz) || 1, v = (0.06 + 0.94 * p) * MAX_SPEED;
    this.balls[0].vx = dx / l * v; this.balls[0].vz = dz / l * v;
    this.t = 0; this.first = null; this.potted = []; this.clicks = [];
  }

  step() {
    const live = this.balls.filter((b) => !b.in);
    let moving = false;
    for (const b of live) {
      const v = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
      if (v === 0) continue;
      const nv = v - (ROLL + v * 0.16) * STEP_T;
      if (nv <= 0.004) { b.vx = b.vz = 0; continue; }
      b.vx *= nv / v; b.vz *= nv / v; b.x += b.vx * STEP_T; b.z += b.vz * STEP_T;
      moving = true;
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j], x = b.x - a.x, z = b.z - a.z, d2 = x * x + z * z;
      if (d2 >= 4 * R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = x / d, nz = z / d, push = (2 * R - d) / 2;
      a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
      const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (rel <= 0) continue;
      const k = rel * (1 + BOUNCE) / 2;
      a.vx -= k * nx; a.vz -= k * nz; b.vx += k * nx; b.vz += k * nz;
      if (a.n === 0 && this.first === null) this.first = b.n;
      if (rel > 0.05) this.clicks.push(rel);
      moving = true;
    }
    for (const b of live) {
      const out = Math.abs(b.x) > W + R || Math.abs(b.z) > H + R;
      if (out || POCKETS.some(([px, pz, pr]) => (px - b.x) ** 2 + (pz - b.z) ** 2 < pr * pr)) { b.in = true; b.vx = b.vz = 0; this.potted.push(b.n); continue; }
      const corner = Math.abs(b.x) > W - 0.075 && Math.abs(b.z) > H - 0.075, side = Math.abs(b.x) < 0.058;
      if (corner) continue; // rolling into the jaws
      if (Math.abs(b.x) > W - R) { const s = b.x > 0 ? 1 : -1; b.x = s * (W - R); if (b.vx * s > 0) { b.vx *= -CUSHION; b.vz *= 0.96; } }
      if (!side && Math.abs(b.z) > H - R) { const s = b.z > 0 ? 1 : -1; b.z = s * (H - R); if (b.vz * s > 0) { b.vz *= -CUSHION; b.vx *= 0.96; } }
    }
    this.t += STEP_T;
    this.done = !moving || this.t > 25;
    return !this.done;
  }

  finish() {
    while (this.step());
    return this.balls.map((b) => ({ n: b.n, x: round5(b.x), z: round5(b.z), in: b.in }));
  }
}

// Where the cue ball first meets something along (dx, dz): for the aiming line.
export function aimLine(balls, dx, dz) {
  const c = balls[0];
  let best = Infinity, hit = null;
  for (const b of balls) {
    if (b.in || b.n === 0) continue;
    const x = b.x - c.x, z = b.z - c.z, along = x * dx + z * dz, off2 = x * x + z * z - along * along;
    if (along <= 0 || off2 >= 4 * R * R) continue;
    const t = along - Math.sqrt(4 * R * R - off2);
    if (t < best) { best = t; hit = b; }
  }
  const tx = dx ? ((dx > 0 ? W - R : R - W) - c.x) / dx : Infinity, tz = dz ? ((dz > 0 ? H - R : R - H) - c.z) / dz : Infinity;
  const wall = Math.min(tx, tz);
  if (wall < best) { best = wall; hit = null; }
  return { x: c.x + dx * best, z: c.z + dz * best, hit };
}
