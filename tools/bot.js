// A pretend friend for trying things out alone: node tools/bot.js [name] [seat side table | x z action]
//   node tools/bot.js Maya table chess-1 1      sits down and plays random legal moves
//   node tools/bot.js Maya pool                 plays pool, badly
//   node tools/bot.js Maya ski 2                takes jet ski 2 for a spin
//   node tools/bot.js Maya kart 1               laps the kart track in kart 1
//   node tools/bot.js Maya cab maze-1           joins a cabinet (or ring) and mashes buttons
//   node tools/bot.js Kai stand 1 3 groove      stands at x z doing an action
import WebSocket from 'ws';
import { Chess } from 'chess.js';
import { Builder } from '../public/js/builder.js';
import { buildHouse } from '../public/js/house.js';
import { newKart, place, rideKart, spot, KARTS, TRACK } from '../public/js/track.js';
import { randomLook } from '../public/js/looks.js';

const [name = 'Maya', mode = 'stand', a = '1', b = '3', act = 'groove'] = process.argv.slice(2);
const ws = new WebSocket(process.env.VILLA || 'ws://localhost:3000/ws');
const send = (t, d) => ws.send(JSON.stringify({ t, ...d }));
let me;
const pick = (l) => l[(Math.random() * l.length) | 0];
ws.on('open', () => send('join', { name, look: { ...randomLook(), ...(process.env.LOOK ? JSON.parse(process.env.LOOK) : {}) } }));
ws.on('message', (raw) => {
  const m = JSON.parse(raw);
  if (m.t === 'welcome') {
    me = m.id;
    if (mode === 'table') { const s = buildHouse(new Builder()).seats.find((q) => q.table === a && q.side === +b); send('sit', { seat: s.id, table: a, side: +b }); }
    else if (mode === 'pool') { send('m', { x: 22, y: 0, z: -4.4, r: Math.PI, a: 'idle' }); send('join-table', { table: 'pool-1' }); }
    else if (mode === 'ski') { const id = +a; send('ski', { id }); let t = 0; setInterval(() => { t += 0.066; const x = 10 + id * 3 + Math.sin(t * 0.4) * 30, z = -75 + Math.cos(t * 0.4) * 28, yaw = Math.PI / 2 + t * 0.4; send('m', { x, y: -46, z, r: yaw, a: 'ride', k: [x, -46, z, yaw, -0.08, 0.2, 12, 0.7] }); }, 66); }
    else if (mode === 'cab') {
      const c = buildHouse(new Builder()).cabs.find((q) => q.id === a), at = c?.stand[1] || { x: -46, y: 1, z: 37 };
      send('m', { x: at.x, y: at.y, z: at.z, r: c ? c.ry + Math.PI : 0, a: 'arcade' }); send('cab-join', { id: a, slot: 1 });
      setInterval(() => { send('pad', { b: pick(a.startsWith('maze') ? [1, 2, 4, 8] : a === 'ring' ? [1, 1, 16, 16, 32, 64, 128, 4, 24] : [4, 8, 4, 16, 32, 64, 34, 1]) }); }, 260); setInterval(() => send("cab-do", { a: "start" }), 6000);
    }
    else if (mode === 'kart') {
      const k = place(newKart(KARTS[+a]), -9 - a * 5, 4.4); send('kart', { id: +a });
      setInterval(() => {
        for (let i = 0; i < 6; i++) {
          const v = Math.max(4, k.spd), p = spot(k.s + 4 + v * 0.42), w = Math.atan2(p.x - k.x, p.z - k.z), e = Math.atan2(Math.sin(w - k.yaw), Math.cos(w - k.yaw));
          let bend = 0; for (let d = 0; d < v * 1.1; d += 2) bend = Math.max(bend, Math.abs(TRACK.q(k.i + d).k));
          const safe = 1.1 / Math.max(0.03, bend), ev = rideKart(k, 0.011, { thr: v > safe + 1 ? -0.7 : v > safe ? 0 : 0.9, steer: Math.max(-1, Math.min(1, e * 3.2)) });
          if (ev.fell) place(k, TRACK.lip - 52);
        }
        send('m', { x: k.x, y: k.y, z: k.z, r: k.yaw, a: 'kart', c: [k.x, k.y, k.z, Math.atan2(Math.sin(k.yaw), Math.cos(k.yaw)), k.pitch, k.roll, k.spd, 0] });
      }, 66);
    } else send('m', { x: +a, y: 0, z: +b, r: Math.PI, a: act });
    setTimeout(() => send('chat', { text: 'yooo this house is crazy' }), 1500);
  }
  if (m.t === 'table' && m.v.game === 'pool' && mode === 'pool' && m.v.shooter === me) {
    const c = m.v.balls[0], b = pick(m.v.balls.filter((q) => q.n && !q.in)), l = Math.hypot(b.x - c.x, b.z - c.z);
    setTimeout(() => send('game', { table: 'pool-1', a: 'shoot', dx: (b.x - c.x) / l, dz: (b.z - c.z) / l, p: 0.6 }), 11000);
    return;
  }
  if (m.t === 'table' && m.v.id === a && m.v.winner === null && m.v.seats.every((s) => s !== null) && m.v.seats[m.v.turn] === me) {
    let mv;
    if (m.v.game === 'chess') { const x = pick(new Chess(m.v.state.fen).moves({ verbose: true })); mv = { from: x.from, to: x.to, promotion: 'q' }; }
    else { const free = m.v.state.cells.map((c, i) => (c === null ? i : -1)).filter((i) => i >= 0), i = pick(free); mv = m.v.game === 'ttt' ? { cell: i } : { col: i % 7 }; }
    setTimeout(() => send('game', { table: a, a: 'move', ...mv }), 500);
  }
});
ws.on('close', () => process.exit());
