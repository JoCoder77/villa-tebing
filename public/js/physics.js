// Axis-aligned character controller. Knows nothing about rendering or the DOM.
export const RADIUS = 0.27, HEIGHT = 1.65, STEP = 0.45;
const CELL = 4, GRAVITY = 19;

export class World {
  constructor(colliders) {
    this.colliders = colliders;
    this.grid = new Map();
    colliders.forEach((c, i) => {
      for (let gx = Math.floor(c.x0 / CELL); gx <= Math.floor(c.x1 / CELL); gx++)
        for (let gz = Math.floor(c.z0 / CELL); gz <= Math.floor(c.z1 / CELL); gz++) {
          const k = gx * 1000 + gz;
          if (!this.grid.has(k)) this.grid.set(k, []);
          this.grid.get(k).push(i);
        }
    });
  }

  near(x, z, r = RADIUS) {
    const out = [], seen = new Set();
    for (let gx = Math.floor((x - r) / CELL); gx <= Math.floor((x + r) / CELL); gx++)
      for (let gz = Math.floor((z - r) / CELL); gz <= Math.floor((z + r) / CELL); gz++)
        for (const i of this.grid.get(gx * 1000 + gz) || []) if (!seen.has(i)) { seen.add(i); out.push(this.colliders[i]); }
    return out;
  }

  hits(x, y, z, r = RADIUS) {
    return this.near(x, z, r).filter((c) => x + r > c.x0 && x - r < c.x1 && z + r > c.z0 && z - r < c.z1 && y + HEIGHT > c.y0 && y + 0.01 < c.y1);
  }

  free(x, y, z, r) { return this.hits(x, y, z, r).length === 0; }

  // Highest surface under the feet, within `drop` below y.
  ground(x, y, z, drop = 100) {
    let best = -Infinity;
    for (const c of this.near(x, z)) {
      if (x + RADIUS > c.x0 && x - RADIUS < c.x1 && z + RADIUS > c.z0 && z - RADIUS < c.z1 && c.y1 <= y + 0.02 && c.y1 >= y - drop && c.y1 > best) best = c.y1;
    }
    return best;
  }

  slide(p, dx, dz) {
    for (const [ax, d] of [['x', dx], ['z', dz]]) {
      if (!d) continue;
      const before = p[ax];
      p[ax] += d;
      const hits = this.hits(p.x, p.y, p.z);
      if (!hits.length) continue;
      const top = Math.max(...hits.map((c) => c.y1));
      if (top - p.y <= STEP && this.free(p.x, top, p.z)) { p.y = top; continue; }
      // Already overlapping (e.g. after standing up): let the player walk out.
      const was = { ...p, [ax]: before };
      if (!this.free(was.x, was.y, was.z)) {
        const depth = (q) => this.hits(q.x, q.y, q.z).reduce((s, c) => s + Math.max(0, Math.min(q[ax] + RADIUS - c[ax + '0'], c[ax + '1'] - q[ax] + RADIUS)), 0);
        if (depth(p) < depth(was)) continue;
      }
      p[ax] = before;
    }
  }

  // p: {x,y,z,vy,grounded,swim}. move: horizontal velocity. pool: water volume.
  // pool: a volume, or a function (x, z, y) giving the water height there, or null.
  step(p, dt, vx, vz, jump, pool) {
    const wasGrounded = p.grounded;
    this.slide(p, vx * dt, vz * dt);
    const level = typeof pool === 'function' ? pool(p.x, p.z, p.y) : pool && p.x > pool.x0 && p.x < pool.x1 && p.z > pool.z0 && p.z < pool.z1 ? pool.y : null;
    p.swim = level !== null && level !== undefined && p.y < level - 0.85;
    if (jump && (wasGrounded || p.swim)) { p.vy = p.swim ? 6.6 : 6.1; p.grounded = false; }
    if (p.swim && p.vy <= 0) {
      const rest = level - 1.2;
      p.vy = Math.max(-1.5, Math.min(6, (rest - p.y) * 5));
      p.y += p.vy * dt;
      if (p.vy > 0) p.vy = 0;
      const g = this.ground(p.x, p.y + STEP, p.z, STEP + 0.1);
      p.grounded = g > p.y;
      if (p.grounded) p.y = g;
      return p;
    }
    p.vy -= GRAVITY * dt;
    if (wasGrounded && p.vy <= 0) {
      const g = this.ground(p.x, p.y, p.z, STEP);
      if (g > -Infinity) { p.y = g; p.vy = 0; p.grounded = true; return p; }
    }
    let ny = p.y + Math.max(-30, p.vy) * dt;
    p.grounded = false;
    if (p.vy <= 0) {
      const g = this.ground(p.x, p.y, p.z, p.y - ny + 0.001);
      if (g > -Infinity) { ny = g; p.vy = 0; p.grounded = true; }
    } else {
      for (const c of this.hits(p.x, ny, p.z)) if (c.y0 >= p.y + HEIGHT - 0.05) { ny = c.y0 - HEIGHT - 0.001; p.vy = 0; }
    }
    p.y = ny;
    return p;
  }

  // Distance along a ray to the first wall or slab (camera and line of sight).
  ray(o, d, max) {
    let best = max;
    const x0 = Math.min(o.x, o.x + d.x * max), x1 = Math.max(o.x, o.x + d.x * max);
    const y0 = Math.min(o.y, o.y + d.y * max), y1 = Math.max(o.y, o.y + d.y * max);
    const z0 = Math.min(o.z, o.z + d.z * max), z1 = Math.max(o.z, o.z + d.z * max);
    this.blockers ||= this.colliders.filter((c) => c.cam);
    for (const c of this.blockers) {
      if (c.x1 < x0 || c.x0 > x1 || c.y1 < y0 || c.y0 > y1 || c.z1 < z0 || c.z0 > z1) continue;
      let t0 = 0, t1 = best;
      for (const a of ['x', 'y', 'z']) {
        const inv = 1 / (d[a] || 1e-9);
        let n = (c[a + '0'] - o[a]) * inv, f = (c[a + '1'] - o[a]) * inv;
        if (n > f) [n, f] = [f, n];
        t0 = Math.max(t0, n); t1 = Math.min(t1, f);
      }
      if (t0 < t1 && t0 > 0) best = t0;
    }
    return best;
  }
}
