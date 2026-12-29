// The board panel you play on, plus the matching pieces standing on the 3D tables.
import * as THREE from 'three';
import { Chess } from 'chess.js';
import { Builder } from './builder.js';
import { C } from './furniture.js';

const TEAL = '#45b8ae', CORAL = '#ff8264';
export const GAME_NAMES = { chess: 'Chess', ttt: 'Tic tac toe', connect4: 'Connect 4' };
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

function piece(b, type, x, z, color, flip) {
  b.at(x, 0, z, flip ? Math.PI : 0, () => {
    const c = (y, r0, r1, h) => b.cyl(0, y, 0, r0, r1, h, color, { seg: 8, vary: 0.02 });
    c(0, 0.036, 0.033, 0.014);
    const h = { p: 0.045, r: 0.06, n: 0.05, b: 0.075, q: 0.1, k: 0.105 }[type];
    c(0.014, 0.026, 0.015, h);
    const y = 0.014 + h;
    if (type === 'p') b.ball(0, y + 0.014, 0, 0.02, color, { vary: 0.02 });
    if (type === 'r') { c(y, 0.026, 0.028, 0.025); for (let i = 0; i < 4; i++) b.box(Math.cos(i * 1.57) * 0.02, y + 0.025, Math.sin(i * 1.57) * 0.02, 0.013, 0.012, 0.013, color); }
    if (type === 'n') b.box(0, y - 0.005, 0, 0.026, 0.05, 0.034, color, { rx: 0.25 }).box(0, y + 0.024, -0.02, 0.022, 0.024, 0.045, color, { rx: -0.35 }).box(0, y + 0.045, 0.006, 0.018, 0.016, 0.01, color);
    if (type === 'b') b.ball(0, y + 0.016, 0, 0.021, color, { sy: 1.5, vary: 0.02 }).ball(0, y + 0.052, 0, 0.007, color, { detail: 0 });
    if (type === 'q') { c(y, 0.017, 0.03, 0.026); b.ball(0, y + 0.034, 0, 0.014, color); }
    if (type === 'k') { c(y, 0.018, 0.026, 0.026); b.box(0, y + 0.026, 0, 0.009, 0.036, 0.009, color).box(0, y + 0.04, 0, 0.027, 0.009, 0.009, color); }
  });
}

function drawBoard(b, game, state) {
  if (game === 'chess') {
    b.box(0, 0, 0, 0.98, 0.022, 0.98, C.dark);
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) b.box((f - 3.5) * 0.112, 0.022, (3.5 - r) * 0.112, 0.112, 0.004, 0.112, (r + f) % 2 ? '#e7d3ac' : '#557a63', { vary: 0.01 });
    const rows = (state?.fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR').split(' ')[0].split('/');
    b.at(0, 0.026, 0, 0, () => rows.forEach((row, i) => { let f = 0; for (const ch of row) { if (+ch) f += +ch; else { const w = ch < 'a'; piece(b, ch.toLowerCase(), (f - 3.5) * 0.112, (i - 3.5) * 0.112, w ? '#f6ead2' : '#33272a', !w); f++; } } }));
  }
  if (game === 'ttt') {
    b.box(0, 0, 0, 0.8, 0.025, 0.8, C.pale);
    for (const s of [-1, 1]) b.box(s * 0.125, 0.025, 0, 0.018, 0.012, 0.72, C.dark).box(0, 0.025, s * 0.125, 0.72, 0.012, 0.018, C.dark);
    state?.cells.forEach((v, i) => {
      if (v === null) return;
      const x = (i % 3 - 1) * 0.25, z = (((i / 3) | 0) - 1) * 0.25, up = state.line?.includes(i) ? 0.05 : 0;
      if (v === 0) for (const k of [1, -1]) b.box(x, 0.026 + up, z, 0.2, 0.034, 0.042, C.teal, { ry: k * Math.PI / 4 });
      else b.torus(x, 0.045 + up, z, 0.07, 0.022, C.coral, { seg: 14 });
    });
  }
  if (game === 'connect4') {
    const s = 0.115, W = 7 * s, H = 6 * s;
    for (let i = 0; i <= 7; i++) b.box(-W / 2 + i * s, 0.04, 0, 0.022, H + 0.02, 0.05, C.navy);
    for (let i = 0; i <= 6; i++) b.box(0, 0.04 + i * s - 0.008, 0, W, 0.018, 0.045, C.navy);
    for (const k of [-1, 1]) b.box(k * (W / 2 + 0.02), 0, 0, 0.035, H + 0.09, 0.26, C.navy);
    state?.cells.forEach((v, i) => { if (v !== null) b.cyl((i % 7 - 3) * s, 0.04 + (((i / 7) | 0) + 0.5) * s - 0.013, 0, 0.049, 0.049, 0.026, v ? C.coral : C.teal, { seg: 12, rx: Math.PI / 2, mat: state.line?.includes(i) ? 'glow' : 'solid', vary: 0 }); });
  }
}

