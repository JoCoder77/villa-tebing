import test from 'node:test';
import assert from 'node:assert/strict';
import { Maze, DOTS, DIRS, open, reach, MAP, W } from '../public/js/maze.js';
import { Brawl, CAST } from '../public/js/brawl.js';
import { Boxing } from '../public/js/boxing.js';

test('the maze is fair: every dot can be reached and there are no dead ends', () => {
  assert.ok(MAP.every((r) => r.length === W && r === [...r].reverse().join('')));
  for (const [x, y] of DOTS) { assert.ok(reach(x, y), `${x},${y}`); assert.ok(DIRS.filter(([dx, dy]) => open(x + dx, y + dy)).length >= 2, `dead end ${x},${y}`); }
  console.log('dots', DOTS.length);
});

// A simple muncher that heads for the nearest dot and runs from ghosts.
function drive(g, pid, ai = true) {
  const a = g.acts[g.who.indexOf(pid)];
  if (!a) return;
  const seen = new Set([a.y * W + a.x]), q = [[a.x, a.y, -1]], bad = ai ? g.acts.slice(1).filter((h) => h.st === 'go' && !(h.scared && g.fright > 0.6)) : [];
  for (let i = 0; i < q.length; i++) {
    const [x, y, d] = q[i], k = DOTS.findIndex((o) => o[0] === x && o[1] === y);
    if (d >= 0 && g.dots.has(k)) return g.pad(pid, [1, 4, 2, 8][d], [1, 4, 2, 8][d]);
    DIRS.forEach(([dx, dy], n) => { const nx = (x + dx + W) % W, ny = y + dy; if (open(nx, ny) && !seen.has(ny * W + nx) && !bad.some((h) => Math.hypot(h.x - nx, h.y - ny) < 2.6)) { seen.add(ny * W + nx); q.push([nx, ny, d < 0 ? n : d]); } });
  }
}
test('a solo game can be won and lost', () => {
  let top = 0, clears = 0;
  for (let n = 0; n < 8; n++) {
    const g = new Maze('m', { name: () => 'Ari' });
    g.sit(1); g.act(1, { a: 'start' });
    for (let i = 0; i < 60 * 600 && g.ph !== 'over'; i++) { drive(g, 1); g.step(1 / 60); assert.ok(g.acts.every((a) => a.y === 9 || open(a.x, a.y, true))); }
    top = Math.max(top, g.sc); clears += g.lvl - 1;
    assert.equal(g.ph, 'over'); assert.equal(g.best[0].sc, g.sc);
  }
  console.log('best solo score', top, 'mazes cleared', clears);
  assert.ok(clears > 0);
});
test('with friends one munches, the rest haunt, and it rotates', () => {
  const g = new Maze('m');
  for (const p of [1, 2, 3, 4]) assert.ok(g.sit(p));
  assert.equal(g.sit(5), false);
  g.act(3, { a: 'boss' }); g.act(1, { a: 'start' });
  assert.deepEqual(g.who, [3, 1, 2, 4]); assert.equal(g.solo, false);
  g.leave(2); assert.equal(g.who[2], null); g.sit(9); assert.equal(g.who[2], 9);
  for (let i = 0; i < 60 * 300 && g.ph !== 'over'; i++) { drive(g, 3); for (const p of [1, 9, 4]) if (i % 40 === 0) g.pad(p, 0, [1, 2, 4, 8][(Math.random() * 4) | 0]); g.step(1 / 60); }
  assert.ok(['muncher', 'ghosts'].includes(g.winner));
  g.act(1, { a: 'start' }); assert.notEqual(g.who[0], 3);
  g.leave(g.who[0]); assert.equal(g.ph, 'lobby');
});

test('nobody can stall a match by parking a ghost', () => {
  const g = new Maze('m'); g.sit(1); g.sit(2); g.act(1, { a: 'start' });
  let still = 0, worst = 0, at = '';
  for (let i = 0; i < 60 * 270 && g.ph !== 'over'; i++) {
    if (i % 60 === 0) g.pad(2, 1, 0); // holding up, never pressing anything new
    g.step(1 / 60); const a = g.acts[1], k = `${a.x},${a.y},${a.f}`;
    still = g.ph === 'play' && !(g.hold > 0) && k === at ? still + 1 : 0; at = k; worst = Math.max(worst, still);
  }
  assert.ok(worst < 60 * 2.5, `stood still ${worst / 60}s`); assert.equal(g.ph, 'over'); assert.equal(g.winner, 'ghosts');
});

