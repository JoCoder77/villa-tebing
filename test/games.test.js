import test from 'node:test';
import assert from 'node:assert/strict';
import { Table } from '../server/games.js';
import { TABLES } from '../server/room.js';
import { cleanLook, DEFAULT_LOOK } from '../public/js/looks.js';
import { Builder } from '../public/js/builder.js';
import { buildHouse } from '../public/js/house.js';

const seated = (game) => { const t = new Table('t', game); t.sit('A', 0); t.sit('B', 1); return t; };
const play = (t, moves) => moves.map((m) => t.act(t.turn ? 'B' : 'A', { a: 'move', ...m }));

test('tic tac toe: turns, occupied cells, win, rematch swaps who starts', () => {
  const t = seated('ttt');
  assert.equal(t.act('B', { a: 'move', cell: 0 }), false);
  play(t, [{ cell: 0 }]);
  assert.equal(t.act('B', { a: 'move', cell: 0 }), false);
  play(t, [{ cell: 3 }, { cell: 1 }, { cell: 4 }, { cell: 2 }]);
  assert.equal(t.winner, 0);
  assert.deepEqual(t.wins, [1, 0]);
  assert.equal(t.act('B', { a: 'move', cell: 8 }), false);
  assert.ok(t.act('B', { a: 'rematch' }));
  assert.equal(t.turn, 1);
});

test('tic tac toe draw', () => {
  const t = seated('ttt');
  play(t, [0, 1, 2, 4, 3, 5, 7, 6, 8].map((cell) => ({ cell })));
  assert.equal(t.winner, 'draw');
});

test('connect 4: diagonal win and full columns', () => {
  const t = seated('connect4');
  play(t, [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3].map((col) => ({ col })));
  assert.equal(t.winner, 0);
  const u = seated('connect4');
  play(u, Array(6).fill({ col: 0 }));
  assert.deepEqual(play(u, [{ col: 0 }]), [false]);
});

test('chess: illegal moves refused, checkmate ends it, repetition draws', () => {
  const t = seated('chess');
  assert.deepEqual(play(t, [{ from: 'e2', to: 'e5' }]), [false]);
  play(t, [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']].map(([from, to]) => ({ from, to })));
  assert.equal(t.winner, 1);
  assert.equal(t.how, 'checkmate');
  const u = seated('chess');
  const shuffle = [['g1', 'f3'], ['g8', 'f6'], ['f3', 'g1'], ['f6', 'g8']].map(([from, to]) => ({ from, to }));
  play(u, [...shuffle, ...shuffle]);
  assert.equal(u.how, 'repetition');
});

test('leaving a table clears the game', () => {
  const t = seated('ttt');
  play(t, [{ cell: 0 }]);
  t.leave('A');
  assert.equal(t.playing, false);
  assert.ok(t.state.cells.every((c) => c === null));
});

test('server tables match the ones standing in the villa', () => {
  const b = buildHouse(new Builder());
  assert.deepEqual(b.tables.map((t) => `${t.id}:${t.game}`).sort(), TABLES.map((t) => t.join(':')).sort());
});

test('looks are sanitised', () => {
  assert.deepEqual(cleanLook({ hair: 'constructor', skin: 'url(x)', top: 5 }), DEFAULT_LOOK);
  assert.equal(cleanLook({ hair: 'afro' }).hair, 'afro');
});
