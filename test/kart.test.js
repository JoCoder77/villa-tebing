import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK, LAP, PADS, KARTS, PYLONS, YARD, newKart, place, rideKart, spot, locate } from '../public/js/track.js';

// Drives like a decent player: looks ahead, brakes for corners.
export function autopilot(k, skill = 1) {
  const v = Math.max(4, k.spd), a = spot(k.s + 4 + v * 0.42), want = Math.atan2(a.x - k.x, a.z - k.z), e = Math.atan2(Math.sin(want - k.yaw), Math.cos(want - k.yaw));
  let bend = 0; for (let d = 0; d < v * 1.1; d += 2) bend = Math.max(bend, Math.abs(TRACK.q(k.i + d).k));
  const safe = Math.min(40, 1.5 / Math.max(0.01, bend)) * skill;
  return { thr: v > safe + 1 ? -0.7 : v > safe ? 0 : 1, steer: Math.max(-1, Math.min(1, e * 3.2)), drift: false };
}
function laps(n, skill) {
  const k = place(newKart(KARTS[0]), -12), out = { laps: [], falls: 0, top: 0, bumps: 0, air: 0, last: 0 };
  for (let t = 0; t < 400 && out.laps.length < n; t += 0.01) {
    const ev = rideKart(k, 0.01, autopilot(k, skill));
    out.top = Math.max(out.top, k.spd); if (ev.bump > 3) out.bumps++; if (ev.land) out.air = Math.max(out.air, ev.air);
    if (ev.line) { if (ev.lap) out.laps.push(+(t - out.last).toFixed(1)); out.last = t; }
    if (ev.fell) { out.falls++; place(k, TRACK.lip - 45); }
    assert.ok([k.x, k.y, k.z, k.yaw].every(Number.isFinite));
  }
  return out;
}
test('the track is a loop with room between its parts', () => {
  const { S, N } = TRACK;
  for (let i = 0; i < N; i++) for (let j = i + 30; j < N; j++) {
    if (N - (j - i) < 30) continue;
    const a = S[i], b = S[j], gap = Math.hypot(a.x - b.x, a.z - b.z) - a.w - b.w;
    assert.ok(gap > 0.6 || Math.abs(a.y - b.y) > 3.4, `(${a.x.toFixed()},${a.z.toFixed()}) and (${b.x.toFixed()},${b.z.toFixed()}) gap ${gap.toFixed(1)}`);
  }
  for (const p of S) if (p.z > 14) assert.ok(p.x - p.w > YARD.x0 + 0.8 && p.x + p.w < YARD.x1 - 0.8 && p.z + p.w < YARD.z1 - 0.8);
  assert.ok(S.filter((p) => p.z < -20).length > 120, 'a good stretch is over the sea');
  assert.ok(Math.max(...S.map((p, i) => Math.abs(p.k))) < 0.22, 'no corner is too tight');
  console.log(`lap ${LAP.toFixed(0)} m, ${PYLONS.length} pylons, tightest ${(1 / Math.max(...S.map((p) => Math.abs(p.k)))).toFixed(1)} m, steepest ${Math.max(...S.map((p, i) => (p.hole || TRACK.q(i + 1).hole ? 0 : Math.abs(TRACK.q(i + 1).y - p.y)))).toFixed(2)}`);
});
test('a decent driver laps it and makes the leap', () => {
  const a = laps(3, 1), slow = laps(1, 0.7);
  console.log('laps', a.laps, 'top', (a.top * 3.6).toFixed(0), 'km/h, air', a.air.toFixed(1), 's, bumps', a.bumps, 'falls', a.falls, '| careful driver', slow.laps, 'falls', slow.falls);
  assert.equal(a.laps.length, 3); assert.equal(a.falls, 0); assert.ok(a.laps[1] > 25 && a.laps[1] < 60); assert.ok(a.air > 0.4);
  assert.equal(slow.falls, 0);
});
test('crawling off the edge drops you in the sea, and walls hold', () => {
  const k = place(newKart(KARTS[0]), TRACK.lip - 3); let fell = false;
  for (let i = 0; i < 1500 && !fell; i++) fell = rideKart(k, 0.01, { thr: k.spd < 4 ? 0.6 : 0, steer: 0 }).fell;
  assert.ok(fell);
  for (const steer of [-1, 1]) for (let s = 0; s < LAP; s += 60) { const q = place(newKart(KARTS[0]), s); for (let i = 0; i < 400; i++) rideKart(q, 0.01, { thr: 1, steer }); if (!q.falling) { const at = locate(q.x, q.z, q.i); assert.ok(Math.abs(at.lat) < at.w - 0.5); } }
});
test('driving over the line backwards and forwards is not a lap', () => {
  const k = place(newKart(KARTS[0]), -3); let n = 0;
  for (let i = 0; i < 3000; i++) if (rideKart(k, 0.01, { thr: i % 600 < 300 ? 0.5 : -0.8, steer: 0 }).lap) n++;
  assert.equal(n, 0); assert.ok(PADS.length);
});
