import test from 'node:test';
import assert from 'node:assert/strict';
import { Waves, SEA_Y, shoreLine, RAMPS } from '../public/js/waves.js';
import { rideSki, newSki, SKIS, DOCK, RANGE } from '../public/js/jetski.js';

function ride(size, secs, input, start = {}) {
  const w = new Waves(), s = { ...newSki(SKIS[0]), ...start }, out = { air: 0, top: 0, low: 0, s };
  w.size = size;
  for (let i = 0; i < secs * 100; i++) {
    w.setTime(1000 + i / 100);
    rideSki(s, 0.01, typeof input === 'function' ? input(i / 100, s) : input, w);
    const h = s.y - w.level(s.x, s.z);
    if (h > 0.45) out.air += 0.01;
    out.low = Math.min(out.low, h); out.top = Math.max(out.top, s.spd);
    assert.ok([s.x, s.y, s.z, s.yaw, s.pitch, s.roll].every(Number.isFinite));
  }
  return out;
}
const flat = { thr: 1, steer: 0, boost: false };

test('jet skis are quick, and quicker with full power', () => {
  const a = ride(0.7, 15, flat), b = ride(0.7, 15, { ...flat, boost: true });
  console.log(`top speed ${(a.top * 3.6).toFixed(0)} km/h, boosted ${(b.top * 3.6).toFixed(0)}; airtime calm ${b.air.toFixed(1)}s, storm ${ride(2.05, 15, { ...flat, boost: true }).air.toFixed(1)}s`);
  assert.ok(a.top > 15 && a.top < 26 && b.top > a.top + 2 && b.top < 34);
});
test('they stay on top of the water in any weather, and storms throw you around', () => {
  for (const size of [0.5, 1.05, 1.25, 1.6, 2.15]) assert.ok(ride(size, 30, (t) => ({ thr: 1, steer: Math.sin(t * 0.6), boost: true })).low > -0.95);
  assert.ok(ride(2.05, 20, { ...flat, boost: true }).air > 1);
});
test('left steers left, and letting go slows down', () => {
  const l = ride(0.7, 2, { thr: 1, steer: 1, boost: false }, { yaw: Math.PI });
  assert.ok(l.s.yaw > Math.PI + 0.5);
  assert.ok(Math.abs(ride(0.7, 14, (t) => (t < 5 ? flat : { thr: 0, steer: 0 })).s.spd) < 3);
});
test('cannot ride through the cliff, the dock or off the map', () => {
  assert.ok(ride(0.7, 12, { ...flat, boost: true }, { x: 60, z: -90, yaw: 0 }).s.z < shoreLine(60));
  const d = ride(0.7, 8, { ...flat, boost: true }, { x: 13, z: -60, yaw: 0 }).s;
  assert.ok(d.z < DOCK.z0, `stopped at ${d.z}`);
  assert.ok(Math.hypot(ride(0.7, 80, { ...flat, boost: true }).s.x, 0) < RANGE + 60);
});
test('waves are smooth and average out at sea level', () => {
  const w = new Waves(); let sum = 0;
  w.setTime(500);
  for (let i = 0; i < 4000; i++) sum += w.level((i * 7.3) % 400 - 200, -100 - (i * 3.1) % 300) - SEA_Y;
  assert.ok(Math.abs(sum / 4000) < 0.25);
});

test('ordinary sunny swell is enough to jump, and ramps throw you through their rings', () => {
  assert.ok(ride(1.25, 20, { ...flat, boost: true }).air > 2);
  for (const r of RAMPS) {
    const w = new Waves(), s = { ...newSki(SKIS[0]), x: r.x - r.fx * 60, z: r.z - r.fz * 60, yaw: r.yaw, y: SEA_Y }; w.size = 1.05;
    let high = 0, miss = 99, air = 0;
    for (let i = 0; i < 700; i++) { w.setTime(300 + i / 100); const e = Math.atan2(r.ring.x - s.x, r.ring.z - s.z) - s.yaw, ahead = (r.ring.x - s.x) * r.fx + (r.ring.z - s.z) * r.fz; rideSki(s, 0.01, { thr: 1, steer: ahead > 2 ? Math.max(-1, Math.min(1, Math.atan2(Math.sin(e), Math.cos(e)) * 3)) : 0, boost: true }, w); high = Math.max(high, s.y - SEA_Y); air = Math.max(air, s.air); miss = Math.min(miss, Math.hypot(s.x - r.ring.x, s.y + 0.6 - SEA_Y - r.ring.y, s.z - r.ring.z)); }
    console.log('ramp', r.i, 'height', high.toFixed(1), 'air', air.toFixed(1), 'ring miss', miss.toFixed(1));
    assert.ok(high > 3.5 && air > 0.8 && miss < 2.9);
  }
});
