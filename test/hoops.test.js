import test from 'node:test';
import assert from 'node:assert/strict';
import { HOOPS, freshBall, advance, solveShot, shotWorth, COURT, BALL } from '../public/js/hoops-physics.js';
const shoot = (x, z, h, miss, side) => advance(freshBall(x, 2.15, z, solveShot(x, 2.15, z, HOOPS[h], miss, side)), 12);
test('perfect shots drop from everywhere on the court', () => {
  let n = 0, all = 0;
  for (let x = COURT.x0 + 1; x < COURT.x1; x += 1.3) for (let z = COURT.z0 + 4; z < COURT.z1 - 4; z += 1.7) for (const h of [0, 1]) {
    if (Math.hypot(x - HOOPS[h].x, z - HOOPS[h].z) < 1) continue;
    all++; if (shoot(x, z, h, 0, 0).made === h) n++;
  }
  assert.equal(n, all);
});
test('bad releases miss, and the ball always ends up on the floor inside the fence', () => {
  let made = 0, all = 0;
  for (const m of [-1.6, -1, -0.7, 0.8, 1.2, 2]) for (let x = 31; x < 46; x += 2) { const b = shoot(x, 27, 0, m, 0.1); all++; if (b.made !== null) made++; assert.ok(b.x > COURT.x0 && b.x < COURT.x1 && b.z > COURT.z0 && b.z < COURT.z1 && b.y < 1.2 && b.y >= BALL - 0.01, JSON.stringify(b)); }
  console.log('bad releases that still banked in', made, 'of', all);
  assert.ok(made < all * 0.35);
});
test('threes are threes', () => { assert.equal(shotWorth(38, 24, HOOPS[0]), 3); assert.equal(shotWorth(38, 20, HOOPS[0]), 2); });
test('a dunk goes in', () => { for (const h of [0, 1]) assert.equal(advance(freshBall(HOOPS[h].x, 3.3, HOOPS[h].z, [0, -4, 0]), 5).made, h); });
