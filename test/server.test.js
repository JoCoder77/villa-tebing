import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import WebSocket from 'ws';
import { solveShot, HOOPS } from '../public/js/hoops-physics.js';

const PORT = 3977, wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function friend(name, room = 'villa') {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws?room=${room}`), got = [];
  ws.on('message', (d) => got.push(JSON.parse(d)));
  await new Promise((r, j) => { ws.on('open', r); ws.on('error', j); });
  const f = {
    got, ws, send: (t, d) => ws.send(JSON.stringify({ t, ...d })),
    async until(fn) { for (let i = 0; i < 100; i++) { const m = got.find(fn); if (m) return m; await wait(20); } throw new Error(`${name} never got it: ${fn}`); },
  };
  f.send('join', { name, look: { hair: 'dreads' } });
  f.id = (await f.until((m) => m.t === 'welcome')).id;
  return f;
}

test('friends share one villa', async (t) => {
  const server = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT }, stdio: 'pipe' });
  t.after(() => server.kill());
  await new Promise((r) => server.stdout.once('data', r));

  const page = await fetch(`http://localhost:${PORT}/`);
  assert.equal(page.status, 200);
  for (const bad of ['/../package.json', '/..%2fpackage.json', '/vendor/three/..%2f..%2fpackage.json', '/server/index.js']) assert.equal((await fetch(`http://localhost:${PORT}${bad}`)).status, 404, bad);

  const a = await friend('Ari'), b = await friend('ari'), c = await friend('Zed', 'other');
  assert.equal((await a.until((m) => m.t === 'in')).p.name, 'ari 2');

  a.send('m', { x: 3, y: 0, z: -4, r: 1, a: 'walk' });
  assert.deepEqual((await b.until((m) => m.t === 's' && m.l.some((p) => p[0] === a.id && p[1] === 3))).l.find((p) => p[0] === a.id), [a.id, 3, 0, -4, 1, 'walk']);
  a.send('m', { x: 'boom', y: 0, z: 0, r: 0 });

  b.send('chat', { text: '  hey <b>you</b>  ' });
  assert.equal((await a.until((m) => m.t === 'chat')).text, 'hey <b>you</b>');

  a.send('sit', { seat: 5 }); await a.until((m) => m.t === 'seat' && m.seat === 5);
  b.send('sit', { seat: 5 }); await b.until((m) => m.t === 'seat' && m.taken);

  a.send('sit', { seat: 10, table: 'ttt-1', side: 0 });
  b.send('sit', { seat: 11, table: 'ttt-1', side: 1 });
  await a.until((m) => m.t === 'table' && m.v.seats.every((s) => s !== null));
  b.send('game', { table: 'ttt-1', a: 'move', cell: 4 }); // not their turn
  a.send('game', { table: 'ttt-1', a: 'move', cell: 0 });
  const v = (await b.until((m) => m.t === 'table' && m.v.state.cells[0] === 0)).v;
  assert.equal(v.state.cells[4], null);
  assert.equal(v.turn, 1);

  a.ws.close();
  await b.until((m) => m.t === 'out' && m.id === a.id);
  await b.until((m) => m.t === 'table' && m.v.seats[0] === null);
  assert.ok(!c.got.some((m) => m.t === 'chat' || m.t === 'in'), 'rooms are separate');
  b.ws.close(); c.ws.close();
});

