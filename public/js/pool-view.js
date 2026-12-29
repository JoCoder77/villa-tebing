// The pool table you see and shoot on. The server decides every shot; this
// replays it with the same physics.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { C } from './furniture.js';
import { Shot, aimLine, isFree, STEP_T, POOL_TABLE } from './pool-physics.js';

const R = POOL_TABLE.r;
export const BALL_COLORS = ['#fbf8f1', '#f2b92c', '#2456b8', '#c8322b', '#5b2f86', '#e8702a', '#1f7d4a', '#7d2330', '#17181b'];
const colorOf = (n) => BALL_COLORS[n > 8 ? n - 8 : n];
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

function ballGeometry(n) {
  const g = new THREE.SphereGeometry(R, 16, 12).toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3), main = new THREE.Color(colorOf(n)), white = new THREE.Color('#fbf8f1');
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / R, x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3 / R;
    const c = n === 0 ? white : (n > 8 && Math.abs(y) > 0.55) || Math.abs(x) > 0.93 ? white : main;
    for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export class PoolGame {
  constructor(scene, def, materials, { root, send, sound, nameOf, near, onAim }) {
    Object.assign(this, { root, send, sound, nameOf, near, onAim, def });
    this.group = new THREE.Group(); this.group.position.set(def.x, def.y, def.z); this.group.rotation.y = def.ry; scene.add(this.group);
    this.balls = Array.from({ length: 16 }, (_, n) => { const m = new THREE.Mesh(ballGeometry(n), materials.solid); m.castShadow = true; this.group.add(m); return m; });
    const b = new Builder(2);
    b.beam([0, 0, 0], [0, 0, -1.4], 0.0065, C.pale, { r1: 0.015, seg: 8 }).beam([0, 0, -0.95], [0, 0, -1.4], 0.0135, C.dark, { r1: 0.016, seg: 8 }).beam([0, 0, 0.004], [0, 0, -0.012], 0.0067, C.sky, { seg: 8 });
    this.cue = new THREE.Mesh(b.geometry('solid'), materials.solid); this.cue.rotation.order = 'YXZ'; this.group.add(this.cue);
    const line = () => { const l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthTest: false })); l.frustumCulled = false; l.renderOrder = 4; this.group.add(l); return l; };
    this.guide = line(); this.after = line();
    this.ghost = new THREE.Mesh(new THREE.RingGeometry(R * 0.82, R, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthTest: false })); this.ghost.renderOrder = 4; this.group.add(this.ghost);
    this.view = null; this.seq = null; this.dir = { x: 1, z: 0 }; this.power = 0.5; this.top = false; this.pull = 0; this.open = false; this.watching = false; this.acc = 0;
  }

  get mine() { return this.view && this.view.seats.includes(this.me); }
  get myShot() { return !!this.view && this.view.shooter === this.me && !this.sim && !this.waiting; }
  get aiming() { return this.open && this.myShot && this.near(); }

  set(view, me) {
    const first = this.seq === null;
    this.me = me; this.view = view; this.waiting = false;
    if (view.shot && view.shot.seq !== this.seq && !first) {
      this.sim = new Shot(view.shot.from, view.shot); this.acc = 0; this.strike = 0.12; this.pottedSeen = 0;
      this.dir = { x: view.shot.dx, z: view.shot.dz };
      this.place(view.shot.from);
    } else if (!this.sim) this.place(view.balls);
    this.seq = view.shot ? view.shot.seq : first ? 0 : this.seq;
    if (this.mine) this.open = true; else if (!this.watching) this.open = false;
    this.render();
  }
  // A reconnect or fresh join shows the table as it stands, without a replay.
  forget() { this.seq = null; this.sim = null; this.open = this.watching = false; }

  place(balls) { balls.forEach((b) => { const m = this.balls[b.n]; m.visible = !b.in; m.position.set(b.x, R, b.z); }); }

  turnBy(a) { const c = Math.cos(a), s = Math.sin(a), { x, z } = this.dir, l = Math.hypot(x, z); this.dir = { x: (x * c + z * s) / l, z: (z * c - x * s) / l }; this.tell(); }
  tell() { const t = performance.now(); if (t - (this.told || 0) > 90) { this.told = t; this.send('aim', { table: this.def.id, dx: this.dir.x, dz: this.dir.z }); } }
  point(x, z) { // tap or drag on the felt from above
    const cue = this.view.balls[0];
    if (this.placing) { if (isFree(this.view.balls, x, z)) { cue.x = x; cue.z = z; this.place(this.view.balls); } return; }
    const dx = x - cue.x, dz = z - cue.z, l = Math.hypot(dx, dz);
    if (l > 0.04) { this.dir = { x: dx / l, z: dz / l }; this.tell(); }
  }
  dropCue() { if (this.placing) { const c = this.view.balls[0]; this.send('game', { table: this.def.id, a: 'place', x: c.x, z: c.z }); } }
  shoot() {
    if (!this.aiming) return;
    if (this.placing) { this.placing = false; this.top = false; }
    this.waiting = true;
    this.send('game', { table: this.def.id, a: 'shoot', dx: this.dir.x, dz: this.dir.z, p: this.power });
    this.render();
  }

  hide() { this.open = this.watching = false; this.root.hidden = true; document.body.classList.remove('playing'); }
  watch() { this.watching = this.open = true; this.render(); }

  // Where the shooter stands: along the cue, just clear of the table.
  stance() {
    const c = this.view.balls[0], { x, z } = this.dir, hw = 1.68, hh = 1.08;
    const t = Math.min(x ? (x > 0 ? c.x + hw : hw - c.x) / Math.abs(x) : Infinity, z ? (z > 0 ? c.z + hh : hh - c.z) / Math.abs(z) : Infinity);
    return { x: this.def.x + c.x - x * t, z: this.def.z + c.z - z * t, ry: Math.atan2(x, z) };
  }

  camera(cam, look) {
    const c = this.view.balls[0], { x, z } = this.dir, o = this.def;
    if (this.top || this.placing) { cam.set(o.x, 3.62, o.z + 0.02); look.set(o.x, o.y, o.z); return 1.45; }
    cam.set(o.x + c.x - x * 0.95, o.y + 0.5, o.z + c.z - z * 0.95); look.set(o.x + c.x + x * 0.55, o.y, o.z + c.z + z * 0.55);
    return 0.08;
  }

  update(dt) {
    if (this.sim) {
      if (this.strike > 0) this.strike -= dt;
      else {
        this.acc += dt;
        while (this.acc > STEP_T && !this.sim.done) {
          this.acc -= STEP_T; this.sim.step();
          for (const v of this.sim.clicks.splice(0)) if (this.near()) this.sound.ball(Math.min(1, v / 3));
        }
        this.sim.balls.forEach((b) => {
          const m = this.balls[b.n], dx = b.x - m.position.x, dz = b.z - m.position.z, d = Math.hypot(dx, dz);
          m.visible = !b.in;
          if (d > 1e-5) { m.position.set(b.x, R, b.z); m.quaternion.premultiply(this.q.setFromAxisAngle(this.axis.set(dz / d, 0, -dx / d), d / R)); }
        });
        if (this.sim.potted.length > this.pottedSeen) { this.pottedSeen = this.sim.potted.length; if (this.near()) this.sound.click('pot'); }
        if (this.sim.done) {
          this.sim = null; this.place(this.view.balls);
          if (this.view.winner !== null && this.open) this.sound.click('win');
          this.render();
        }
      }
    }
    const v = this.view, aim = this.aiming, live = v && !this.sim && v.shooter !== null;
    const placing = aim && v.inHand && this.placedSeq !== this.seq;
    if (placing) { this.placedSeq = this.seq; this.placing = true; this.render(); }
    if (!aim) this.placing = false;
    if (this.charging && aim) { this.chargeT += dt; this.power = 0.5 - 0.5 * Math.cos(this.chargeT * 2.1); const s = this.root.querySelector('#power'); if (s) s.value = this.power; }
    if (aim !== this.wasAiming) { this.wasAiming = aim; this.onAim(aim); this.render(); }
    this.cue.visible = !!v && (live || this.strike > 0) && !this.placing;
    if (this.cue.visible) {
      const c = this.strike > 0 ? v.shot.from[0] : v.balls[0], back = this.strike > 0 ? this.strike * 1.4 : 0.03 + (aim ? this.power * 0.24 : 0.05);
      this.cue.position.set(c.x - this.dir.x * (R + back), R + 0.004, c.z - this.dir.z * (R + back));
      this.cue.rotation.set(0.075, Math.atan2(this.dir.x, this.dir.z), 0);
    }
    this.guide.visible = this.ghost.visible = aim && !this.placing; this.after.visible = false;
    if (this.guide.visible) {
      const c = v.balls[0], a = aimLine(v.balls, this.dir.x, this.dir.z), put = (l, x0, z0, x1, z1) => { const p = l.geometry.attributes.position; p.setXYZ(0, x0, R, z0); p.setXYZ(1, x1, R, z1); p.needsUpdate = true; };
      put(this.guide, c.x, c.z, a.x, a.z); this.ghost.position.set(a.x, R, a.z);
      if (a.hit) { const dx = a.hit.x - a.x, dz = a.hit.z - a.z, l = Math.hypot(dx, dz), cut = Math.abs(dx * this.dir.x + dz * this.dir.z) / l; put(this.after, a.hit.x, a.hit.z, a.hit.x + dx / l * 0.34 * cut, a.hit.z + dz / l * 0.34 * cut); this.after.visible = true; }
    }
  }
  q = new THREE.Quaternion(); axis = new THREE.Vector3();

  render() {
    this.root.hidden = !this.open;
    if (!this.open) return;
    const v = this.view, slot = v.seats.indexOf(this.me), mine = slot >= 0, rolling = !!this.sim, balls = rolling ? this.sim.balls : v.balls;
    document.body.classList.toggle('playing', this.aiming);
    const who = (id) => (id === this.me ? 'You' : this.nameOf(id)), team = (t) => [v.seats[t], v.seats[t + 2]].filter((p) => p !== null).map(who).join(' and ') || 'Open spot';
    let status;
    if (rolling) status = 'Rolling…';
    else if (v.winner !== null) status = `${team(v.winner)} ${team(v.winner) === 'You' || team(v.winner).includes(' and ') ? 'win' : 'wins'} by ${v.how}!`;
    else if (this.placing) status = 'Drag the cue ball where you want it, then shoot.';
    else if (v.shooter === this.me) status = v.note || 'Your shot.';
    else if (v.shooter !== null) status = `${v.note ? `${v.note} ` : ''}${who(v.shooter)} to shoot.`;
    else status = 'Table is free.';
    const sides = el('div', { className: 'sides' });
    for (const t of [0, 1]) {
      const g = v.groups[t], dots = el('div', { className: 'dots' });
      if (g) for (let n = g === 'solids' ? 1 : 9, i = 0; i < 7; i++, n++) { const d = el('i', { className: `${balls[n].in ? 'gone' : ''}${n > 8 ? ' stripe' : ''}` }); d.style.setProperty('--c', colorOf(n)); dots.append(d); }
      sides.append(el('div', { className: `side${v.turn === t && v.winner === null && !v.solo ? ' turn' : ''}` }, el('span', { textContent: team(t) }), el('small', { textContent: g ? (g === 'solids' ? 'Solids' : 'Stripes') : 'Open table' }), el('b', { textContent: v.wins[t] }), dots));
    }
    const kids = [el('h2', { textContent: 'Pool' }), sides, el('p', { id: 'status', role: 'status', textContent: status })], act = el('div', { className: 'actions' });
    if (this.aiming) {
      const s = el('input', { id: 'power', type: 'range', min: 0, max: 1, step: 0.01, oninput: () => { this.power = +s.value; } }); s.value = this.power;
      kids.push(el('label', { className: 'set' }, 'Power', s));
      act.append(el('button', { className: 'primary', textContent: 'Shoot', onclick: () => this.shoot() }), el('button', { className: 'ghost', textContent: this.top || this.placing ? 'Cue view' : 'View from above', onclick: () => { this.top = !(this.top || this.placing); this.placing = false; this.render(); } }));
      kids.push(act, el('p', { className: 'hint', textContent: 'Drag to aim. A and D nudge it. Hold Space to charge, let go to shoot.' }));
    } else if (v.shooter === this.me && !rolling) act.append(el('button', { className: 'primary', textContent: 'Take your shot', onclick: () => this.onReturn() }));
    if (act.children.length && !this.aiming) kids.push(act);
    const foot = el('div', { className: 'actions' });
    if (mine && !rolling && (v.winner !== null || v.solo)) foot.append(el('button', { className: v.solo ? 'ghost' : 'primary', textContent: v.solo ? 'Rack again' : 'Rematch', onclick: () => this.send('game', { table: v.id, a: 'rematch' }) }));
    if (!mine && v.seats.includes(null)) foot.append(el('button', { className: 'primary', textContent: 'Join in', onclick: () => this.send('join-table', { table: v.id }) }));
    foot.append(el('button', { className: 'ghost', textContent: mine ? 'Leave game' : 'Stop watching', onclick: () => { if (mine) this.send('leave-table', { table: v.id }); this.hide(); } }));
    kids.push(foot);
    if (v.solo && mine) kids.push(el('p', { className: 'hint', textContent: 'Practising alone. The match starts when a friend joins: 2 players, or 4 in teams.' }));
    this.root.replaceChildren(...kids);
  }
}
