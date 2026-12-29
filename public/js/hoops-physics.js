// How a basketball flies. The server and every browser run exactly the same steps
// from the same throw, so everyone sees the same bounce off the rim.
export const COURT = { x0: 28.6, x1: 47.4, z0: 14, z1: 44, top: 6.5 };
export const RIM = 3.05, R = 0.24, BALL = 0.122;
export const HOOPS = [{ x: 38, z: 16.75, d: 1 }, { x: 38, z: 41.25, d: -1 }]; // d: which way the board faces along z
export const BALLS = [[33, 24], [38, 29], [43, 34]];
const G = 9.81, DT = 1 / 120, WALL = 0.74;

export const freshBall = (x, y, z, v = [0, 0, 0]) => ({ x, y, z, vx: v[0], vy: v[1], vz: v[2], still: false, n: 0, made: null, madeAt: 0, hits: 0, loud: 0 });
export function stepBall(b) {
  b.n++;
  if (b.still) return;
  const was = b.y;
  b.x += b.vx * DT; b.z += b.vz * DT; b.y += b.vy * DT - G * DT * DT / 2; b.vy -= G * DT;
  const reflect = (nx, ny, nz, depth, e) => {
    b.x += nx * depth; b.y += ny * depth; b.z += nz * depth;
    const v = b.vx * nx + b.vy * ny + b.vz * nz;
    if (v < 0) { b.vx -= nx * v * (1 + e); b.vy -= ny * v * (1 + e); b.vz -= nz * v * (1 + e); if (-v > 0.6) { b.hits++; b.loud = -v; } }
  };
  if (b.y < BALL) { reflect(0, 1, 0, BALL - b.y, WALL); b.vx *= 0.985; b.vz *= 0.985; if (b.vy < 0.35) { b.vy = 0; b.y = BALL; b.vx *= 0.992; b.vz *= 0.992; if (b.vx * b.vx + b.vz * b.vz < 0.004) { b.still = true; b.vx = b.vz = 0; } } }
  if (b.x < COURT.x0 + 0.2) reflect(1, 0, 0, COURT.x0 + 0.2 - b.x, 0.5); if (b.x > COURT.x1 - 0.2) reflect(-1, 0, 0, b.x - COURT.x1 + 0.2, 0.5);
  if (b.z < COURT.z0 + 0.2) reflect(0, 0, 1, COURT.z0 + 0.2 - b.z, 0.5); if (b.z > COURT.z1 - 0.2) reflect(0, 0, -1, b.z - COURT.z1 + 0.2, 0.5);
  for (let i = 0; i < 2; i++) {
    const h = HOOPS[i], dx = b.x - h.x, dz = b.z - h.z;
    if (dx * dx + dz * dz > 4) continue;
    // backboard
    const bz = h.z - h.d * (R + 0.17), px = Math.max(-0.9, Math.min(0.9, dx)), py = Math.max(RIM - 0.12, Math.min(RIM + 0.95, b.y)), pz = Math.max(bz - 0.03, Math.min(bz + 0.03, b.z));
    const ex = dx - px, ey = b.y - py, ez = b.z - pz, e2 = ex * ex + ey * ey + ez * ez;
    if (e2 < BALL * BALL && e2 > 1e-9) { const e = Math.sqrt(e2); reflect(ex / e, ey / e, ez / e, BALL - e, 0.55); }
    // rim: the closest point on a ring
    const d = Math.sqrt(dx * dx + dz * dz) || 1e-6, qx = b.x - h.x - dx / d * R, qy = b.y - RIM, qz = b.z - h.z - dz / d * R, q2 = qx * qx + qy * qy + qz * qz, reach = BALL + 0.012;
    if (d > 0.01 && q2 < reach * reach && q2 > 1e-9) { const q = Math.sqrt(q2); reflect(qx / q, qy / q, qz / q, reach - q, 0.42); }
    if (b.made === null && was > RIM && b.y <= RIM && b.vy < 0 && d < R) { b.made = i; b.madeAt = b.n * DT; }
    if (b.made === i && b.y > RIM - 0.45 && b.y < RIM) { b.vx *= 0.93; b.vz *= 0.93; if (d > 0.1) { b.vx -= dx * 0.25; b.vz -= dz * 0.25; } if (b.vy < -2.6) b.vy *= 0.95; } // the net
  }
}
export function advance(b, seconds) { const n = Math.floor(seconds / DT); while (b.n < n && b.n < 1800) { stepBall(b); if (b.still) b.n = n; } return b; }

// The throw that drops the ball through a hoop. miss: 0 is perfect, + is long, - is short.
export function solveShot(x, y, z, hoop, miss = 0, side = 0) {
  const tx = hoop.x - x, tz = hoop.z - z, d = Math.sqrt(tx * tx + tz * tz) || 0.01, apex = (y > RIM ? y : RIM) + 0.75 + d * 0.13;
  const vy = Math.sqrt(2 * G * (apex - y)), t = vy / G + Math.sqrt(2 * (apex - RIM) / G), v = (d + miss) / t;
  return [(tx / d) * v + (-tz / d) * side / t, vy, (tz / d) * v + (tx / d) * side / t];
}
export const shotWorth = (x, z, hoop) => ((x - hoop.x) ** 2 + (z - hoop.z) ** 2 > 6.6 * 6.6 ? 3 : 2);
