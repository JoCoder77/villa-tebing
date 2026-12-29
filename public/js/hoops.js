// Playing basketball: dribble, time your shot, dunk, pass, steal.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { BALLS, BALL, HOOPS, RIM, COURT, freshBall, advance, solveShot } from './hoops-physics.js';

const SWEET = 0.72, FILL = 0.95; // where on the meter to let go, and seconds to fill it
export class Hoops {
  constructor(scene, materials, { self, cam, send, sound, near, personAt, meter, others }) {
    Object.assign(this, { self, cam, send, sound, near, personAt, meter, others });
    const b = new Builder(3);
    b.ball(0, 0, 0, BALL, '#e2742a', { detail: 2, vary: 0.03 });
    for (const [rx, ry] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]]) b.torus(0, 0, 0, BALL * 0.985, 0.006, '#2a1a12', { rx, ry, seg: 18 });
    this.items = BALLS.map(([x, z], id) => { const m = new THREE.Mesh(b.geometry('solid'), materials.solid); m.castShadow = true; scene.add(m); return { id, m, holder: null, sim: freshBall(x, BALL, z), t0: performance.now(), hits: 0, thrown: 0 }; });
    this.held = null; this.charge = null; this.dunk = null; this.after = 0; this.t = 0;
  }

  set(c, me) {
    const b = this.items[c.id];
    if (b.pending && c.holder === null) { b.pending = false; return; } // our own throw, already flying here
    b.pending = false; b.holder = c.holder;
    if (c.holder === null) { b.sim = freshBall(...c.p, c.v); b.t0 = performance.now() - c.ago; b.hits = 0; b.scored = c.ago > 300; advance(b.sim, c.ago / 1000); b.hits = b.sim.hits; }
    if (c.holder === me) { this.held = b; this.caught = performance.now(); this.self.emote = null; } else if (this.held === b) { this.held = null; this.cancel(); }
  }
  reset() { this.held = null; this.cancel(); this.dunk = null; for (const b of this.items) b.pending = false; }
  cancel() { this.charge = null; this.meter.hidden = true; }

  hoopAhead() {
    const s = this.self, fx = Math.sin(this.cam.yaw), fz = Math.cos(this.cam.yaw);
    let best = null, score = -0.25;
    for (const h of HOOPS) { const dx = h.x - s.x, dz = h.z - s.z, d = Math.hypot(dx, dz), a = (dx * fx + dz * fz) / (d || 1) + (d < 3 ? 1 : 0); if (a > score) { score = a; best = { h, d }; } }
    return best;
  }

  press() {
    if (!this.held || this.charge || this.dunk) return;
    const a = this.hoopAhead(), s = this.self;
    if (!a) return this.pass();
    if (a.d < 2.9) { this.dunk = { h: a.h, t: 0, x: s.x, y: s.y, z: s.z, done: false }; s.ry = Math.atan2(a.h.x - s.x, a.h.z - s.z); return; }
    this.charge = { h: a.h, d: a.d, t: 0, wide: 0.075 - 0.03 * Math.min(1, a.d / 14) };
    s.ry = Math.atan2(a.h.x - s.x, a.h.z - s.z);
    const z = this.meter.firstElementChild; z.style.bottom = `${(SWEET - this.charge.wide) * 100}%`; z.style.height = `${this.charge.wide * 200}%`;
    this.meter.hidden = false; this.meter.className = '';
  }

  release() {
    const c = this.charge, s = this.self;
    if (!c) return;
    const at = Math.min(1, c.t / FILL), off = at - SWEET, over = Math.max(0, Math.abs(off) - c.wide), miss = Math.sign(off) * over * 5.5, side = over ? (Math.random() - 0.5) * Math.min(1, over * 5) : 0;
    this.charge = null; this.meter.className = over ? 'off' : 'good';
    clearTimeout(this.hide); this.hide = setTimeout(() => { if (!this.charge) this.meter.hidden = true; }, 500);
    const p = [s.x + Math.sin(s.ry) * 0.2, s.y + 2.12, s.z + Math.cos(s.ry) * 0.2];
    this.fling(p, solveShot(...p, c.h, miss, side));
    this.after = 0.5; if (s.grounded) { s.vy = 2.6; s.grounded = false; }
    return over;
  }

  // Throw to whoever is in front, or just ahead.
  pass() {
    if (performance.now() - this.caught < 450) return; // E pressed just as the ball arrived
    const s = this.self, fx = Math.sin(this.cam.yaw), fz = Math.cos(this.cam.yaw), p = [s.x + fx * 0.3, s.y + 1.3, s.z + fz * 0.3];
    let v = [fx * 7, 2.2, fz * 7], best = 0.75;
    for (const q of this.others()) { const dx = q.px - p[0], dz = q.pz - p[2], d = Math.hypot(dx, dz), a = (dx * fx + dz * fz) / (d || 1); if (d < 18 && a > best) { best = a; const t = Math.max(0.25, d / 10); v = [dx / t, (q.py + 1.2 - p[1]) / t + 4.905 * t, dz / t]; } }
    s.ry = this.cam.yaw; this.fling(p, v); this.after = 0.3;
  }

  fling(p, v) {
    const b = this.held, r = (a) => a.map((n) => Math.round(n * 1e4) / 1e4);
    if (!b) return;
    p = r(p); v = r(v); this.held = null; this.cancel();
    Object.assign(b, { holder: null, sim: freshBall(...p, v), t0: performance.now(), hits: 0, scored: false, pending: true, thrown: performance.now() });
    this.send('throw', { p, v });
  }

  // Moves us through a dunk. Returns the pose while something is going on.
  act(dt) {
    const s = this.self, d = this.dunk;
    this.after = Math.max(0, this.after - dt);
    if (d) {
      d.t += dt;
      const k = Math.min(1, d.t / 0.45), e = k * k * (3 - 2 * k), tz = d.h.z + d.h.d * 0.42;
      Object.assign(s, { x: d.x + (d.h.x - d.x) * e, z: d.z + (tz - d.z) * e, y: d.y + 1.18 * Math.sin(k * Math.PI / 2) ** 0.8, vy: 0, grounded: false, ry: d.h.d > 0 ? Math.PI : 0 });
      if (k === 1 && !d.done) { d.done = true; this.fling([d.h.x, RIM + 0.25, d.h.z], [0, -4, 0]); this.sound.clang(1); }
      if (d.t > 0.85) { this.dunk = null; s.vy = 0; }
      return 'dunk';
    }
    if (this.charge) { this.charge.t += dt; const f = Math.min(1, this.charge.t / FILL); this.meter.lastElementChild.style.height = `${f * 100}%`; if (this.charge.t > 1.6) this.release(); return 'shoot'; }
    return this.after ? 'release' : null;
  }

  update(dt, me) {
    this.t += dt;
    const now = performance.now();
    for (const b of this.items) {
      if (b.holder === null) {
        const q = advance(b.sim, (now - b.t0) / 1000), near = this.near(q.x, q.y, q.z);
        if (q.hits !== b.hits) { if (q.y > 2.4) this.sound.clang(near * 0.8); else this.sound.bounce(q.loud, near); b.hits = q.hits; }
        if (q.made !== null && !b.scored) { b.scored = true; this.sound.swish(near); }
        b.m.position.set(q.x, q.y, q.z); if (!q.still) { b.m.rotation.x += q.vz * dt * 3; b.m.rotation.z -= q.vx * dt * 3; }
        if (!this.held && b.holder === null && now - b.thrown > 900 && !q.still && q.y < this.self.y + 2 && Math.hypot(q.x - this.self.x, q.z - this.self.z) < 0.85 && this.free() && now > (this.askAt || 0)) { this.askAt = now + 400; this.send('grab', { id: b.id }); }
        continue;
      }
      const p = this.personAt(b.holder);
      if (!p) continue;
      const f = Math.sin(p.r), g = Math.cos(p.r), put = (ahead, right, y) => b.m.position.set(p.x + f * ahead - g * right, p.y + y, p.z + g * ahead + f * right);
      if (p.a === 'shoot') put(0.2, 0.03, 1.98); else if (p.a === 'dunk') put(0.25, 0.2, 2.1); else {
        const w = p.a === 'drive' ? 11.5 : 9.5, c = Math.abs(Math.cos(this.t * w / 2)), y = BALL + 0.78 * c;
        put(p.a === 'drive' ? 0.55 : 0.42, 0.3, y); b.m.rotation.x += dt * 5;
        if (c < 0.2 && !b.low) this.sound.bounce(4, this.near(p.x, p.y, p.z)); b.low = c < 0.2;
      }
    }
  }
  free() { const s = this.self; return !s.seat && !s.ski && !s.kart && s.x > COURT.x0 && s.x < COURT.x1 && s.z > COURT.z0 && s.z < COURT.z1; }
}
