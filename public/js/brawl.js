// Bali Brawl, a one on one street fighting game. Fixed 60 steps a second, no DOM.
// Units are pixels of a 960 x 540 stage; heights are measured up from the floor.
export const PAD = { U: 1, D: 2, L: 4, R: 8, A: 16, B: 32, C: 64, S: 128, X: 256 };
export const STYLES = [
  { id: 'wave', name: 'Wave', about: 'Balanced', spd: 1, dmg: 1, hp: 100, color: '#45d8e8' },
  { id: 'volcano', name: 'Volcano', about: 'Slow, hits hard', spd: 0.86, dmg: 1.2, hp: 115, color: '#ff7a33' },
  { id: 'monsoon', name: 'Monsoon', about: 'Fast and light', spd: 1.2, dmg: 0.86, hp: 92, color: '#a98bff' },
];
export const CAST = [
  { name: 'Wayan', style: 0, look: { hair: 'bun', skin: '#b9794f', topColor: '#ff8264', bottomColor: '#f7ecd9' } },
  { name: 'Made', style: 2, look: { hair: 'long', skin: '#c98d62', topColor: '#7b52c7', bottomColor: '#2b2d42' } },
  { name: 'Nyoman', style: 0, look: { hair: 'afro', skin: '#7a4a2e', topColor: '#f7b733', bottomColor: '#1c5c4c' } },
  { name: 'Ketut', style: 2, look: { hair: 'cornrows', skin: '#8d5a38', topColor: '#e8eef0', bottomColor: '#b3202c' } },
  { name: 'Big Komang', style: 1, look: { hair: 'dreads', skin: '#5b3422', topColor: '#b3202c', bottomColor: '#16181d' } },
];
// start, active and recovery are in steps; y0..y1 is the height the blow covers
export const MOVES = {
  punch: { start: 4, act: 3, rec: 9, reach: 96, y0: 120, y1: 190, dmg: 5, stun: 17, kb: 190 },
  kick: { start: 8, act: 4, rec: 15, reach: 128, y0: 80, y1: 175, dmg: 9, stun: 21, kb: 300 },
  lowp: { start: 4, act: 3, rec: 9, reach: 88, y0: 50, y1: 110, dmg: 4, stun: 15, kb: 170 },
  sweep: { start: 8, act: 4, rec: 19, reach: 128, y0: 0, y1: 45, dmg: 7, stun: 10, kb: 120, low: true, fell: true },
  airp: { start: 4, act: 16, rec: 0, reach: 84, y0: 20, y1: 150, dmg: 7, stun: 19, kb: 200, over: true, air: true },
  airk: { start: 5, act: 16, rec: 0, reach: 104, y0: -10, y1: 110, dmg: 9, stun: 21, kb: 240, over: true, air: true },
  ball: { start: 14, act: 1, rec: 24, special: true },
  rush: { start: 8, act: 16, rec: 19, reach: 84, y0: 40, y1: 170, dmg: 11, stun: 12, kb: 340, fell: true, special: true },
  rise: { start: 4, act: 16, rec: 30, reach: 78, y0: 40, y1: 240, dmg: 12, stun: 12, kb: 200, fell: true, special: true },
  super: { start: 24, act: 1, rec: 34, special: true },
  grab: { start: 4, act: 2, rec: 20, reach: 72, y0: 0, y1: 200, dmg: 12, stun: 10, kb: 260, fell: true, throw: true },
};
const DT = 1 / 60, FLOOR = [70, 890], len = (m) => m.start + m.act + m.rec;

export class Brawl {
  constructor(id, ctx = {}) {
    Object.assign(this, { id, game: 'brawl', ctx, seats: [null, null], pick: [0, 0], wins: [0, 0], ph: 'lobby', tm: 0, solo: true, stage: 0, f: [], shots: [], ev: [], round: 1, clock: 60, winner: null, input: [{ b: 0, p: 0 }, { b: 0, p: 0 }], acc: 0 });
  }
  get live() { return !['lobby', 'over'].includes(this.ph); }
  human(i) { return this.seats[i] !== null; }

