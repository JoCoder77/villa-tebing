// Munch!, the maze game: one muncher, and ghosts that are either friends or the computer.
// Runs on the server; the client only imports the map to draw it. No DOM here.
export const MAP = [
  '###################',
  '#........#........#',
  '#o##.###.#.###.##o#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#....#...#...#....#',
  '####.###.#.###.####',
  '####.#.......#.####',
  '####.#.##-##.#.####',
  '    ...#   #...    ',
  '####.#.#####.#.####',
  '####.#.......#.####',
  '####.#.#####.#.####',
  '#........#........#',
  '#.##.###.#.###.##.#',
  '#o.#...........#.o#',
  '##.#.#.#####.#.#.##',
  '#....#...#...#....#',
  '#.######.#.######.#',
  '#.................#',
  '###################',
];
export const W = 19, H = 21, DIRS = [[0, -1], [-1, 0], [0, 1], [1, 0]]; // up, left, down, right
export const DOTS = []; // [x, y, big]
MAP.forEach((row, y) => [...row].forEach((c, x) => { if ((c === '.' || c === 'o') && !(x === 9 && y === 15)) DOTS.push([x, y, c === 'o']); }));
const dotAt = new Map(DOTS.map(([x, y], i) => [y * W + x, i]));
const wrap = (x) => (x + W) % W;
export const open = (x, y, door = false) => { const c = MAP[y]?.[wrap(x)]; return c !== undefined && c !== '#' && (c !== '-' || door) && (door || !(y === 9 && x > 7 && x < 11)); };
const START = [9, 15], EXIT = [9, 7], HOME = [9, 9], CORNERS = [[17, 1], [1, 1], [17, 19], [1, 19]];

// Steps from every tile to a goal, so ghosts can find the way in and out of their den.
function field(gx, gy) {
  const d = new Map([[gy * W + gx, 0]]), q = [[gx, gy]];
  for (let [x, y] = q[0], i = 0; i < q.length; i++) { [x, y] = q[i]; for (const [dx, dy] of DIRS) { const nx = wrap(x + dx), k = (y + dy) * W + nx; if (open(nx, y + dy, true) && !d.has(k)) { d.set(k, d.get(y * W + x) + 1); q.push([nx, y + dy]); } } }
  return d;
}
const TO_EXIT = field(...EXIT), TO_HOME = field(...HOME);
const downhill = (f, a) => { let best = -1, n = Infinity; DIRS.forEach(([dx, dy], d) => { const v = f.get((a.y + dy) * W + wrap(a.x + dx)); if (v !== undefined && v < n) { n = v; best = d; } }); return best; };
export const reach = (x, y) => TO_EXIT.has(y * W + x);

const LIMIT = 240; // seconds a game with friends can last

export class Maze {
  constructor(id, ctx = {}) {
    Object.assign(this, { id, game: 'maze', ctx, seats: [null, null, null, null], wins: {}, boss: null, ph: 'lobby', tm: 0, best: [], ev: [], acts: [], who: [], solo: true, lvl: 1, lives: 3, sc: 0, winner: null });
    this.dots = new Set(DOTS.keys());
  }
  get live() { return !['lobby', 'over'].includes(this.ph); }
  players() { return this.seats.filter((s) => s !== null); }

  sit(pid) {
    const i = this.seats.indexOf(null);
    if (i < 0) return false;
    this.seats[i] = pid;
    this.boss ??= pid;
    if (this.live && !this.solo) { const g = this.who.findIndex((w, k) => k && w === null); if (g > 0) this.who[g] = pid; } // take over a computer ghost
    return true;
  }
  leave(pid) {
    const i = this.seats.indexOf(pid);
    if (i < 0) return false;
    this.seats[i] = null;
    if (this.boss === pid) this.boss = this.players()[0] ?? null;
    if (this.live && this.who[0] === pid) { this.ph = 'lobby'; this.acts = []; } else this.who = this.who.map((w) => (w === pid ? null : w));
    if (!this.players().length) { this.ph = 'lobby'; this.acts = []; this.wins = {}; }
    return true;
  }
  act(pid, m) {
    if (this.live) return false;
    if (m.a === 'boss') { this.boss = pid; return true; }
    if (m.a !== 'start') return false;
    const list = this.players();
    if (this.ph === 'over' && !this.solo && list.length > 1 && this.who[0] === this.boss) this.boss = list[(list.indexOf(this.boss) + 1) % list.length]; // everyone gets a go
    this.solo = list.length === 1;
    if (!list.includes(this.boss)) this.boss = list[0];
    this.who = [this.boss, ...list.filter((q) => q !== this.boss)];
    const n = this.solo ? 5 : 4;
    while (this.who.length < n) this.who.push(null);
    Object.assign(this, { lvl: 1, lives: 3, sc: 0, winner: null, eaten: 0, left: LIMIT });
    this.dots = new Set(DOTS.keys());
    this.line();
    return true;
  }

