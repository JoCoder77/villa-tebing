// One villa: who is in it, where they sit, the clock, the music and the game tables.
import { Table } from './games.js';
import { PoolTable } from './pool.js';
import { Arcade } from './arcade.js';
import { SKIS } from '../public/js/jetski.js';
import { WEATHER } from '../public/js/weather.js';
import { KARTS } from '../public/js/track.js';
import { BALLS, BALL, COURT, HOOPS, freshBall, advance, shotWorth } from '../public/js/hoops-physics.js';
import { SEA_Y } from '../public/js/waves.js';
import { cleanLook } from '../public/js/looks.js';

export const TABLES = [['chess-1', 'chess'], ['chess-2', 'chess'], ['connect4-1', 'connect4'], ['ttt-1', 'ttt'], ['ttt-terrace', 'ttt'], ['pool-1', 'pool']];
const MAX_PLAYERS = 24, TICK = 1000 / 15, DAY_SECONDS = 15 * 60, MUSIC = 5, FILMS = 4;
const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);
const cleanText = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
let nextId = 1;
// What tends to follow what, when nobody has pinned the weather.
const NEXT = { sunny: ['cloudy', 'cloudy', 'mist', 'sunny'], cloudy: ['sunny', 'sunny', 'rain', 'storm'], mist: ['sunny', 'cloudy'], rain: ['cloudy', 'storm', 'sunny'], storm: ['rain', 'cloudy'] };
const minutes = (a, b) => (a + Math.random() * (b - a)) * 60000;

export class Room {
  constructor(code, onEmpty) {
    this.code = code;
    this.onEmpty = onEmpty;
    this.players = new Map();
    this.sockets = new Set();
    this.tables = new Map(TABLES.map(([id, game]) => [id, game === 'pool' ? new PoolTable(id) : new Table(id, game)]));
    this.seats = new Map(); // seat id -> player id
    this.clock = { hour: 16.6, at: Date.now() };
    this.music = 1;
    this.film = 0;
    this.weather = 'sunny'; this.auto = true; this.weatherUntil = Date.now() + minutes(3, 5); this.nextBolt = 0;
    this.skis = SKIS.map((d) => ({ ...this.moored(d), id: d.id, driver: null, rider: null, idle: 0 }));
    this.karts = KARTS.map((d) => ({ id: d.id, driver: null, at: this.parked(d) }));
    this.laps = []; // best lap per name
    this.race = null;
    this.balls = BALLS.map(([x, z], id) => ({ id, holder: null, p: [x, BALL, z], v: [0, 0, 0], at: Date.now() }));
    this.arcade = new Arcade(this);
    this.timer = setInterval(() => this.tick(), TICK);
  }

  hour() { return (this.clock.hour + (Date.now() - this.clock.at) / 1000 / DAY_SECONDS * 24) % 24; }
  world() { return { hour: this.hour(), day: DAY_SECONDS, music: this.music, film: this.film, weather: this.weather, auto: this.auto, now: Date.now() }; }
  moored(d) { return { at: [d.x, SEA_Y, d.z, d.yaw, 0, 0, 0, 0] }; }
  parked(d) { return [d.x, d.y, d.z, d.yaw, 0, 0, 0, 0]; }
  kartCard(k) { return { id: k.id, driver: k.driver, at: k.at }; }
  ballCard(b) { return { id: b.id, holder: b.holder, p: b.p, v: b.v, ago: Date.now() - b.at }; }
  skiCard(s) { return { id: s.id, driver: s.driver, rider: s.rider, at: s.at }; }