  sit(pid) {
    const i = this.seats.indexOf(null);
    if (i < 0) return false;
    this.seats[i] = pid; this.wins = [0, 0];
    this.ev.push(['join', 480, 200]);
    this.ph = 'lobby'; this.f = []; this.stage = 0; this.winner = null; // a new challenger ends any fight against the computer
    return true;
  }
  leave(pid) {
    const i = this.seats.indexOf(pid);
    if (i < 0) return false;
    this.seats[i] = null; this.wins = [0, 0];
    Object.assign(this, { ph: 'lobby', f: [], stage: 0, winner: null });
    return true;
  }
  act(pid, m) {
    const i = this.seats.indexOf(pid);
    if (i < 0 || this.live) return false;
    if (m.a === 'pick' && STYLES[m.v]) { this.pick[i] = m.v; return true; }
    if (m.a !== 'start') return false;
    this.solo = this.seats.includes(null);
    if (this.solo && this.stage >= CAST.length) this.stage = 0;
    this.begin();
    return true;
  }
  begin() {
    if (this.solo) this.pick[this.seats.indexOf(null)] = CAST[this.stage].style;
    this.rounds = [0, 0]; this.round = 1; this.winner = null; this.line();
  }
  line() {
    this.f = [0, 1].map((i) => ({ x: i ? 660 : 300, y: 0, vx: 0, vy: 0, face: i ? -1 : 1, hp: STYLES[this.pick[i]].hp, m: this.f[i]?.m || 0, st: 'idle', t: 0, move: null, hit: false, buf: 0, bt: 0, combo: 0, ai: { t: 0.4, b: 0 } }));
    this.shots = []; this.ph = 'intro'; this.tm = 1.7; this.clock = 60;
  }
  pad(pid, b, p) { const i = this.seats.indexOf(pid); if (i >= 0) { this.input[i].b = b; this.input[i].p |= p; } }

  step(dt) { this.acc += dt; while (this.acc >= DT - 1e-9) { this.acc -= DT; this.tick(); } }

  tick() {
    if (!this.live) return;
    if (this.ph !== 'fight') {
      this.tm -= DT;
      if (this.ph === 'ko') for (const i of [0, 1]) this.body(i, 0, 0);
      if (this.tm > 0) return;
      if (this.ph === 'intro') { this.ph = 'fight'; this.ev.push(['go', 480, 200]); for (const n of this.input) n.p = 0; return; }
      if (this.ph === 'next') { this.begin(); return; }
      const w = this.rounds.findIndex((r) => r >= 2);
      if (w < 0) { this.round++; this.line(); return; }
      this.winner = w; this.wins[w]++; this.ev.push(['win', 480, 200]);
      const me = this.seats.findIndex((s) => s !== null);
      if (this.solo && w === me) { this.stage++; if (this.stage < CAST.length) { this.ph = 'next'; this.tm = 2.6; return; } }
      this.ph = 'over';
      return;
    }
    if (this.stop > 0) { this.stop--; return; } // a beat of stillness when a blow lands
    this.clock -= DT;
    for (const i of [0, 1]) {
      const n = this.human(i) ? this.input[i] : this.think(i);
      this.body(i, n.b, n.p); n.p = 0;
    }
    const [a, b] = this.f, gap = b.x - a.x;
    if (Math.abs(gap) < 58 && Math.abs(a.y - b.y) < 130 && a.st !== 'down' && b.st !== 'down') { const push = (58 - Math.abs(gap)) / 2 * (gap < 0 ? -1 : 1); a.x -= push; b.x += push; }
    for (const q of this.f) q.x = Math.max(FLOOR[0], Math.min(FLOOR[1], q.x));
    this.blows(0); this.blows(1); this.fly();
    const out = this.f.some((q) => q.hp <= 0);
    if (out || this.clock <= 0) {
      const [p, q] = this.f.map((z, i) => z.hp / STYLES[this.pick[i]].hp);
      if (p >= q) this.rounds[0]++; if (q >= p) this.rounds[1]++;
      if (this.rounds[0] >= 2 && this.rounds[1] >= 2) this.rounds[p === q ? (Math.random() * 2) | 0 : p > q ? 1 : 0]--;
      this.ph = 'ko'; this.tm = 2.4; this.ko = out ? (p === q ? 'Double K.O.' : 'K.O.') : 'Time up'; this.shots = []; this.ev.push(['ko', 480, 200]);
      this.f.forEach((z, i) => { if (z.hp <= 0 && z.st !== 'down') { z.st = 'down'; z.t = 0; z.vy = 420; z.vx = -z.face * 260; z.y = Math.max(z.y, 1); } });
    }
  }