  line() { // everyone back to their marks
    this.acts = this.who.map((w, i) => (i === 0 ? { x: START[0], y: START[1], dir: 1, want: 1, f: 0, st: 'go' } : i === 1 ? { x: 9, y: 7, dir: 1, want: 1, f: 0, st: 'go' } : { x: 7 + i - (i > 3 ? 2 : 1), y: 9, dir: 0, want: 0, f: 0, st: 'home', wait: [0, 0, 1.5, 5, 9][i] }));
    Object.assign(this, { ph: 'ready', tm: 2.2, fright: 0, combo: 0, clock: 0, fruit: 0, hold: 0 });
  }

  pad(pid, bits, press) {
    const i = this.who.indexOf(pid), a = this.acts[i];
    if (!a) return;
    const d = [1, 4, 2, 8].findIndex((k) => press & k), held = [1, 4, 2, 8].map((k, n) => (bits & k ? n : -1)).filter((n) => n >= 0);
    if (d >= 0) { a.want = d; a.idle = 0; } else if (held.length === 1) a.want = held[0];
  }

  at(a) { const [dx, dy] = DIRS[a.dir]; return { x: a.x + dx * a.f, y: a.y + dy * a.f }; }

  move(a, dist, choose, arrive) {
    for (let guard = 0; dist > 1e-9 && guard < 12; guard++) {
      if (a.f === 0) { const d = choose(); if (d < 0) return; a.dir = d; }
      const s = Math.min(dist, 1 - a.f);
      a.f += s; dist -= s;
      if (a.f > 1 - 1e-9) { a.x = wrap(a.x + DIRS[a.dir][0]); a.y += DIRS[a.dir][1]; a.f = 0; if (arrive?.()) return; }
    }
  }
  steer(a) { // people: turn when you can, carry on when you cannot
    const can = (d) => open(a.x + DIRS[d][0], a.y + DIRS[d][1]);
    return can(a.want) ? a.want : can(a.dir) ? a.dir : -1;
  }
  turnBack(a) { if (a.f > 0 && a.want === (a.dir + 2) % 4) { a.x = wrap(a.x + DIRS[a.dir][0]); a.y += DIRS[a.dir][1]; a.dir = a.want; a.f = 1 - a.f; } }

  hunt(g, i) { // computer ghosts each have their own idea of where to go
    const ways = [0, 1, 2, 3].filter((d) => open(g.x + DIRS[d][0], g.y + DIRS[d][1]));
    const on = ways.length > 1 ? ways.filter((d) => d !== (g.dir + 2) % 4) : ways;
    if (on.length === 1) return on[0];
    if (this.fright > 0 || Math.random() < Math.max(0.03, 0.2 - this.lvl * 0.03)) return on[(Math.random() * on.length) | 0];
    const m = this.acts[0], [mx, my] = DIRS[m.dir], c = this.clock % 25;
    let t = [m.x, m.y];
    if (c < (this.clock < 25 ? 5 : 3)) t = CORNERS[(i - 1) % 4];
    else if (i === 2) t = [m.x + mx * 4, m.y + my * 4];
    else if (i === 3) { const r = this.acts[1]; t = [2 * (m.x + mx * 2) - r.x, 2 * (m.y + my * 2) - r.y]; }
    else if (i === 4 && Math.hypot(m.x - g.x, m.y - g.y) < 6) t = CORNERS[3];
    return on.reduce((b, d) => { const q = (g.x + DIRS[d][0] - t[0]) ** 2 + (g.y + DIRS[d][1] - t[1]) ** 2; return q < b[1] ? [d, q] : b; }, [on[0], Infinity])[0];
  }

