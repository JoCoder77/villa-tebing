// Rules for the table games. The server is the only referee: clients just send moves.
import { Chess } from 'chess.js';

const lines3 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

const RULES = {
  ttt: {
    fresh: () => ({ cells: Array(9).fill(null) }),
    move(s, side, m) {
      const i = m.cell;
      if (!Number.isInteger(i) || i < 0 || i > 8 || s.cells[i] !== null) return false;
      s.cells[i] = side;
      s.line = lines3.find((l) => l.every((c) => s.cells[c] === side)) || null;
      return s.line ? { winner: side } : s.cells.every((c) => c !== null) ? { winner: 'draw' } : {};
    },
  },
  connect4: { // 7 columns by 6 rows, index = row * 7 + col, row 0 at the bottom
    fresh: () => ({ cells: Array(42).fill(null) }),
    move(s, side, m) {
      const c = m.col;
      if (!Number.isInteger(c) || c < 0 || c > 6) return false;
      let r = 0;
      while (r < 6 && s.cells[r * 7 + c] !== null) r++;
      if (r === 6) return false;
      s.cells[r * 7 + c] = side;
      s.last = r * 7 + c;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const line = [r * 7 + c];
        for (const k of [1, -1]) {
          let rr = r + dr * k, cc = c + dc * k;
          while (rr >= 0 && rr < 6 && cc >= 0 && cc < 7 && s.cells[rr * 7 + cc] === side) { line.push(rr * 7 + cc); rr += dr * k; cc += dc * k; }
        }
        if (line.length >= 4) { s.line = line; return { winner: side }; }
      }
      return s.cells.every((x) => x !== null) ? { winner: 'draw' } : {};
    },
  },
  chess: {
    fresh: () => ({ fen: new Chess().fen(), history: [], last: null, check: false }),
    move(s, side, m) {
      const g = new Chess(s.fen);
      if ((g.turn() === 'w' ? 0 : 1) !== side) return false;
      let mv;
      try {
        mv = g.move({ from: String(m.from), to: String(m.to), promotion: ['q', 'r', 'b', 'n'].includes(m.promotion) ? m.promotion : 'q' });
      } catch { return false; }
      // chess.js only sees one position at a time, so count repeats ourselves.
      const key = (fen) => fen.split(' ').slice(0, 4).join(' ');
      s.seen ||= { [key(new Chess().fen())]: 1 };
      s.fen = g.fen();
      s.seen[key(s.fen)] = (s.seen[key(s.fen)] || 0) + 1;
      s.last = { from: mv.from, to: mv.to };
      s.history.push(mv.san);
      s.check = g.isCheck();
      if (g.isCheckmate()) return { winner: side, how: 'checkmate' };
      if (g.isStalemate()) return { winner: 'draw', how: 'stalemate' };
      if (g.isDraw() || s.seen[key(s.fen)] >= 3) return { winner: 'draw', how: s.seen[key(s.fen)] >= 3 ? 'repetition' : 'draw' };
      return {};
    },
  },
};

export class Table {
  constructor(id, game) {
    Object.assign(this, { id, game, seats: [null, null], wins: [0, 0], first: 0 });
    this.reset();
  }

  reset() {
    this.state = RULES[this.game].fresh();
    this.turn = this.game === 'chess' ? 0 : this.first;
    this.winner = null;
    this.how = null;
  }

  get playing() { return this.seats[0] !== null && this.seats[1] !== null && this.winner === null; }

  sit(player, side) {
    if (this.seats[side] !== null) return false;
    this.seats[side] = player;
    if (this.seats[1 - side] !== null) { this.wins = [0, 0]; this.first = 0; this.reset(); }
    return true;
  }

  leave(player) {
    const side = this.seats.indexOf(player);
    if (side < 0) return false;
    this.seats[side] = null;
    this.reset();
    return true;
  }

  act(player, msg) {
    const side = this.seats.indexOf(player);
    if (side < 0) return false;
    if (msg.a === 'rematch' && this.winner !== null && this.seats[1 - side] !== null) {
      this.first = 1 - this.first;
      this.reset();
      return true;
    }
    if (!this.playing) return false;
    if (msg.a === 'resign') return this.finish(1 - side, 'resignation');
    if (msg.a !== 'move' || this.turn !== side) return false;
    const r = RULES[this.game].move(this.state, side, msg);
    if (!r) return false;
    if (r.winner !== undefined) return this.finish(r.winner, r.how);
    this.turn = 1 - side;
    return true;
  }

  finish(winner, how = null) {
    this.winner = winner;
    this.how = how;
    if (winner !== 'draw') this.wins[winner]++;
    return true;
  }

  view() {
    const { seen, ...state } = this.state;
    return { id: this.id, game: this.game, seats: this.seats, wins: this.wins, turn: this.turn, winner: this.winner, how: this.how, state };
  }
}
