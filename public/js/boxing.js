// Boxing in the backyard ring: jabs, crosses, hooks, uppercuts, a guard, slips,
// stamina, knockdowns and a ten count. Runs on the server; no DOM here.
import { PAD } from './brawl.js';
export const RING = { x: -46, z: 37, y: 1, half: 2.75, deck: 3.7 }; // floor height, room to move, and half the platform
export const BLOWS = { // seconds, metres
  jab: { start: 0.09, act: 0.08, rec: 0.15, reach: 1.2, dmg: 4.5, cost: 5, stun: 0.16 },
  cross: { start: 0.17, act: 0.08, rec: 0.27, reach: 1.27, dmg: 9, cost: 11, stun: 0.28 },
  hookl: { start: 0.2, act: 0.09, rec: 0.3, reach: 1.08, dmg: 11, cost: 14, stun: 0.34 },
  hookr: { start: 0.2, act: 0.09, rec: 0.3, reach: 1.08, dmg: 11, cost: 14, stun: 0.34 },
  upper: { start: 0.25, act: 0.09, rec: 0.42, reach: 1.02, dmg: 15, cost: 19, stun: 0.42, through: 0.5 },
};
export const RIVALS = [{ name: 'Sparring Sam', skill: 0.15 }, { name: 'Contender Putu', skill: 0.5 }, { name: 'Champ Agung', skill: 0.9 }];
const ROUNDS = 3, ROUND = 60, turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export class Boxing {
  constructor(id, ctx = {}) {
    Object.assign(this, { id, game: 'box', ctx, seats: [null, null], wins: [0, 0], ph: 'lobby', tm: 0, clock: ROUND, round: 1, rival: 0, solo: true, winner: null, how: '', count: 0, ev: [], input: [{ b: 0, p: 0 }, { b: 0, p: 0 }] });
    this.f = [this.fresh(0), this.fresh(1)];
  }
  fresh(i) { const s = i ? 1 : -1; return { x: s * 2.2, z: s * 2.2, ry: Math.atan2(-s, -s), hp: 100, en: 100, st: 'guard', t: 0, blow: null, hit: false, downs: 0, pts: 0, mash: 0, rest: 0, counter: 0, ai: { t: 0.5, b: 0 } }; }
  get live() { return !['lobby', 'over'].includes(this.ph); }
  human(i) { return this.seats[i] !== null; }

  sit(pid, slot) {
    const i = this.seats[slot] === null ? slot : this.seats.indexOf(null);
    if (i < 0 || (this.live && !this.solo)) return false;
    this.seats[i] = pid; this.wins = [0, 0];
    this.lobby();
    return true;
  }
  leave(pid) { const i = this.seats.indexOf(pid); if (i < 0) return false; this.seats[i] = null; this.wins = [0, 0]; this.lobby(); return true; }
  lobby() { this.ph = 'lobby'; this.winner = null; this.f = [this.fresh(0), this.fresh(1)]; }
  act(pid, m) {
    if (!this.seats.includes(pid) || this.live) return false;
    if (m.a === 'rival' && RIVALS[m.v]) { this.rival = m.v; return true; }
    if (m.a !== 'start') return false;
    this.solo = this.seats.includes(null);
    Object.assign(this, { f: [this.fresh(0), this.fresh(1)], round: 1, winner: null, ph: 'intro', tm: 2.4, clock: ROUND });
    return true;
  }
  pad(pid, b, p) { const i = this.seats.indexOf(pid); if (i >= 0) { this.input[i].b = b; this.input[i].p |= p; } }
  set(q, st, blow = null) { q.st = st; q.t = 0; q.blow = blow; q.hit = false; }

  step(dt) {
    if (!this.live) return;
    this.tm -= dt;
    if (this.ph === 'intro') { if (this.tm <= 0) { this.ph = 'fight'; this.ev.push(['bell']); for (const n of this.input) n.p = 0; } return; }
    if (this.ph === 'rest') {
      for (const q of this.f) { q.hp = Math.min(100, q.hp + 6 * dt); q.en = Math.min(100, q.en + 40 * dt); }
      if (this.tm <= 0) { this.round++; this.clock = ROUND; this.f = this.f.map((q, i) => ({ ...this.fresh(i), hp: q.hp, downs: q.downs, pts: q.pts })); this.ph = 'intro'; this.tm = 1.8; }
      return;
    }
    if (this.ph === 'count') return this.tenCount(dt);
    this.clock -= dt;
    for (const i of [0, 1]) { const n = this.human(i) ? this.input[i] : this.think(i, dt); this.body(i, n.b, n.p, dt); n.p = 0; }
    const [a, b] = this.f, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1;
    if (d < 0.78) { const k = (0.78 - d) / 2 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; }
    for (const q of this.f) { q.x = Math.max(-RING.half, Math.min(RING.half, q.x)); q.z = Math.max(-RING.half, Math.min(RING.half, q.z)); }
    this.land(0); if (this.ph === 'fight') this.land(1);
    if (this.ph === 'fight' && this.clock <= 0) {
      this.ev.push(['bell']);
      for (const q of this.f) this.set(q, 'guard');
      if (this.round < ROUNDS) { this.ph = 'rest'; this.tm = 4; } else { const [p, q] = this.f.map((z) => z.pts); this.finish(p === q ? (a.hp >= b.hp ? 0 : 1) : p > q ? 0 : 1, 'on points'); }
    }
  }

  body(i, b, p, dt) {
    const q = this.f[i], o = this.f[1 - i], B = BLOWS[q.blow], tired = q.en < 15;
    q.t += dt * (B && tired ? 0.72 : 1); q.rest += dt; q.counter = Math.max(0, q.counter - dt);
    if (q.rest > 0.45) q.en = Math.min(100, q.en + (q.st === 'block' ? 9 : 19) * dt);
    q.ry = turn(q.ry, Math.atan2(o.x - q.x, o.z - q.z), 1 - Math.exp(-dt * (B ? 3 : 10)));
    if (p & (PAD.A | PAD.B | PAD.C | PAD.X)) { q.buf = p; q.bt = 0.16; } else if ((q.bt -= dt) < 0) q.buf = 0;
    const s = Math.sin(q.ry), c = Math.cos(q.ry), side = (b & PAD.R ? 1 : 0) - (b & PAD.L ? 1 : 0), ahead = (b & PAD.U ? 1 : 0) - (b & PAD.D ? 1 : 0);
    const go = (f, r, v) => { q.x += (s * f - c * r) * v * dt; q.z += (c * f + s * r) * v * dt; };
    if (q.st === 'hurt' || q.st === 'dazed') { go(-1, 0, q.push * Math.exp(-q.t * 9)); if (q.t > q.stun) this.set(q, 'guard'); return; }
    if (q.st === 'slip') { go(q.slipF, q.slipR, q.t < 0.26 ? 3.4 : 0.5); if (q.t > 0.4) this.set(q, 'guard'); return; }
    if (B) { go(1, 0, q.t < B.start + B.act ? 0.9 : 0); if (q.t < B.start + B.act + B.rec - (q.hit && q.blow === 'jab' ? 0.07 : 0)) return; this.set(q, 'guard'); }
    if (q.buf) {
      const k = q.buf; q.buf = 0;
      if (k & PAD.X && q.en > 6) { q.slipR = side; q.slipF = side ? 0.15 : ahead > 0 ? 0.6 : -1; q.en -= 8; q.rest = 0; this.set(q, 'slip'); q.dir = side; this.ev.push(['swing', i]); return; }
      const mv = k & PAD.C ? 'upper' : k & PAD.A ? (side ? 'hookl' : 'jab') : k & PAD.B ? (side ? 'hookr' : 'cross') : null;
      if (mv) { q.en = Math.max(0, q.en - BLOWS[mv].cost); q.rest = 0; q.weak = tired; this.set(q, 'blow', mv); this.ev.push(['swing', i]); return; }
    }
    const block = !!(b & PAD.S), v = (block ? 0.55 : 1) * (tired ? 0.8 : 1), st = block ? 'block' : side || ahead ? 'step' : 'guard';
    if (q.st !== st) this.set(q, st);
    const l = Math.hypot(side, ahead) || 1;
    go(ahead / l, side / l, v * (ahead > 0 ? 2.3 : 1.95));
  }

  land(i) {
    const q = this.f[i], o = this.f[1 - i], B = BLOWS[q.blow];
    if (!B || q.hit || q.t < B.start || q.t > B.start + B.act + 0.02) return;
    const dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz), aim = (dx * Math.sin(q.ry) + dz * Math.cos(q.ry)) / (d || 1);
    if (d > B.reach || aim < 0.8) return;
    if (o.st === 'slip' && o.t < 0.32) { if (!o.dodged) { o.counter = 1; this.ev.push(['dodge', 1 - i]); } q.hit = true; return; }
    q.hit = true;
    let dmg = B.dmg * (q.weak ? 0.5 : 1) * (q.counter > 0 ? 1.6 : 1) * (o.blow ? 1.2 : 1);
    if (o.st === 'block') {
      o.en -= dmg * 1.35; o.rest = 0; dmg *= B.through ?? 0.14; o.hp = Math.max(1, o.hp - dmg); q.pts += dmg;
      if (o.en <= 0) { o.en = 0; this.set(o, 'dazed'); o.stun = 0.95; o.push = 1.5; this.ev.push(['break', 1 - i]); } else this.ev.push(['block', 1 - i]);
      return;
    }
    const counter = q.counter > 0;
    q.counter = 0; q.pts += dmg; o.hp -= dmg;
    this.set(o, 'hurt'); o.stun = B.stun; o.push = 1 + dmg * 0.18;
    this.ev.push([counter ? 'counter' : dmg > 8 ? 'heavy' : 'hit', 1 - i, Math.round(dmg)]);
    if (o.hp <= 0) this.floor(1 - i);
  }

  floor(i) {
    const q = this.f[i], o = this.f[1 - i];
    q.hp = 0; q.downs++; q.mash = 0; o.pts += 20; this.set(q, 'down'); this.set(o, 'guard');
    this.ev.push(['down', i]);
    if (q.downs >= 3) return this.finish(1 - i, 'by technical knockout');
    this.ph = 'count'; this.floored = i; this.count = 0; this.tm = 1.5;
    q.need = 10 + q.downs * 8; q.rises = Math.random() < [0, 0.94, 0.7][q.downs] ? 4 + (Math.random() * 5 | 0) : 99;
  }
  tenCount(dt) {
    const i = this.floored, q = this.f[i], o = this.f[1 - i], n = this.input[i];
    q.t += dt;
    const s = i ? 1 : -1, tx = -s * 2.3, tz = -s * 2.3; // the other boxer waits in the far corner
    o.x += (tx - o.x) * dt * 1.4; o.z += (tz - o.z) * dt * 1.4; o.en = Math.min(100, o.en + 14 * dt);
    if (this.human(i)) { if (n.p) q.mash++; n.p = 0; }
    if (this.tm <= 0) { this.count++; this.tm = 0.85; this.ev.push(['count', this.count]); if (this.count >= 10) return this.finish(1 - i, 'by knockout'); }
    if (this.count > 0 && (this.human(i) ? q.mash >= q.need : this.count >= q.rises)) { q.hp = 52 - q.downs * 11; q.en = 70; this.set(q, 'guard'); this.ph = 'intro'; this.tm = 1.1; this.ev.push(['up', i]); }
  }
  finish(w, how) {
    this.ph = 'over'; this.winner = w; this.how = how; this.wins[w]++; this.ev.push(['bell'], ['win', w]);
    this.f[w].st = 'cheer'; this.f[w].blow = null; if (this.f[1 - w].st !== 'down') this.f[1 - w].st = 'guard'; this.f[1 - w].blow = null;
  }

  think(i, dt) {
    const q = this.f[i], o = this.f[1 - i], ai = q.ai, s = this.skill ?? RIVALS[this.rival].skill, R = Math.random, d = Math.hypot(o.x - q.x, o.z - q.z);
    ai.t -= dt;
    let p = 0;
    if (o.blow && !ai.saw) { ai.saw = true; if (d < 1.5 && R() < 0.12 + s * 0.6) { if (R() < 0.25 + s * 0.3 && q.en > 25) { ai.b = R() < 0.5 ? PAD.L : PAD.R; ai.t = 0.36; return { b: ai.b, p: PAD.X }; } ai.b = PAD.S; ai.t = 0.4 + R() * 0.25; return { b: ai.b, p: 0 }; } } else if (!o.blow) ai.saw = false;
    if (q.counter > 0 && d < 1.15 && R() < s * 0.3) { ai.t = 0.2; return { b: 0, p: PAD.B }; }
    if (ai.t > 0) return { b: ai.b, p: 0 };
    ai.t = (0.55 - s * 0.38) * (0.55 + R()); ai.b = 0;
    const strafe = R() < 0.5 ? PAD.L : PAD.R;
    if (q.en < 22) { ai.b = PAD.D | (R() < 0.5 ? strafe : 0); ai.t += 0.3; }
    else if (d > 1.22) ai.b = PAD.U | (R() < 0.35 ? strafe : 0);
    else { const r = R(); if (r < 0.42) p = PAD.A; else if (r < 0.62) p = PAD.B; else if (r < 0.74) { p = R() < 0.5 ? PAD.A : PAD.B; ai.b = strafe; } else if (r < 0.74 + s * 0.12) p = PAD.C; else ai.b = strafe | (R() < 0.4 ? PAD.D : 0); if (p) ai.t = Math.max(0.3 - s * 0.14, ai.t * 0.7); }
    return { b: ai.b, p };
  }

  view() {
    const { id, game, seats, wins, ph, solo, round, winner, how, count, rival, floored } = this, r = (v) => Math.round(v * 100) / 100;
    return { id, game, seats, wins, ph, solo, round, winner, how, count, rival, floored, tm: r(this.tm), clock: Math.max(0, Math.ceil(this.clock)), f: this.f.map((q) => [r(q.x), r(q.z), r(q.ry), q.st === 'blow' ? q.blow : q.st === 'slip' ? (q.dir > 0 ? 'slipr' : q.dir < 0 ? 'slipl' : 'slipb') : q.st, Math.round(q.hp), Math.round(q.en), q.downs, q.st === 'down' && this.ph === 'count' ? Math.min(1, r(q.mash / q.need)) : 0, q.counter > 0 ? 1 : 0]) };
  }
}