test('karts, laps and basketball are shared', async (t) => {
  const server = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT }, stdio: 'pipe' });
  t.after(() => server.kill());
  await new Promise((r) => server.stdout.once('data', r));
  const a = await friend('Ari'), b = await friend('Bo');
  a.send('kart', { id: 2 }); await b.until((m) => m.t === 'kart' && m.k.id === 2 && m.k.driver === a.id);
  b.send('kart', { id: 2 }); await b.until((m) => m.t === 'kart' && m.refused);
  b.send('kart', { id: 3 }); await a.until((m) => m.t === 'kart' && m.k.driver === b.id);
  a.send('m', { x: 0, y: 0, z: 54, r: 1, a: 'kart', c: [0, 0, 54, 1, 0, 0, 12, 0] }); await b.until((m) => m.t === 's' && m.c?.some((k) => k[0] === 2 && k[7] === 12));
  a.send('lap', { ms: 900 }); a.send('lap', { ms: 31000 }); assert.equal((await b.until((m) => m.t === 'laps')).laps[0].ms, 31000);
  a.send('race'); assert.deepEqual((await b.until((m) => m.t === 'race')).grid, [a.id, b.id]);
  a.send('unkart'); await b.until((m) => m.t === 'kart' && m.k.id === 2 && m.k.driver === null && b.got.indexOf(m) > 3);
  a.send('m', { x: 33, y: 0, z: 24, r: 1, a: 'idle' }); a.send('grab', { id: 0 }); await b.until((m) => m.t === 'ball' && m.b.holder === a.id);
  a.send('throw', { p: [33, 2.1, 24], v: solveShot(33, 2.1, 24, HOOPS[0]) });
  assert.equal((await b.until((m) => m.t === 'bucket')).worth, 3);
  b.ws.close(); await a.until((m) => m.t === 'kart' && m.k.id === 3 && m.k.driver === null);
  a.ws.close();
});

test('arcade cabinets and the ring are shared', async (t) => {
  const server = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT }, stdio: 'pipe' });
  t.after(() => server.kill());
  await new Promise((r) => server.stdout.once('data', r));
  const all = [];
  for (const n of ['Ari', 'Bo', 'Cy', 'Di', 'Ed']) all.push(await friend(n));
  const [a, b, c, d, e] = all, cab = (id, fn) => (m) => m.t === 'cab' && m.v.id === id && fn(m);
  assert.equal(e.got.find((m) => m.t === 'welcome').cabs.length, 6);
  for (const f of [a, b, c, d]) { f.send('cab-join', { id: 'maze-1' }); await f.until(cab('maze-1', (m) => m.v.seats.includes(f.id))); }
  e.send('cab-join', { id: 'maze-1' }); await e.until(cab('maze-1', (m) => m.refused));
  e.send('cab-do', { a: 'start' }); // not playing, so ignored
  c.send('cab-do', { a: 'boss' }); await a.until(cab('maze-1', (m) => m.v.boss === c.id));
  a.send('cab-do', { a: 'start' });
  const v = (await b.until(cab('maze-1', (m) => m.v.ph === 'play'))).v;
  assert.equal(v.who[0], c.id); assert.deepEqual([...v.who].sort(), [a.id, b.id, c.id, d.id].sort());
  c.ws.close(); await a.until(cab('maze-1', (m) => !m.v.seats.includes(c.id)));

  a.send('cab-join', { id: 'ring', slot: 1 }); await a.until(cab('ring', (m) => m.v.seats[1] === a.id));
  await b.until(cab('maze-1', (m) => !m.v.seats.includes(a.id))); // one game at a time
  e.send('cab-join', { id: 'ring', slot: 0 }); await e.until(cab('ring', (m) => m.v.seats[0] === e.id));
  a.send('pad', { b: 'junk' }); a.send('pad', { b: -5 }); a.send('cab-do', { a: '__proto__', v: {} });
  a.send('cab-do', { a: 'start' }); await e.until(cab('ring', (m) => m.v.ph === 'fight'));
  const from = (await e.until(cab('ring', (m) => m.v.ph === 'fight'))).v.f[0][0];
  e.send('pad', { b: 1 }); await e.until(cab('ring', (m) => m.v.f[0]?.[0] > from + 0.3));
  e.send('cab-leave'); await a.until(cab('ring', (m) => m.v.seats[0] === null && m.v.seats[1] === a.id));
  for (const f of all) f.ws.close();
});