  step(dt) {
    if (!this.live) return;
    if (this.ph !== 'play') {
      this.tm -= dt;
      if (this.tm > 0) return;
      if (this.ph === 'ready') this.ph = 'play';
      else if (this.ph === 'dying') { if (this.lives <= 0) this.finish(false); else this.line(); }
      else if (this.ph === 'clear') { if (!this.solo) return this.finish(true); this.lvl++; this.dots = new Set(DOTS.keys()); this.eaten = 0; this.line(); }
      return;
    }
    if (this.hold > 0) { this.hold -= dt; return; }
    this.clock += dt;
    if (!this.solo && (this.left -= dt) <= 0) return this.finish(false);
    this.fright = Math.max(0, this.fright - dt);
    if (this.fruit > 0) this.fruit = Math.max(0, this.fruit - dt);
    const [m, ...ghosts] = this.acts, fast = this.solo ? Math.min(1.6, this.lvl * 0.2) : 0.3;
    this.turnBack(m);
    this.move(m, dt * (7.3 + fast), () => this.steer(m), () => this.eat(m));
    if (this.ph !== 'play') return;
    ghosts.forEach((g, k) => {
      const i = k + 1, person = this.who[i] !== null, human = person && !(g.idle > 2), slow = g.y === 9 && (g.x < 4 || g.x > 14);
      if (g.st === 'home') { g.wait -= dt; if (g.wait <= 0) g.st = 'leave'; return; }
      if (g.st === 'eyes') return this.move(g, dt * 15, () => downhill(TO_HOME, g), () => { if (g.x === HOME[0] && g.y === HOME[1]) { g.st = 'home'; g.wait = this.solo ? 0.8 : 1.6; g.scared = false; return true; } });
      if (g.st === 'leave') return this.move(g, dt * 4.5, () => downhill(TO_EXIT, g), () => { if (g.x === EXIT[0] && g.y === EXIT[1]) { g.st = 'go'; g.dir = Math.random() < 0.5 ? 1 : 3; return true; } });
      if (human) { this.turnBack(g); g.idle = g.f === 0 && this.steer(g) < 0 ? (g.idle || 0) + dt : 0; } // parked too long and it wanders off by itself
      const v = g.scared && this.fright > 0 ? 4.3 : slow ? 4.4 : (human ? 7 : 6.3 + (this.solo ? Math.min(2, this.lvl * 0.3) : 0.4));
      this.move(g, dt * v, () => (human ? this.steer(g) : this.hunt(g, i)));
    });
    const p = this.at(m);
    for (const g of ghosts) {
      if (g.st !== 'go') continue;
      const q = this.at(g);
      if (Math.hypot(p.x - q.x, p.y - q.y) > 0.62) continue;
      if (g.scared && this.fright > 0) { const v = 200 * 2 ** this.combo++; this.sc += v; g.st = 'eyes'; g.scared = false; this.hold = 0.35; this.ev.push(['ghost', q.x, q.y, v]); } else { this.lives--; this.ph = 'dying'; this.tm = 1.6; this.ev.push(['die', p.x, p.y]); return; }
    }
  }

  eat(m) {
    const i = dotAt.get(m.y * W + m.x);
    if (this.fruit > 0 && m.x === 9 && m.y === 11) { this.fruit = 0; this.sc += 500; this.ev.push(['fruit', 9, 11, 500]); }
    if (i === undefined || !this.dots.has(i)) return false;
    this.dots.delete(i); this.eaten++;
    if (this.eaten === 55 || this.eaten === 115) this.fruit = 9;
    if (DOTS[i][2]) {
      this.sc += 50; this.fright = this.solo ? Math.max(2, 7 - this.lvl * 0.7) : 5.5; this.combo = 0; this.ev.push(['big', m.x, m.y]);
      this.acts.forEach((g, k) => { if (k && g.st !== 'eyes') { g.scared = true; if (this.who[k] === null && g.st === 'go' && g.f > 0) { g.want = (g.dir + 2) % 4; this.turnBack(g); } } });
    } else { this.sc += 10; this.ev.push(['dot', m.x, m.y]); }
    if (!this.dots.size) { this.ph = 'clear'; this.tm = 1.8; this.ev.push(['clear', m.x, m.y]); return true; }
    return false;
  }

  finish(cleared) {
    this.ph = 'over';
    if (this.solo) {
      const name = this.ctx.name?.(this.who[0]) || 'Guest', old = this.best.find((b) => b.name === name);
      if (!old) this.best.push({ name, sc: this.sc }); else old.sc = Math.max(old.sc, this.sc);
      this.best.sort((a, b) => b.sc - a.sc); this.best.length = Math.min(5, this.best.length);
      this.winner = null;
    } else {
      this.winner = cleared ? 'muncher' : 'ghosts';
      for (const [i, w] of this.who.entries()) if (w !== null && (i === 0) === cleared) this.wins[w] = (this.wins[w] || 0) + 1;
    }
    this.ev.push([this.solo ? 'over' : 'win', 9, 9]);
  }

  view() {
    let bits = '';
    for (let i = 0; i < DOTS.length; i += 4) { let n = 0; for (let k = 0; k < 4; k++) if (this.dots.has(i + k)) n |= 1 << k; bits += n.toString(16); }
    const { id, game, seats, wins, boss, ph, best, who, solo, lvl, lives, sc, winner } = this, r = (v) => Math.round(v * 100) / 100;
    return { id, game, seats, wins, boss, ph, tm: r(this.tm), best, who, solo, lvl, lives, sc, winner, left: solo ? null : Math.max(0, Math.ceil(this.left ?? LIMIT)), d: bits, fr: r(this.fright || 0), fruit: this.fruit > 0, a: this.acts.map((a) => { const p = this.at(a); return [r(p.x), r(p.y), a.dir, a.st === 'eyes' ? 2 : a.scared && this.fright > 0 ? 1 : 0]; }) };
  }
}