const run = (g, secs) => { for (let i = 0; i < 60 * secs && g.live; i++) g.step(1 / 60); };
test('brawls finish, and harder opponents win more', () => {
  const won = (a, b) => { let n = 0; for (let i = 0; i < 30; i++) { const g = new Brawl('b'); g.think = function (k) { this.skill = k ? b : a; return Brawl.prototype.think.call(this, k); }; g.seats = [1, 2]; g.act(1, { a: 'start' }); g.human = () => false; run(g, 400); assert.equal(g.ph, 'over'); n += g.winner === 0; } return n; };
  const even = won(0.5, 0.5), strong = won(0.95, 0.1);
  console.log('brawl wins of 30: even', even, 'strong', strong);
  assert.ok(strong > 20 && even > 5 && even < 25);
});
test('blocking, throwing and sweeping do what they should', () => {
  const set = () => { const g = new Brawl('b'); g.sit(1); g.sit(2); g.act(1, { a: 'start' }); while (g.ph === 'intro') g.step(1 / 60); g.f[0].x = 440; g.f[1].x = 510; return g; };
  const go = (b2, b1, press) => { const g = set(); g.pad(2, b2, 0); g.step(1 / 60); g.pad(1, b1, press); for (let i = 0; i < 30; i++) { g.step(1 / 60); } return 100 - g.f[1].hp; };
  assert.ok(go(0, 0, 16) >= 5); // a punch lands
  assert.equal(go(8, 0, 16), 0); // holding away blocks it
  assert.ok(go(8, 2, 32) > 5); // a sweep goes under a standing block
  assert.equal(go(8 | 2, 2, 32), 0);
  assert.ok(go(8, 8, 16) > 10); // a throw beats a block
});
test('the ladder has a top', () => {
  const g = new Brawl('b'); g.sit(1); g.act(1, { a: 'start' });
  g.human = () => false; g.think = function (k) { this.skill = k === 0 ? 1.1 : 0; return Brawl.prototype.think.call(this, k); };
  for (let n = 0; n < 20 && g.stage < CAST.length; n++) { run(g, 2000); if (g.stage < CAST.length) g.act(1, { a: 'start' }); }
  assert.equal(g.stage, CAST.length); assert.equal(g.ph, 'over');
});

test('boxing bouts finish with knockouts and decisions', () => {
  const how = {}; let strong = 0;
  for (let i = 0; i < 40; i++) {
    const g = new Boxing('r'); g.sit(1, 0); g.act(1, { a: 'start' }); g.human = () => false;
    g.think = function (k, dt) { this.skill = i < 20 ? 0.5 : k ? 0.1 : 0.9; return Boxing.prototype.think.call(this, k, dt); };
    run(g, 600); assert.equal(g.ph, 'over'); how[g.how] = (how[g.how] || 0) + 1; if (i >= 20) strong += g.winner === 0;
  }
  console.log('boxing', how, 'strong wins of 20', strong);
  assert.ok(Object.keys(how).length > 1 && strong >= 14);
});
test('guarding, slipping, and getting up off the canvas', () => {
  const g = new Boxing('r'); g.sit(1, 0); g.sit(2, 1); g.act(1, { a: 'start' });
  while (g.ph === 'intro') g.step(1 / 60);
  const near = () => { Object.assign(g.f[0], { x: -0.45, z: 0, ry: Math.PI / 2, en: 100 }); Object.assign(g.f[1], { x: 0.45, z: 0, ry: -Math.PI / 2, hp: 100, en: 100 }); for (const q of g.f) g.set(q, 'guard'); };
  const go = (n) => { for (let i = 0; i < n; i++) g.step(1 / 60); };
  near(); g.pad(1, 0, 32); go(35); const clean = 100 - g.f[1].hp;
  near(); g.pad(2, 128, 128); go(3); g.pad(1, 0, 32); go(35); const guarded = 100 - g.f[1].hp;
  assert.ok(clean >= 9 && guarded < 2, `${clean} ${guarded}`);
  near(); g.pad(2, 0, 0); g.pad(1, 0, 32); go(8); g.pad(2, 8, 256); go(10); assert.equal(g.f[1].hp, 100); // slipped it
  near(); g.f[1].hp = 3; g.pad(2, 0, 0); g.pad(1, 0, 32); go(20);
  assert.equal(g.ph, 'count');
  for (let i = 0; i < 40; i++) { g.pad(2, 0, 128); go(5); }
  assert.ok(g.f[1].hp > 30 && ['intro', 'fight'].includes(g.ph));
});
