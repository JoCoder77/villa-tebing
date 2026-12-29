// The arcade cabinets and the boxing ring: who is playing, and the clock that runs their games.
import { Maze } from '../public/js/maze.js';
import { Brawl } from '../public/js/brawl.js';
import { Boxing } from '../public/js/boxing.js';
import { CABS } from '../public/js/arcade-list.js';

const GAMES = { maze: Maze, brawl: Brawl, box: Boxing }, STEP = 1 / 60;

export class Arcade {
  constructor(room) {
    this.room = room;
    const ctx = { name: (id) => room.players.get(id)?.name };
    this.cabs = new Map(CABS.map(([id, game]) => [id, new GAMES[game](id, ctx)]));
    this.last = performance.now(); this.acc = 0;
    this.timer = setInterval(() => this.run(), 1000 / 30);
  }
  stop() { clearInterval(this.timer); }
  views() { return [...this.cabs.values()].map((c) => c.view()); }
  of(p) { for (const c of this.cabs.values()) if (c.seats.includes(p.id)) return c; return null; }

  join(p, m) {
    const c = this.cabs.get(m.id);
    if (!c || c.seats.includes(p.id)) return;
    if (!c.seats.includes(null)) return this.room.to(p.ws, { t: 'cab', v: c.view(), refused: true });
    this.leave(p);
    if (!c.sit(p.id, m.slot === 1 ? 1 : 0)) return this.room.to(p.ws, { t: 'cab', v: c.view(), refused: true });
    p.bits = 0;
    this.tell(c);
  }
  leave(p) { const c = this.of(p); if (c) { c.leave(p.id); this.tell(c); } }
  act(p, m) { const c = this.of(p); if (c?.act(p.id, m)) this.tell(c); }
  pad(p, b) {
    if (!Number.isInteger(b) || b < 0 || b > 511) return;
    const press = b & ~(p.bits || 0);
    p.bits = b;
    this.of(p)?.pad(p.id, b, press);
  }

  message(c) { const e = c.ev; c.ev = []; return { t: 'cab', v: c.view(), ...(e.length ? { e } : {}) }; }
  tell(c) { this.room.all(this.message(c)); }

  run() {
    const now = performance.now();
    this.acc = Math.min(0.2, this.acc + (now - this.last) / 1000); this.last = now;
    const n = Math.floor(this.acc / STEP + 1e-6); this.acc -= n * STEP;
    this.tick = (this.tick || 0) + 1;
    const busy = new Set([...this.cabs.values()].flatMap((c) => c.seats));
    for (const c of this.cabs.values()) {
      if (!c.live) continue;
      const ph = c.ph;
      for (let i = 0; i < n; i++) c.step(STEP);
      if (!c.live || c.ph !== ph) { this.tell(c); continue; }
      // People playing get every update. Anyone close enough to watch gets fewer, unless
      // something happened, and none if they have a game of their own on screen.
      const m = this.message(c), s = JSON.stringify(m), show = m.e || this.tick % (c.game === 'box' ? 2 : 3) === 0, at = c.seats.map((id) => this.room.players.get(id)).filter(Boolean), far = c.game === 'box' ? 45 : 11;
      for (const p of this.room.players.values()) if (p.ws.readyState === 1 && p.ws.bufferedAmount < 65536 && (at.includes(p) || (show && !busy.has(p.id) && at.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < far && Math.abs(q.y - p.y) < 3.5)))) p.ws.send(s);
    }
  }
}