  set(q, st, move = null) { q.st = st; q.t = 0; q.move = move; q.hit = false; }

  body(i, b, p) {
    const q = this.f[i], o = this.f[1 - i], S = STYLES[this.pick[i]], over = this.ph === 'ko', M = MOVES[q.move];
    q.t++;
    if (p & (PAD.A | PAD.B | PAD.C)) { q.buf = p; q.bt = 9; } else if (q.bt > 0 && --q.bt === 0) q.buf = 0;
    const fwd = q.face > 0 ? PAD.R : PAD.L, back = q.face > 0 ? PAD.L : PAD.R, ground = q.y <= 0;
    q.back = !!(b & back); q.low = !!(b & PAD.D);
    if (!ground || q.vy > 0) {
      q.vy -= 1900 * DT; q.y += q.vy * DT; q.x += q.vx * DT;
      if (q.y <= 0) { q.y = 0; q.vy = 0; q.vx = 0; if (q.st === 'down') { if (!q.bounced) { q.bounced = true; q.vy = 150; q.y = 0.1; this.ev.push(['thud', q.x, 0]); } } else this.set(q, 'idle'); }
    } else if (['hit', 'guard', 'down'].includes(q.st)) { q.x += q.vx * DT; q.vx *= 0.88; }
    if (q.st === 'down') { if (!over && q.hp > 0 && q.y <= 0 && q.t > 48) { q.bounced = false; this.set(q, 'idle'); q.safe = 22; } return; }
    if (q.safe > 0) q.safe--;
    if (over) { if (q.y <= 0 && q.hp > 0 && this.tm < 1.6) q.st = this.f[1 - i].hp <= 0 || q.hp > o.hp ? 'win' : 'idle'; return; }
    if (q.st === 'hit' || q.st === 'guard') { if (q.t >= q.stun) { this.set(q, 'idle'); o.combo = 0; } else return; }
    const chain = M && q.hit && !M.throw && !M.air && q.t >= M.start + 1, special = q.buf & PAD.C;
    if (M) {
      if (q.move === 'rush' && q.t >= M.start && q.t < M.start + M.act) q.x += q.face * 640 * S.spd * DT * (q.hit ? 0.3 : 1);
      if (q.move === 'rise' && q.t === M.start) { q.vy = 640; q.vx = q.face * 90; q.y = 0.1; }
      if ((q.move === 'ball' || q.move === 'super') && q.t === M.start) { const big = q.move === 'super'; this.shots.push({ o: i, x: q.x + q.face * 70, y: big ? 105 : 135, v: q.face * (big ? 620 : 440), r: big ? 74 : 26, big, hits: big ? 4 : 1, cd: 0 }); this.ev.push([big ? 'super' : 'shoot', q.x + q.face * 60, 130]); }
      const cancel = chain && (special || (q.move === 'punch' && q.buf & PAD.B) || (q.move === 'lowp' && q.buf & PAD.B) || (q.move === 'punch' && q.buf & PAD.A && !q.again));
      if (!cancel) { if (!M.air && q.t >= len(M) && q.y <= 0) this.set(q, 'idle'); else return; } else q.again = q.move === 'punch' && !special;
    } else q.again = false;
    if (q.y > 0) { if (!q.move && q.buf) { this.set(q, 'jump', q.buf & PAD.A ? 'airp' : 'airk'); q.buf = 0; } return; }
    q.face = o.x >= q.x ? 1 : -1;
    if (q.buf) {
      const near = Math.abs(o.x - q.x) < 78 && o.y <= 0 && o.st !== 'down', c = q.buf, busy = this.shots.some((s) => s.o === i);
      let mv;
      if (c & PAD.C) mv = b & PAD.D && q.m >= 100 ? 'super' : b & PAD.U || b & PAD.D ? 'rise' : b & fwd ? 'rush' : busy ? null : 'ball';
      else if (b & PAD.D) mv = c & PAD.A ? 'lowp' : 'sweep';
      else mv = c & PAD.A ? (near && b & fwd && !M ? 'grab' : 'punch') : 'kick';
      q.buf = 0; q.bt = 0;
      if (mv) { if (mv === 'super') q.m = 0; this.set(q, 'move', mv); this.ev.push(['swing', q.x, 130]); return; }
    }
    if (M) { this.set(q, 'idle'); return; }
    if (b & PAD.U) { this.set(q, 'jump'); q.vy = 760; q.y = 0.1; q.vx = ((b & PAD.R ? 1 : 0) - (b & PAD.L ? 1 : 0)) * 250 * S.spd; return; }
    if (b & PAD.D) { if (q.st !== 'crouch') this.set(q, 'crouch'); return; }
    const dir = (b & PAD.R ? 1 : 0) - (b & PAD.L ? 1 : 0), st = dir ? (dir === q.face ? 'walk' : 'back') : 'idle';
    q.x += dir * (dir === q.face ? 235 : 180) * S.spd * DT;
    if (q.st !== st) this.set(q, st);
  }