export class Tables {
  constructor(scene, all, materials) {
    const defs = all.filter((t) => t.game !== 'pool'); // pool has its own view
    this.materials = materials;
    this.views = new Map();
    this.groups = new Map(defs.map((t) => {
      const g = new THREE.Group();
      g.position.set(t.x, t.y, t.z); g.rotation.y = t.ry;
      scene.add(g);
      return [t.id, { g, game: t.game }];
    }));
    for (const id of this.groups.keys()) this.draw(id, null);
  }

  set(view) { this.views.set(view.id, view); this.draw(view.id, view.state); }

  draw(id, state) {
    const { g, game } = this.groups.get(id);
    for (const m of [...g.children]) { m.geometry.dispose(); g.remove(m); }
    const b = new Builder(3);
    drawBoard(b, game, state);
    for (const mat of b.buckets.keys()) {
      const m = new THREE.Mesh(b.geometry(mat), this.materials[mat]);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
  }
}

export class GamePanel {
  constructor(root, { nameOf, send, leave, sound }) { Object.assign(this, { root, nameOf, send, leave, sound }); this.view = null; }

  get open() { return !this.root.hidden; }

  show(view, me) {
    const before = this.view;
    if (!before || before.id !== view.id) { this.picked = null; this.promo = null; }
    if (before && before.id === view.id && this.open) {
      const moved = JSON.stringify(before.state) !== JSON.stringify(view.state);
      if (moved) this.picked = this.promo = null;
      if (view.winner !== null && before.winner === null) this.sound.click(view.winner === 'draw' ? 'tap' : 'win');
      else if (moved) this.sound.click();
    }
    this.view = view; this.me = me;
    this.side = view.seats.indexOf(me);
    this.root.hidden = false;
    document.body.classList.add('playing');
    this.render();
  }

  hide() { this.root.hidden = true; this.view = null; document.body.classList.remove('playing'); }

  render() {
    const v = this.view, mine = this.side >= 0, full = v.seats[0] !== null && v.seats[1] !== null, live = full && v.winner === null;
    const myTurn = live && v.turn === this.side, marks = { chess: ['White', 'Black'], ttt: ['Crosses', 'Noughts'], connect4: ['Teal', 'Coral'] }[v.game];
    const name = (s) => (v.seats[s] === null ? 'Empty seat' : v.seats[s] === this.me ? 'You' : this.nameOf(v.seats[s]));
    let status;
    if (v.winner === 'draw') status = `It's a draw${v.how && v.how !== 'draw' ? ` by ${v.how}` : ''}.`;
    else if (v.winner !== null) status = `${name(v.winner)} ${v.seats[v.winner] === this.me ? 'win' : 'wins'}${v.how ? ` by ${v.how}` : ''}!`;
    else if (!full) status = mine ? 'Waiting for a friend to take the other seat.' : 'Waiting for players.';
    else status = `${myTurn ? 'Your move' : `${name(v.turn)} to move`}${v.state.check ? ', check!' : '.'}`;

    const sides = el('div', { className: 'sides' });
    for (const s of [0, 1]) sides.append(el('div', { className: `side${live && v.turn === s ? ' turn' : ''}` }, el('span', { textContent: name(s) }), el('small', { textContent: marks[s], className: v.game === 'chess' ? '' : `s${s}` }), el('b', { textContent: v.wins[s] })));
    const actions = el('div', { className: 'actions' });
    if (mine && v.winner !== null && full) actions.append(el('button', { className: 'primary', textContent: 'Rematch', onclick: () => this.send('game', { table: v.id, a: 'rematch' }) }));
    if (mine && live) actions.append(el('button', { className: 'ghost', textContent: 'Resign', onclick: () => this.send('game', { table: v.id, a: 'resign' }) }));
    actions.append(el('button', { className: 'ghost', textContent: mine ? 'Leave table' : 'Stop watching', onclick: () => this.leave(mine) }));
    const board = this[v.game](v, myTurn);
    this.root.replaceChildren(el('h2', { textContent: GAME_NAMES[v.game] }), sides, board, el('p', { id: 'status', role: 'status', textContent: status }), actions);
  }