  connect(ws) {
    this.sockets.add(ws);
    ws.on('error', () => {});
    ws.on('message', (data) => {
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (!m || typeof m !== 'object') return;
      // Token bucket: far above what the client sends, low enough to stop floods.
      const now = Date.now();
      ws.tokens = Math.min(80, (ws.tokens ?? 80) + (now - (ws.lastMsg ?? now)) * 0.05);
      ws.lastMsg = now;
      if (ws.tokens < 1) return;
      ws.tokens--;
      if (m.t === 'join') this.join(ws, m);
      else if (ws.player) this.handle(ws.player, m);
    });
    ws.on('close', () => {
      this.sockets.delete(ws);
      if (ws.player) this.drop(ws.player);
      if (!this.sockets.size) { clearInterval(this.timer); this.arcade.stop(); this.onEmpty(); }
    });
    // Lets the join screen show who is already home, at the right time of day.
    this.to(ws, { t: 'hello', world: this.world(), here: [...this.players.values()].map((p) => p.name) });
  }

  join(ws, m) {
    if (ws.player) return;
    if (this.players.size >= MAX_PLAYERS) return this.to(ws, { t: 'full' });
    let name = cleanText(m.name, 18) || 'Guest';
    const taken = new Set([...this.players.values()].map((p) => p.name.toLowerCase()));
    for (let i = 2, base = name.slice(0, 15); taken.has(name.toLowerCase()); i++) name = `${base} ${i}`;
    const p = { id: nextId++, ws, name, look: cleanLook(m.look), x: 0, y: 0, z: 6, r: Math.PI, a: 'idle', seat: null, moved: true };
    ws.player = p;
    this.to(ws, { t: 'welcome', id: p.id, name, world: this.world(), players: [...this.players.values()].map((q) => this.card(q)), tables: [...this.tables.values()].map((t) => t.view()), skis: this.skis.map((s) => this.skiCard(s)), karts: this.karts.map((k) => this.kartCard(k)), laps: this.laps, balls: this.balls.map((b) => this.ballCard(b)), points: this.points(), cabs: this.arcade.views() });
    this.players.set(p.id, p);
    this.all({ t: 'in', p: this.card(p) }, p);
  }

  card(p) { return { id: p.id, name: p.name, look: p.look, x: p.x, y: p.y, z: p.z, r: p.r, a: p.a, seat: p.seat }; }

  drop(p) {
    this.stand(p, true);
    this.arcade.leave(p); this.offSki(p); this.offKart(p); this.dropBall(p);
    this.players.delete(p.id);
    this.all({ t: 'out', id: p.id });
  }

  offKart(p) {
    for (const k of this.karts) if (k.driver === p.id) { k.driver = null; k.at = this.parked(KARTS[k.id]); this.all({ t: 'kart', k: this.kartCard(k) }); }
    if (this.race) { this.race.grid = this.race.grid.filter((id) => id !== p.id || this.race.done.includes(id)); if (this.race.grid.every((id) => this.race.done.includes(id))) this.race = null; }
  }

  // ---------- basketball: the server follows every throw to decide what goes in ----------
  points() { return [...this.players.values()].filter((p) => p.points).sort((a, b) => b.points - a.points).slice(0, 5).map((p) => ({ name: p.name, points: p.points })); }
  whereIs(b) { return advance(freshBall(...b.p, b.v), (Date.now() - b.at) / 1000); }
  setBall(b, p, v) { clearTimeout(b.timer); Object.assign(b, { holder: null, p, v, at: Date.now() }); this.all({ t: 'ball', b: this.ballCard(b) }); }
  dropBall(p) { for (const b of this.balls) if (b.holder === p.id) { const on = p.x > COURT.x0 && p.x < COURT.x1 && p.z > COURT.z0 && p.z < COURT.z1; this.setBall(b, on ? [p.x, 1, p.z] : [BALLS[b.id][0], 1.5, BALLS[b.id][1]], [0, 0, 0]); } }
  throwBall(p, b, from, v) {
    this.setBall(b, from, v);
    const fly = advance(freshBall(...from, v), 14);
    if (fly.made === null) { p.streak = 0; return; }
    b.timer = setTimeout(() => {
      if (!this.players.has(p.id)) return;
      const h = HOOPS[fly.made], worth = shotWorth(p.shotX, p.shotZ, h);
      p.points = (p.points || 0) + worth; p.streak = (p.streak || 0) + 1;
      this.all({ t: 'bucket', id: p.id, hoop: fly.made, worth, streak: p.streak, far: Math.round(Math.hypot(p.shotX - h.x, p.shotZ - h.z) * 10) / 10, points: this.points() });
    }, fly.madeAt * 1000);
  }