  // Where a fighter can be hit, as heights.
  tall(q) { return q.st === 'crouch' || ['lowp', 'sweep'].includes(q.move) || (q.st === 'guard' && q.low) ? 125 : 200; }
  blows(i) {
    const q = this.f[i], o = this.f[1 - i], M = MOVES[q.move];
    if (!M || !M.reach || q.hit || q.t < M.start || q.t >= M.start + M.act) return;
    const gap = (o.x - q.x) * q.face;
    if (gap < -24 || gap > M.reach + 22 || q.y + M.y1 < o.y || q.y + M.y0 > o.y + this.tall(o)) return;
    if (M.throw && (o.y > 0 || ['hit', 'guard', 'down'].includes(o.st))) return;
    q.hit = true;
    this.strike(i, M, q.x + q.face * Math.min(gap, M.reach), q.y + (M.y0 + M.y1) / 2);
  }
  strike(i, M, x, y, shot) {
    const q = this.f[i], o = this.f[1 - i];
    if (o.st === 'down' || o.safe > 0 || (o.move === 'rise' && o.t < 9)) return false;
    const free = !o.move && o.y <= 0 && o.st !== 'hit', guard = free && o.back && !M.throw && !(M.low && !o.low) && !(M.over && o.low), k = STYLES[this.pick[i]].dmg;
    const away = shot ? Math.sign(shot.v) : q.face;
    if (guard) {
      if (M.special) o.hp = Math.max(1, o.hp - M.dmg * k * 0.15);
      this.set(o, 'guard'); o.stun = Math.max(8, M.stun - 5); o.vx = away * M.kb * 1.1; o.m = Math.min(100, o.m + 3); this.ev.push(['block', x, y]); this.stop = 3;
      return true;
    }
    const d = M.dmg * k * 0.86 ** q.combo; q.combo++;
    o.hp = Math.max(0, o.hp - d); q.m = Math.min(100, q.m + (shot?.big ? 0 : d * 1.7)); o.m = Math.min(100, o.m + d * 0.9);
    if (M.fell || o.y > 0) { this.set(o, 'down'); o.bounced = false; o.vy = M.throw ? 480 : 380; o.y = Math.max(o.y, 0.1); o.vx = away * (M.kb + 60); q.combo = 0; } else { this.set(o, 'hit'); o.stun = M.stun; o.vx = away * M.kb * 2.2; }
    this.ev.push([d > 7.5 ? 'heavy' : 'hit', x, y, q.combo]); this.stop = d > 7.5 ? 7 : 4;
    return true;
  }
  fly() {
    for (const s of this.shots) {
      s.x += s.v * DT; s.cd--;
      const o = this.f[1 - s.o];
      if (s.cd <= 0 && Math.abs(o.x - s.x) < s.r + 24 && o.y < s.y + s.r && o.y + this.tall(o) > s.y - s.r) {
        if (this.strike(s.o, s.big ? { dmg: 8, stun: 26, kb: 300, special: true, fell: s.hits === 1 } : { dmg: 8, stun: 20, kb: 260, special: true }, s.x, s.y, s)) { s.hits--; s.cd = 9; if (s.big && s.hits) o.vx = Math.sign(s.v) * 420; }
      }
    }
    const [a, b] = this.shots;
    if (a && b && a.o !== b.o && Math.abs(a.x - b.x) < a.r + b.r) { this.ev.push(['clash', (a.x + b.x) / 2, a.y]); if (a.big === b.big) a.hits = b.hits = 0; else (a.big ? b : a).hits = 0; }
    this.shots = this.shots.filter((s) => s.hits > 0 && s.x > -80 && s.x < 1040);
  }

