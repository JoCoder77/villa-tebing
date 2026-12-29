import test from 'node:test';
import assert from 'node:assert/strict';
import { PoolTable } from '../server/pool.js';
import { rack, Shot, aimLine, POOL_TABLE } from '../public/js/pool-physics.js';

const lay = (t, list) => { t.balls = rack().map((b) => ({ ...b, in: true })); for (const [n, x, z] of list) Object.assign(t.balls[n], { x, z, in: false }); t.breaking = false; };
const match = (n = 2) => { const t = new PoolTable('p'); 'ABCD'.slice(0, n).split('').forEach((p) => t.sit(p)); return t; };
const shoot = (t, who, dx, dz, p) => { t.busyUntil = 0; return t.act(who, { a: 'shoot', dx, dz, p }); };

test('a break scatters the rack, stays on the table and is repeatable', () => {
  const cue = { dx: 1, dz: 0.01, p: 1 }, a = new Shot(rack(), cue), A = a.finish(), B = new Shot(rack(), cue).finish();
  assert.deepEqual(A, B);
  assert.equal(a.first, 1);
  assert.ok(a.t > 2 && a.t < 15, `settles in ${a.t}s`);
  for (const b of A) assert.ok(b.in || (Math.abs(b.x) <= POOL_TABLE.w && Math.abs(b.z) <= POOL_TABLE.h));
  assert.ok(A.filter((b, i) => b.in || Math.abs(b.x - rack()[i].x) > 0.1).length > 8);
});

test('teams: 2 or 4 players, a fifth is turned away, partners alternate', () => {
  const t = match(4);
  assert.deepEqual(t.seats, ['A', 'B', 'C', 'D']);
  assert.equal(t.sit('E'), false);
  assert.equal(t.shooter, 'A');
  lay(t, [[0, 0, 0], [1, 0.5, 0.3], [9, -0.5, 0.3]]);
  shoot(t, 'A', 0, 1, 0);
  assert.equal(t.shooter, 'B');
  assert.ok(t.inHand, 'hitting nothing is a foul');
  shoot(t, 'B', 0, 1, 0);
  assert.equal(t.shooter, 'C');
});

test('potting claims a group and keeps the turn; wrong ball first is a foul', () => {
  const t = match();
  lay(t, [[0, 0.6, 0.0], [3, 0.95, 0.35], [10, -0.6, 0], [8, -1, 0.3]]);
  assert.equal(shoot(t, 'B', 1, 0, 0.5), false);
  shoot(t, 'A', 0.7071, 0.7071, 0.5);
  assert.ok(t.balls[3].in);
  assert.deepEqual(t.groups, ['solids', 'stripes']);
  assert.equal(t.shooter, 'A');
  lay(t, [[0, 0, 0], [2, 1, 0.5], [10, 0.5, 0], [8, -1, 0.3]]);
  shoot(t, 'A', 1, 0, 0.2);
  assert.equal(t.shooter, 'B');
  assert.ok(t.inHand);
  assert.equal(t.act('B', { a: 'place', x: 5, z: 0 }), false);
  t.busyUntil = 0;
  assert.ok(t.act('B', { a: 'place', x: -0.5, z: -0.3 }));
});

test('the 8 ball wins only once your group is gone', () => {
  for (const [extra, winner] of [[[], 0], [[[2, -0.9, -0.3]], 1]]) {
    const t = match();
    t.groups = ['solids', 'stripes'];
    lay(t, [[0, 0.6, 0], [8, 0.95, 0.35], [12, -0.6, 0.2], ...extra]);
    shoot(t, 'A', 0.7071, 0.7071, 0.5);
    assert.equal(t.winner, winner);
  }
});

test('alone it is practice, and a second player starts a match', () => {
  const t = match(1);
  shoot(t, 'A', 1, 0, 0.9);
  assert.equal(t.shooter, 'A');
  t.sit('B');
  assert.ok(t.breaking && !t.solo);
  t.leave('B');
  assert.ok(t.solo);
});

test('the aiming line agrees with the physics', () => {
  const b = rack(), l = aimLine(b, 1, 0);
  assert.equal(l.hit.n, 1);
});