  offSki(p) {
    for (const s of this.skis) {
      if (s.driver !== p.id && s.rider !== p.id) continue;
      if (s.driver === p.id) { s.driver = s.rider; s.at[6] = s.at[7] = 0; }
      s.rider = null; s.idle = Date.now();
      this.all({ t: 'ski', s: this.skiCard(s) });
    }
  }

  // Getting up from a chair ends a game played on chairs; pool is only left on purpose.
  stand(p, all = false) {
    if (p.seat !== null) this.seats.delete(p.seat);
    p.seat = null;
    for (const t of this.tables.values()) if ((all || t.game !== 'pool') && t.leave(p.id)) this.all({ t: 'table', v: t.view() });
  }

  handle(p, m) {
    switch (m.t) {
      case 'm': {
        const x = num(m.x, -900, 900), y = num(m.y, -60, 40), z = num(m.z, -900, 130), r = num(m.r, -1000, 1000);
        if (x === null || y === null || z === null || r === null) return;
        Object.assign(p, { x, y, z, r, a: cleanText(m.a, 12) || 'idle', moved: true });
        const ski = this.skis.find((s) => s.driver === p.id);
        if (ski && Array.isArray(m.k) && m.k.length === 8 && m.k.every((v) => num(v, -1000, 1000) === v)) { ski.at = m.k; ski.moved = true; }
        const kart = this.karts.find((s) => s.driver === p.id);
        if (kart && Array.isArray(m.c) && m.c.length === 8 && m.c.every((v) => num(v, -1000, 1000) === v)) { kart.at = m.c; kart.moved = true; }
        return;
      }
      case 'sit': {
        const id = num(m.seat, 0, 999);
        if (!Number.isInteger(id)) return;
        const table = typeof m.table === 'string' ? this.tables.get(m.table) : null, side = m.side === 1 ? 1 : 0;
        if (this.seats.has(id) || (table && table.seats[side] !== null)) return this.to(p.ws, { t: 'seat', id: p.id, seat: null, taken: true });
        this.stand(p, !!table);
        this.arcade.leave(p); this.offSki(p); this.offKart(p); this.dropBall(p);
        this.seats.set(id, p.id);
        p.seat = id;
        this.all({ t: 'seat', id: p.id, seat: id });
        if (table && table.sit(p.id, side)) this.all({ t: 'table', v: table.view() });
        return;
      }
      case 'stand':
        if (p.seat === null) return;
        this.stand(p);
        return this.all({ t: 'seat', id: p.id, seat: null });
      case 'ski': {
        const s = this.skis[num(m.id, 0, 99)];
        if (!s || s.driver === p.id || s.rider === p.id || (s.driver !== null && s.rider !== null)) return this.to(p.ws, { t: 'ski', s: s ? this.skiCard(s) : null, refused: true });
        this.stand(p, true); this.arcade.leave(p); this.offSki(p); this.offKart(p); this.dropBall(p);
        s[s.driver === null ? 'driver' : 'rider'] = p.id;
        return this.all({ t: 'ski', s: this.skiCard(s) });
      }
      case 'unski': return this.offSki(p);
      case 'kart': {
        const k = this.karts[num(m.id, 0, 99)];
        if (!k || k.driver !== null) return this.to(p.ws, { t: 'kart', k: k ? this.kartCard(k) : null, refused: true });
        this.stand(p, true); this.arcade.leave(p); this.offSki(p); this.offKart(p); this.dropBall(p);
        k.driver = p.id;
        return this.all({ t: 'kart', k: this.kartCard(k) });
      }
      case 'unkart': return this.offKart(p);
      case 'race': { // everyone in a kart lines up; first to three laps
        const grid = this.karts.filter((k) => k.driver !== null).map((k) => k.driver), now = Date.now();
        if (!grid.includes(p.id) || (this.race && now - this.race.at < 240000)) return;
        this.race = { at: now + 5500, laps: 3, grid, done: [], count: {} };
        return this.all({ t: 'race', by: p.id, in: 5500, laps: 3, grid });
      }
      case 'lap': {
        const ms = num(m.ms, 0, 600000), now = Date.now();
        if (ms === null || ms < 15000 || !this.karts.some((k) => k.driver === p.id) || now - (p.lastLap || 0) < 14000) return;
        p.lastLap = now;
        const mine = this.laps.find((l) => l.name === p.name), record = !this.laps.length || ms < this.laps[0].ms;
        if (!mine) this.laps.push({ name: p.name, ms }); else if (ms < mine.ms) mine.ms = ms;
        this.laps.sort((a, b) => a.ms - b.ms); this.laps.length = Math.min(this.laps.length, 6);
        this.all({ t: 'laps', laps: this.laps, id: p.id, ms, record });
        const r = this.race;
        if (r && r.grid.includes(p.id) && !r.done.includes(p.id) && now > r.at) {
          r.count[p.id] = (r.count[p.id] || 0) + 1;
          if (r.count[p.id] >= r.laps) { r.done.push(p.id); this.all({ t: 'finish', id: p.id, place: r.done.length, of: r.grid.length, ms: now - r.at }); if (r.done.length === r.grid.length) this.race = null; }
        }
        return;
      }
      case 'grab': {
        const b = this.balls[num(m.id, 0, 9)], now = Date.now();
        if (!b || b.holder === p.id || this.balls.some((o) => o.holder === p.id) || p.seat !== null || this.arcade.of(p)) return;
        if (b.holder !== null) { // a steal: sometimes it comes off
          const o = this.players.get(b.holder);
          if (!o || Math.hypot(o.x - p.x, o.z - p.z) > 2.4 || now - (p.lastSteal || 0) < 1100) return;
          p.lastSteal = now;
          if (Math.random() > 0.45) return this.to(p.ws, { t: 'steal', ok: false });
        } else { const at = this.whereIs(b); if (Math.hypot(at.x - p.x, at.z - p.z) > 3 || at.y > p.y + 3.2) return; }
        clearTimeout(b.timer); b.holder = p.id;
        return this.all({ t: 'ball', b: this.ballCard(b), by: p.id });
      }
      case 'throw': {
        const b = this.balls.find((o) => o.holder === p.id), ok = (a, lo, hi) => Array.isArray(a) && a.length === 3 && a.every((v) => num(v, lo, hi) === v);
        if (!b || !ok(m.p, -100, 130) || !ok(m.v, -20, 20) || Math.hypot(m.p[0] - p.x, m.p[2] - p.z) > 4 || m.p[1] > 4 || m.p[1] < 0) return;
        p.shotX = p.x; p.shotZ = p.z;
        return this.throwBall(p, b, m.p, m.v);
      }
      case 'cab-join': this.stand(p, true); this.offSki(p); this.offKart(p); this.dropBall(p); return this.arcade.join(p, m);
      case 'cab-leave': return this.arcade.leave(p);
      case 'cab-do': return this.arcade.act(p, m);
      case 'pad': return this.arcade.pad(p, m.b);
      case 'join-table': {
        const t = this.tables.get(m.table);
        if (t?.game !== 'pool') return;
        if (t.sit(p.id)) this.all({ t: 'table', v: t.view() });
        return;
      }
      case 'leave-table': {
        const t = this.tables.get(m.table);
        if (t?.game === 'pool' && t.leave(p.id)) this.all({ t: 'table', v: t.view() });
        return;
      }
      case 'aim': {
        const t = this.tables.get(m.table), dx = num(m.dx, -1, 1), dz = num(m.dz, -1, 1);
        if (t?.game === 'pool' && t.shooter === p.id && dx !== null && dz !== null) this.all({ t: 'aim', table: t.id, dx, dz }, p);
        return;
      }
      case 'weather':
        if (Object.hasOwn(WEATHER, m.kind)) this.weather = m.kind;
        if (typeof m.auto === 'boolean') this.auto = m.auto;
        this.weatherUntil = Date.now() + minutes(4, 7);
        this.nextBolt = Date.now() + 5000;
        return this.all({ t: 'world', world: this.world(), by: p.id, what: Object.hasOwn(WEATHER, m.kind) ? 'weather' : 'auto' });
      case 'game': {
        const t = this.tables.get(m.table);
        if (t && t.act(p.id, m)) this.all({ t: 'table', v: t.view() });
        return;
      }
      case 'chat': {
        const text = cleanText(m.text, 160), now = Date.now();
        if (!text || now - (p.lastChat || 0) < 350) return;
        p.lastChat = now;
        return this.all({ t: 'chat', id: p.id, text });
      }
      case 'look':
        p.look = cleanLook(m.look);
        return this.all({ t: 'look', id: p.id, look: p.look }, p);
      case 'note': {
        const n = num(m.n, 0, 24);
        if (Number.isInteger(n)) this.all({ t: 'note', id: p.id, n }, p);
        return;
      }
      case 'time': {
        const h = num(m.hour, 0, 23.99);
        if (h === null) return;
        this.clock = { hour: h, at: Date.now() };
        return this.all({ t: 'world', world: this.world(), by: p.id, what: 'time' });
      }
      case 'music':
        this.music = (this.music + 1) % MUSIC;
        return this.all({ t: 'world', world: this.world(), by: p.id, what: 'music' });
      case 'film':
        this.film = (this.film + 1) % FILMS;
        return this.all({ t: 'world', world: this.world(), by: p.id, what: 'film' });
    }
  }