  move(data) { this.send('game', { table: this.view.id, a: 'move', ...data }); }

  ttt(v, my) {
    const g = el('div', { className: 'ttt' });
    v.state.cells.forEach((c, i) => {
      const btn = el('button', { disabled: !my || c !== null, className: v.state.line?.includes(i) ? 'win' : '', onclick: () => this.move({ cell: i }) });
      btn.setAttribute('aria-label', `Square ${i + 1}, ${c === null ? 'empty' : c ? 'nought' : 'cross'}`);
      if (c === 0) btn.innerHTML = `<svg viewBox="0 0 10 10"><path d="M1 1l8 8M9 1l-8 8" stroke="${TEAL}" stroke-width="2.2" stroke-linecap="round"/></svg>`;
      if (c === 1) btn.innerHTML = `<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="3.8" fill="none" stroke="${CORAL}" stroke-width="2.2"/></svg>`;
      g.append(btn);
    });
    return g;
  }

  connect4(v, my) {
    const g = el('div', { className: 'c4' });
    for (let c = 0; c < 7; c++) {
      const btn = el('button', { disabled: !my || v.state.cells[35 + c] !== null, onclick: () => this.move({ col: c }) });
      btn.setAttribute('aria-label', `Drop in column ${c + 1}`);
      for (let r = 5; r >= 0; r--) { const i = r * 7 + c, x = v.state.cells[i]; btn.append(el('i', { className: `${x === null ? '' : `s${x}`}${v.state.line?.includes(i) ? ' win' : ''}` })); }
      g.append(btn);
    }
    return g;
  }

  chess(v, my) {
    const game = new Chess(v.state.fen), g = el('div', { className: 'chess' }), black = this.side === 1;
    const moves = my && this.picked ? game.moves({ square: this.picked, verbose: true }) : [];
    for (let i = 0; i < 64; i++) {
      const r = black ? i >> 3 : 7 - (i >> 3), f = black ? 7 - (i & 7) : i & 7, sq = 'abcdefgh'[f] + (r + 1), p = game.get(sq), hits = moves.filter((m) => m.to === sq);
      const cls = [(r + f) % 2 ? '' : 'd'];
      if (v.state.last && (v.state.last.from === sq || v.state.last.to === sq)) cls.push('last');
      if (this.picked === sq) cls.push('sel');
      if (hits.length) cls.push('dot', p ? 'cap' : '');
      if (p && p.type === 'k' && v.state.check && p.color === game.turn()) cls.push('chk');
      const btn = el('button', { className: cls.join(' '), onclick: () => {
        if (!my) return;
        if (hits.length) {
          if (hits[0].promotion) { this.promo = { from: this.picked, to: sq }; return this.render(); }
          return this.move({ from: this.picked, to: sq });
        }
        this.promo = null;
        this.picked = p && p.color === game.turn() && this.picked !== sq ? sq : null;
        this.render();
      } });
      btn.dataset.sq = sq;
      btn.setAttribute('aria-label', sq + (p ? ` ${p.color === 'w' ? 'white' : 'black'} ${{ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }[p.type]}` : ''));
      if (p) btn.append(el('span', { className: p.color, textContent: GLYPH[p.type] + '\uFE0E' }));
      g.append(btn);
    }
    if (!this.promo) return g;
    const row = el('div', { className: 'promo' }, 'Promote to');
    for (const t of 'qrbn') row.append(el('button', { textContent: GLYPH[t] + '\uFE0E', onclick: () => this.move({ ...this.promo, promotion: t }) }));
    return el('div', {}, g, row);
  }
}
