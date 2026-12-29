// 8-ball for two players, or four in teams of two (slots 0 and 2 against 1 and 3).
// With one team at the table it is a free practice table.
import { rack, Shot, isFree, round5, HEAD, FOOT, POOL_TABLE } from '../public/js/pool-physics.js';
const group = (n) => (n === 0 || n === 8 ? null : n < 8 ? 'solids' : 'stripes');

export class PoolTable {
  constructor(id) {
    Object.assign(this, { id, game: 'pool', seats: [null, null, null, null], wins: [0, 0], first: 0, seq: 0, order: [0, 0], busyUntil: 0 });
    this.reset();
  }

  reset() {
    Object.assign(this, { balls: rack(), groups: [null, null], turn: this.first, inHand: false, breaking: true, winner: null, how: null, note: null, shot: null, busyUntil: 0 });
  }

  team(t) { return [this.seats[t], this.seats[t + 2]].filter((p) => p !== null); }
  get solo() { return !this.team(0).length || !this.team(1).length; }
  get shooter() {
    const list = this.solo ? this.seats.filter((p) => p !== null) : this.team(this.turn);
    return list.length && this.winner === null ? list[this.order[this.turn] % list.length] : null;
  }

  sit(player) {
    if (this.seats.includes(player)) return false;
    const side = this.team(1).length < this.team(0).length ? 1 : 0, slot = [side, side + 2, 1 - side, 3 - side].find((s) => this.seats[s] === null);
    if (slot === undefined) return false;
    const wasSolo = this.solo;
    this.seats[slot] = player;
    if (wasSolo) { this.wins = [0, 0]; this.first = 0; this.reset(); }
    return true;
  }

  leave(player) {
    const slot = this.seats.indexOf(player);
    if (slot < 0) return false;
    const wasSolo = this.solo;
    this.seats[slot] = null;
    if (this.solo && (!wasSolo || this.seats.every((s) => s === null))) this.reset();
    return true;
  }

  act(player, m) {
    const slot = this.seats.indexOf(player);
    if (slot < 0) return false;
    if (m.a === 'rematch' && (this.winner !== null || this.solo)) { this.first = this.solo ? 0 : 1 - this.first; this.reset(); return true; }
    if (m.a === 'resign' && !this.solo && this.winner === null) return this.win(1 - slot % 2, 'resignation');
    if (this.shooter !== player || Date.now() < this.busyUntil) return false;
    const ok = (v) => typeof v === 'number' && Number.isFinite(v);
    if (m.a === 'place') {
      if (!this.inHand || !ok(m.x) || !ok(m.z) || !isFree(this.balls, m.x, m.z)) return false;
      Object.assign(this.balls[0], { x: round5(m.x), z: round5(m.z) });
      this.shot = null;
      return true;
    }
    if (m.a !== 'shoot' || !ok(m.dx) || !ok(m.dz) || !ok(m.p) || Math.abs(m.dx) > 1.01 || Math.abs(m.dz) > 1.01 || m.dx * m.dx + m.dz * m.dz < 0.5) return false;
    this.shoot({ dx: round5(m.dx), dz: round5(m.dz), p: round5(Math.min(1, Math.max(0, m.p))) });
    return true;
  }

  shoot(cue) {
    const from = this.balls.map((b) => ({ ...b })), sim = new Shot(from, cue), left = (g) => from.filter((b) => !b.in && group(b.n) === g).length;
    this.balls = sim.finish();
    this.shot = { seq: ++this.seq, from, ...cue };
    this.busyUntil = Date.now() + sim.t * 1000 - 250;
    this.judge(sim, left);
  }

  judge(sim, left) {
    const t = this.turn, mine = this.groups[t], potted = sim.potted.filter((n) => n && n !== 8), scratch = sim.potted.includes(0), wasBreak = this.breaking;
    this.breaking = false;
    const cleared = mine !== null && left(mine) === 0;
    let foul = null;
    if (scratch) foul = 'The cue ball went in';
    else if (sim.first === null) foul = 'No ball was hit';
    else if (!this.solo && !wasBreak) {
      if (mine === null ? sim.first === 8 : cleared ? sim.first !== 8 : group(sim.first) !== mine) foul = 'Wrong ball hit first';
    }
    if (scratch) this.spot(0, HEAD);
    this.inHand = foul !== null;
    if (sim.potted.includes(8)) {
      if (this.solo ? this.balls.some((b) => b.n && b.n !== 8 && !b.in) : wasBreak) this.spot(8, FOOT);
      else if (!this.solo) return cleared && !foul ? this.win(t, 'potting the 8 ball') : this.win(1 - t, foul ? 'a foul on the 8 ball' : 'the 8 ball going in early');
    }
    if (this.solo) {
      if (this.balls.every((b) => b.n === 0 || b.in)) { const { shot } = this; this.reset(); this.shot = shot; this.note = 'Table cleared! Racked up again.'; return; }
      this.note = foul ? `${foul}. Place the cue ball anywhere.` : potted.length ? 'Nice pot.' : null;
      return;
    }
    if (mine === null && !wasBreak && !foul && potted.length) { const g = group(potted[0]); this.groups[t] = g; this.groups[1 - t] = g === 'solids' ? 'stripes' : 'solids'; }
    const own = this.groups[t], again = !foul && potted.some((n) => own === null || group(n) === own);
    if (!again) { this.order[t]++; this.turn = 1 - t; }
    this.note = foul ? `${foul}. Ball in hand.` : again ? 'Good shot, go again.' : null;
  }

  spot(n, x) {
    const b = this.balls[n];
    for (let i = 0; i < 80; i++) {
      const xx = round5(x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.02);
      if (isFree(this.balls, xx, 0, n) && Math.abs(xx) < POOL_TABLE.w) { Object.assign(b, { x: xx, z: 0, in: false }); return; }
    }
  }

  win(team, how) { this.winner = team; this.how = how; this.note = null; this.wins[team]++; return true; }

  view() {
    const { id, game, seats, wins, turn, winner, how, note, groups, balls, inHand, shot, solo, shooter } = this;
    return { id, game, seats, wins, turn, winner, how, note, groups, balls, inHand, shot, solo, shooter };
  }
}