  tick() {
    const list = [];
    for (const p of this.players.values()) {
      if (!p.moved) continue;
      p.moved = false;
      list.push([p.id, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +p.r.toFixed(2), p.a]);
    }
    const skis = this.skis.filter((s) => s.moved).map((s) => { s.moved = false; return [s.id, ...s.at]; });
    const karts = this.karts.filter((s) => s.moved).map((s) => { s.moved = false; return [s.id, ...s.at]; });
    if (list.length || skis.length || karts.length) this.all({ t: 's', l: list, k: skis, c: karts });
    const now = Date.now();
    for (const b of this.balls) if (b.holder !== null) { const p = this.players.get(b.holder); if (!p || p.x < COURT.x0 - 2.5 || p.x > COURT.x1 + 1 || p.z < COURT.z0 - 1 || p.z > COURT.z1 + 1) p ? this.dropBall(p) : this.setBall(b, [BALLS[b.id][0], 1.5, BALLS[b.id][1]], [0, 0, 0]); }
    // tow abandoned jet skis home
    for (const s of this.skis) if (s.driver === null && s.idle && now - s.idle > 90000) { s.idle = 0; Object.assign(s, this.moored(SKIS[s.id])); this.all({ t: 'ski', s: this.skiCard(s), towed: true }); }
    if (this.auto && now > this.weatherUntil) {
      const o = NEXT[this.weather];
      this.weather = o[(Math.random() * o.length) | 0];
      this.weatherUntil = now + (this.weather === 'storm' ? minutes(2, 3.5) : minutes(3, 6));
      this.nextBolt = now + 9000;
      this.all({ t: 'world', world: this.world(), what: 'weather' });
    }
    if (this.weather === 'storm' && now > this.nextBolt) {
      this.nextBolt = now + 7000 + Math.random() * 11000;
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, d = 260 + Math.random() * 560;
      this.all({ t: 'bolt', x: Math.round(Math.cos(a) * d), z: Math.round(Math.sin(a) * d), seed: 1 + ((Math.random() * 1e9) | 0) });
    }
  }

  to(ws, m) { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }
  all(m, except) {
    const s = JSON.stringify(m);
    for (const p of this.players.values()) if (p !== except && p.ws.readyState === 1) p.ws.send(s);
  }
}
