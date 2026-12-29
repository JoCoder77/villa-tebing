import test from 'node:test';
import assert from 'node:assert/strict';
import { Builder } from '../public/js/builder.js';
import { buildHouse, BEDROOMS, POOL } from '../public/js/house.js';
import { DOCK } from '../public/js/jetski.js';
import { YARD, nearTrack } from '../public/js/track.js';
import { World, STEP } from '../public/js/physics.js';

const b = buildHouse(new Builder());
const world = new World(b.colliders);
const S = 0.2, MAX = 60000;

// Walk the villa like a player would, from the entrance hall.
function explore() {
  const key = (i, j, y) => `${i},${j},${Math.round(y * 10)}`;
  const starts = [[0, Math.round(6 / S), 0], [Math.round(13 / S), Math.round(-24 / S), DOCK.y]]; // hall, and the dock by lift
  const seen = new Map(starts.map((q) => [key(...q), q])), queue = [...starts];
  while (queue.length && seen.size < MAX * 8) {
    const [i, j, y] = queue.shift();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const p = { x: i * S, y, z: j * S };
      world.slide(p, di * S, dj * S);
      if (Math.abs(p.x - (i + di) * S) > 1e-6 || Math.abs(p.z - (j + dj) * S) > 1e-6) continue;
      const g = world.ground(p.x, p.y, p.z, STEP);
      if (g === -Infinity) continue;
      const n = [i + di, j + dj, g], k = key(...n);
      if (!seen.has(k)) { seen.set(k, n); queue.push(n); }
    }
  }
  return [...seen.values()].map(([i, j, y]) => ({ x: i * S, y, z: j * S }));
}
const spots = explore();
const inZone = (z) => (p) => p.x > z.x0 && p.x < z.x1 && p.z > z.z0 && p.z < z.z1 && Math.abs(p.y - z.y) < 0.8;

test('there are at least 7 bedrooms, each with a bed', () => {
  assert.ok(BEDROOMS.length >= 7);
  for (const name of BEDROOMS) {
    const z = b.zones.find((q) => q.name === name);
    assert.ok(z, name);
    assert.ok(b.seats.some((s) => s.pose === 'lie' && s.x > z.x0 && s.x < z.x1 && s.z > z.z0 && s.z < z.z1 && s.y > z.y && s.y < z.y + 3), `${name} has a bed`);
  }
});

test('every room can be walked to', () => {
  for (const z of b.zones) {
    const n = spots.filter(inZone(z)).length;
    assert.ok(n * S * S > 3, `${z.name} at y=${z.y} x=${z.x0}: ${(n * S * S).toFixed(1)} m2 reachable`);
  }
});

test('every bathroom can be walked into', () => {
  for (const name of BEDROOMS) {
    const z = b.zones.find((q) => q.name === name);
    const tub = b.seats.find((s) => s.label === 'Get in the bath' && s.x > z.x0 && s.x < z.x1 && Math.abs(s.y - z.y) < 1);
    assert.ok(tub, `${name} has a bath`);
    assert.ok(spots.some((p) => Math.hypot(p.x - tub.x, p.z - tub.z) < 1.6 && Math.abs(p.y - z.y) < 0.3), `${name} bath reachable`);
  }
});

test('every seat and interactable is within reach', () => {
  const bad = b.seats.filter((s) => !spots.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 1.5 && p.y - s.y < 1 && s.y - p.y < 2.3));
  assert.deepEqual(bad.map((s) => `${s.label} ${s.x.toFixed(1)},${s.y.toFixed(1)},${s.z.toFixed(1)}`), []);
  for (const i of b.interacts) assert.ok(spots.some((p) => Math.hypot(p.x - i.x, p.z - i.z) < i.r && Math.abs(p.y - i.y) < 2), i.label);
});

test('walking around never drops you out of the villa', () => {
  assert.ok(spots.length < MAX * 8);
  const inYard = (p) => p.y > -0.1 && p.z > 10 && p.x > YARD.x0 && p.x < YARD.x1 && p.z < YARD.z1 && (nearTrack(p.x, p.z) > 0.1 || p.y > 0.3), onStand = (p) => p.z > 40 && p.z < 48.6;
  const out = spots.filter((p) => p.y > -40 && !inYard(p) && !onStand(p) && !(p.y > -4.1 && p.x > -24 && p.x < 24 && p.z > -25.3 && p.z < 10.3));
  assert.deepEqual(out.slice(0, 12).map((p) => Object.values(p).map((v) => +v.toFixed(2)).join()), []);
});

test('a swimmer floats, and can jump out', () => {
  const p = { x: 0, y: 0.5, z: -21, vy: 0, grounded: false };
  for (let i = 0; i < 240; i++) world.step(p, 1 / 60, 0, 0, false, POOL);
  assert.ok(p.swim && p.y > -1.45 && p.y < -1.1, `floats at ${p.y}`);
  for (let i = 0; i < 180; i++) world.step(p, 1 / 60, 0, 3, i % 20 === 0 && p.z > -19, POOL);
  assert.ok(p.y >= -0.01 && p.z > -18, `out at y=${p.y} z=${p.z}`);
});

test('scene stays light enough for laptops', () => {
  const t = b.triangles();
  console.log('villa triangles', Math.round(t), 'colliders', b.colliders.length, 'seats', b.seats.length, 'spots', spots.length);
  assert.ok(t < 400000);
});