  // The computer presses the same buttons people do.
  think(i) {
    const q = this.f[i], o = this.f[1 - i], ai = q.ai, s = this.skill ?? 0.12 + this.stage * 0.2, d = Math.abs(o.x - q.x), R = Math.random, fwd = o.x > q.x ? PAD.R : PAD.L, back = o.x > q.x ? PAD.L : PAD.R;
    let p = 0;
    ai.t -= DT;
    const threat = (MOVES[o.move]?.reach && o.t < MOVES[o.move].start + 4 && d < MOVES[o.move].reach + 50) || this.shots.some((z) => z.o !== i && (q.x - z.x) * z.v > 0 && Math.abs(z.x - q.x) < 190);
    if (threat && !ai.saw) { ai.saw = true; if (R() < 0.12 + s * 0.75) { ai.t = 0.34; ai.b = back | (MOVES[o.move]?.low || (o.st === 'crouch') ? PAD.D : 0); return { b: ai.b, p: 0 }; } } else if (!threat) ai.saw = false;
    if (ai.t > 0) return { b: ai.b, p: 0 };
    ai.t = (0.62 - s * 0.42) * (0.5 + R()); ai.b = 0;
    const press = (k, b = 0) => { p = k; ai.b = b; ai.t = Math.max(ai.t, 0.16); };
    if (o.st === 'down') ai.b = R() < 0.5 ? back : 0;
    else if (o.y > 40 && d < 190 && R() < s) press(PAD.C, PAD.U);
    else if (q.m >= 100 && d < 420 && R() < s) press(PAD.C, PAD.D);
    else if (d > 330) { const r = R(); if (r < 0.28 + s * 0.2) press(PAD.C); else if (r < 0.36) ai.b = fwd | PAD.U; else ai.b = fwd; }
    else if (d > 135) { const r = R(); if (r < 0.14 + s * 0.2) press(PAD.C, fwd); else if (r < 0.26) press(PAD.C); else if (r < 0.4) { ai.b = fwd | PAD.U; ai.t = 0.1; ai.leap = true; } else if (r < 0.5) ai.b = back; else ai.b = fwd; }
    else { const r = R(); if (r < 0.34) press(PAD.A); else if (r < 0.52) press(PAD.B); else if (r < 0.64) press(PAD.B, PAD.D); else if (r < 0.64 + s * 0.16) press(PAD.A, fwd); else if (r < 0.9) ai.b = back; if (q.hit && R() < s) press(PAD.B); }
    if (q.y > 40 && ai.leap) { p = PAD.B; ai.leap = false; }
    return { b: ai.b, p };
  }

  view() {
    const { id, game, seats, pick, wins, ph, solo, stage, round, rounds, winner, ko } = this, r = Math.round;
    return { id, game, seats, pick, wins, ph, solo, stage, round, rounds, winner, ko, tm: r(this.tm * 100) / 100, clock: Math.max(0, Math.ceil(this.clock)), f: this.f.map((q) => [r(q.x), r(q.y), q.face, q.move || q.st, q.t, r(q.hp * 10) / 10, r(q.m), q.safe > 0 ? 1 : 0]), shots: this.shots.map((s) => [r(s.x), r(s.y), Math.sign(s.v), s.r, s.o]) };
  }
}
