// Playing the arcade cabinets and boxing: screens, the lobby, buttons and the ring.
// The games themselves run on the server; this sends button presses and draws.
import * as THREE from 'three';
import { Avatar } from './avatar.js';
import { PAD, STYLES, CAST } from './brawl.js';
import { RING, RIVALS } from './boxing.js';
import { drawMaze, mazeTitle, MAZE_SIZE, GHOSTS, MUNCH } from './maze-draw.js';
import { BrawlScreen, brawlTitle, castLook } from './brawl-draw.js';
import { cleanLook } from './looks.js';

const KEYS = { KeyW: PAD.U, ArrowUp: PAD.U, KeyS: PAD.D, ArrowDown: PAD.D, KeyA: PAD.L, ArrowLeft: PAD.L, KeyD: PAD.R, ArrowRight: PAD.R, KeyJ: PAD.A, KeyK: PAD.B, KeyL: PAD.C, Space: PAD.S, ShiftLeft: PAD.X, ShiftRight: PAD.X };
export const CAB_NAMES = { maze: 'Munch!', brawl: 'Bali Brawl', box: 'Boxing' };
const HELP = {
  maze: ['W A S D or arrows to steer', 'Eat every dot. A big dot lets you eat the ghosts for a bit.', 'With friends you have 4 minutes to clear the maze.'],
  brawl: ['A D move, W jump, S crouch', 'J punch, K kick, L special', 'Hold away from them to block', 'S + K sweeps low, D + J up close throws', 'L with D rushes, with W rises, with S at full meter goes super'],
  box: ['W A S D to move', 'J jab, K cross, L uppercut. Add A or D for a hook', 'Hold Space to guard', 'Shift + A or D to slip a punch, then hit back harder'],
};
const HELP_TOUCH = { maze: ['Push the stick or swipe to steer', HELP.maze[1]], brawl: ['Hold away from them to block. Down + Kick sweeps, forward + Punch up close throws.', 'Special changes with the stick: forward rushes, up rises, down goes super at full meter.', 'Turn your phone sideways for a bigger picture.'], box: ['Push the stick sideways while punching for a hook.', 'Dodge while pushing sideways to slip, then hit back harder.'] };
const BUTTONS = { maze: [], brawl: [['Punch', PAD.A], ['Kick', PAD.B], ['Special', PAD.C]], box: [['Jab', PAD.A], ['Cross', PAD.B], ['Upper', PAD.C], ['Guard', PAD.S], ['Dodge', PAD.X]] };
const RIVAL_LOOK = [{ hair: 'buzz', top: 'tank', topColor: '#93a583', skin: '#d19a6c' }, { hair: 'cornrows', top: 'none', skin: '#96603a', bottomColor: '#f7b733' }, { hair: 'mohawk', top: 'none', body: 'broad', beard: 'full', skin: '#5e3721', bottomColor: '#14100f', chain: 'gold' }];
const CORNER = ['#c8372f', '#2c5fb8'];

export class ArcadeUI {
  constructor({ scene, materials, cabs, el, root, stick, touch, send, sound, self, nameOf, lookOf, me, near, sweat, toast }) {
    Object.assign(this, { scene, materials, el, root, stick, touch, send, sound, self, nameOf, lookOf, me, near, sweat, toast });
    this.views = new Map(); this.mine = null; this.bits = 0; this.held = 0; this.tap = 0; this.floats = []; this.t = 0;
    this.canvas = root.querySelector('canvas'); this.lobby = root.querySelector('#lobby'); this.pads = root.querySelector('#pads'); this.box = root.querySelector('#boxbar');
    this.cabs = cabs.map((c, i) => {
      const cv = document.createElement('canvas'); [cv.width, cv.height] = c.game === 'maze' ? [285, 351] : [480, 270];
      const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(c.screen.w, c.screen.h), new THREE.MeshBasicMaterial({ map }));
      m.position.set(c.screen.x, c.screen.y, c.screen.z); m.rotation.y = c.ry; scene.add(m);
      return { ...c, cv, map, m, at: i * 0.03, brawl: c.game === 'brawl' ? new BrawlScreen() : null };
    });
    this.big = new BrawlScreen();
    this.bot = null;
    root.querySelector('#cableave').onclick = () => this.leave();
    this.canvas.addEventListener('pointerdown', (e) => { this.swipe = [e.clientX, e.clientY]; });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.swipe || this.game !== 'maze') return;
      const dx = e.clientX - this.swipe[0], dy = e.clientY - this.swipe[1];
      if (Math.hypot(dx, dy) < 22) return;
      this.press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? PAD.R : PAD.L) : dy > 0 ? PAD.D : PAD.U); this.swipe = [e.clientX, e.clientY];
    });
    addEventListener('pointerup', () => { this.swipe = null; });
  }

  get view() { return this.mine && this.views.get(this.mine); }
  get game() { return this.view?.game; }
  get slot() { return this.view ? this.view.seats.indexOf(this.me()) : -1; }
  get live() { const v = this.view; return !!v && !['lobby', 'over'].includes(v.ph); }
  get covers() { return !!this.mine && this.game !== 'box'; } // the overlay hides the villa completely
  spot() { const c = this.cabs.find((q) => q.id === this.mine); return c && { ...c.stand[Math.max(0, this.slot)], ry: c.ry + Math.PI }; }

  set(v, ev = [], refused) {
    if (refused) this.toast('That one is full right now');
    const old = this.views.get(v.id), now = performance.now(), was = this.mine;
    v.at = now; v.gap = old ? Math.min(90, Math.max(16, now - old.at)) : 33; v.old = old && old.ph === v.ph ? old : null; if (old) old.old = null;
    this.views.set(v.id, v);
    if (v.seats.includes(this.me())) this.mine = v.id; else if (this.mine === v.id) this.mine = null;
    const cab = this.cabs.find((c) => c.id === v.id);
    for (const e of ev) this.event(v, cab, e);
    if (was !== this.mine) { this.root.hidden = !this.mine; this.root.className = this.mine ? `is-${v.game}` : ''; document.body.classList.toggle('incab', !!this.mine); this.held = this.tap = 0; if (this.mine) { this.makePads(); this.bits = -1; this.pad(); } }
    if (this.mine === v.id || was === v.id) this.showLobby();
    if (v.game === 'box') this.ringBot(v);
  }
  event(v, cab, e) {
    const mine = v.id === this.mine, near = mine ? 1 : v.game === 'box' ? this.near(RING.x, RING.y, RING.z) : this.near(cab.x, cab.y, cab.z) ** 2 * 0.35;
    this.sound.arcade(e[0], near, e[1]);
    if (v.game === 'brawl') { if (mine) this.big.event(e); cab.brawl.event(e); }
    if (v.game === 'maze' && mine && e[3] > 0) this.floats.push({ s: e[3], x: e[1], y: e[2], t: 0 });
    if (v.game === 'box') {
      const f = v.f[e[1]], [n] = e;
      if (f && ['hit', 'heavy', 'counter', 'break'].includes(n)) this.sweat(RING.x + f[0], RING.y + 1.6, RING.z + f[1], n === 'hit' ? 5 : 14, n === 'hit' ? 1.2 : 2.2);
      const i = this.mine === v.id ? this.slot : -1;
      if (i >= 0) { if (n === 'counter') this.toast(e[1] === i ? 'Caught by a counter!' : 'Counter punch!'); if (n === 'break') this.toast(e[1] === i ? 'Your guard broke!' : 'Guard broken!'); if (n === 'dodge' && e[1] === i) this.toast('Slipped it! Hit back now'); }
    }
  }
  reset() { this.mine = null; this.root.hidden = true; document.body.classList.remove('incab'); }
  leave() { if (this.mine) this.send('cab-leave'); }

  // ---------- buttons ----------
  makePads() {
    this.pads.replaceChildren();
    if (!this.touch) return;
    for (const [name, bit] of BUTTONS[this.game]) {
      const b = this.el('button', { textContent: name, className: `p${bit}` });
      b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); this.held |= bit; this.pad(); };
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { this.held &= ~bit; this.pad(); };
      this.pads.append(b);
    }
  }
  key(e, down) { // true when the press was for the game
    const bit = KEYS[e.code];
    if (!this.mine) return false;
    if (down && e.code === 'Space' && !this.live) { this.send('cab-do', { a: 'start' }); return true; }
    if (!bit) return false;
    this.keysDown = down ? (this.keysDown || 0) | bit : (this.keysDown || 0) & ~bit;
    this.pad();
    return true;
  }
  clear() { this.keysDown = 0; this.held = 0; }
  press(bit) { this.tap |= bit; this.pad(); this.tap = 0; this.pad(); }
  mouse(button, down) { const bit = button === 2 ? PAD.B : button === 0 ? PAD.A : 0; if (down) this.held |= bit; else this.held &= ~bit; this.pad(); }
  pad() {
    if (!this.mine) return;
    const s = this.stick, b = (this.keysDown || 0) | this.held | this.tap | (s.x > 0.4 ? PAD.R : s.x < -0.4 ? PAD.L : 0) | (s.y > 0.45 ? PAD.D : s.y < -0.45 ? PAD.U : 0);
    if (b !== this.bits) { this.bits = b; this.send('pad', { b }); }
  }

  // ---------- before and after a game ----------
  title(v) {
    const i = v.seats.indexOf(this.me()), said = (n) => (v.seats[n] === null ? this.rivalName(v, n) : this.nameOf(v.seats[n]));
    if (v.ph !== 'over') return null;
    if (v.game === 'maze') { if (v.solo) return `Game over. You scored ${v.sc}`; const meMunch = v.who[0] === this.me(); return v.winner === 'ghosts' && v.left === 0 ? (meMunch ? 'Out of time. The ghosts win' : 'Time is up. The ghosts win!') : v.winner === 'muncher' ? (meMunch ? 'You ate the lot. You win!' : `${this.nameOf(v.who[0])} cleared the maze`) : meMunch ? 'The ghosts got you' : 'The ghosts win!'; }
    if (v.game === 'brawl' && v.solo) return v.winner === i ? 'You beat everyone. Champion of Bali!' : `${said(v.winner)} beat you`;
    return `${v.winner === i ? 'You win' : `${said(v.winner)} wins`}${v.how ? ` ${v.how}` : '!'}`;
  }
  rivalName(v, n) { return v.game === 'brawl' ? CAST[Math.min(v.stage, CAST.length - 1)].name : RIVALS[v.rival].name; }
  showLobby() {
    const v = this.view, { el } = this;
    this.lobby.hidden = !v || this.live;
    const wait = v?.game === 'maze' && this.live && !v.who.includes(this.me()), note = this.root.querySelector('#cabnote');
    note.hidden = !wait; if (wait) note.textContent = `${this.nameOf(v.who[0])} is playing. You're in as soon as this game ends.`;
    if (!v || this.live) { this.shown = ''; return; }
    const key = JSON.stringify([v.id, v.seats, v.ph, v.boss, v.pick, v.rival, v.wins, v.stage, v.winner, v.best, v.seats.map((s) => s && this.nameOf(s))]);
    if (key === this.shown) return;
    this.shown = key;
    const n = v.seats.filter((s) => s !== null).length, me = this.me(), i = v.seats.indexOf(me), act = (a, x) => { this.send('cab-do', { a, v: x }); document.activeElement?.blur?.(); };
    const person = (s, k) => {
      const muncher = v.game === 'maze' && s !== null && s === v.boss, wins = s !== null && (v.game === 'maze' ? v.wins[s] : v.wins[k]);
      const role = v.game === 'maze' ? (s === null ? '' : n === 1 ? 'Muncher' : muncher ? 'Muncher' : 'Ghost') : v.game === 'brawl' && s !== null ? STYLES[v.pick[k]].name : v.game === 'box' ? ['Red corner', 'Blue corner'][k] : '';
      const row = el('div', { className: `seat${s === null ? ' empty' : ''}` }, el('i'), el('span', { textContent: s === null ? (v.game === 'maze' ? 'Open spot' : n === 1 ? `${this.rivalName(v, k)} (computer)` : 'Open spot') : s === me ? 'You' : this.nameOf(s) }), el('small', { textContent: [role, wins ? `${wins} won` : ''].filter(Boolean).join(', ') }));
      row.firstChild.style.background = s === null ? '' : v.game === 'maze' ? (muncher || n === 1 ? MUNCH : GHOSTS[k % 4]) : v.game === 'brawl' ? STYLES[v.pick[k]].color : CORNER[k];
      return row;
    };
    const kids = [el('h2', { textContent: this.title(v) || CAB_NAMES[v.game] }), el('div', { className: 'seats' }, ...v.seats.map(person))];
    const choose = (list, on, a) => el('div', { className: 'choose' }, ...list.map(([name, sub], k) => el('button', { className: k === on ? 'on' : '', onclick: () => act(a, k) }, name, el('small', { textContent: sub }))));
    if (v.game === 'brawl') kids.push(choose(STYLES.map((s) => [s.name, s.about]), v.pick[i], 'pick'));
    if (v.game === 'box' && n === 1) kids.push(choose(RIVALS.map((r, k) => [r.name, ['Easy', 'Medium', 'Hard'][k]]), v.rival, 'rival'));
    if (v.game === 'maze' && n > 1 && v.boss !== me && v.ph === 'lobby') kids.push(el('button', { className: 'ghost', textContent: "I'll be the muncher", onclick: () => act('boss') }));
    if (v.game === 'maze' && n === 1 && v.best.length) kids.push(el('p', { className: 'hint', textContent: `Best today: ${v.best.slice(0, 3).map((b) => `${b.name} ${b.sc}`).join(', ')}` }));
    const again = v.ph === 'over', label = again ? (v.game === 'maze' && !v.solo && n > 1 ? 'Swap roles and go again' : v.game === 'brawl' && v.solo && v.winner !== i ? 'Try again' : 'Play again') : n > 1 ? 'Start' : v.game === 'maze' ? 'Play alone' : `Fight ${this.rivalName(v)}`;
    kids.push(el('button', { className: 'primary', onclick: () => act('start') }, label, this.touch ? '' : el('kbd', { textContent: 'Space' })));
    if (n === 1) kids.push(el('p', { className: 'hint', textContent: v.game === 'maze' ? 'Friends can walk up and join. One munches, up to three are ghosts.' : v.game === 'box' ? 'A friend can take the other corner.' : 'A friend can walk up and challenge you.' }));
    if (!again) kids.push(el('ul', {}, ...(this.touch ? HELP_TOUCH : HELP)[v.game].map((s) => el('li', { textContent: s }))));
    this.lobby.replaceChildren(...kids);
  }

  // ---------- drawing ----------
  // Where actor i is now, sliding between the last two updates.
  slide(v, list, i, jump) {
    const b = v[list][i], a = v.old?.[list]?.[i];
    if (!a || Math.hypot(a[0] - b[0], a[1] - b[1]) > jump) return { x: b[0], y: b[1], k: 1, a: b, b };
    const k = Math.min(1, (performance.now() - v.at) / v.gap);
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, k, a, b };
  }
  paint(g, w, h, v, brawl, dt, mine) {
    if (v.game === 'maze') return drawMaze(g, w, h, v, (i) => this.slide(v, 'a', i, 3), { names: v.who.map((q) => (q === null || q === undefined ? null : q === this.me() ? 'You' : this.nameOf(q))), floats: mine ? this.floats : [], me: mine ? v.who.indexOf(this.me()) : -1 });
    const name = (s, i) => (s === null ? this.rivalName(v, i) : s === this.me() ? 'You' : this.nameOf(s));
    brawl.draw(g, w, h, v, (i) => this.slide(v, 'f', i, 200), { names: v.seats.map(name), looks: v.seats.map((s) => (s === null ? castLook(Math.min(v.stage, CAST.length - 1)) : cleanLook(this.lookOf(s)))), dt });
  }
  update(dt, lite) {
    this.t += dt;
    for (const f of this.floats) f.t += dt * 1.1;
    this.floats = this.floats.filter((f) => f.t < 1);
    const v = this.view;
    if (v) this.pad();
    if (this.covers) {
      const c = this.canvas, r = c.parentElement.getBoundingClientRect(), tall = innerWidth <= 760, flat = innerHeight <= 500, ratio = v.game === 'maze' ? MAZE_SIZE[0] / MAZE_SIZE[1] : 16 / 9, W = r.width - (tall ? 0 : 32), H = flat ? r.height : tall ? r.height * (v.game === 'maze' ? 0.62 : 0.5) : r.height - 146, w = Math.round(Math.min(W, H * ratio)), h = Math.round(w / ratio), d = Math.min(devicePixelRatio || 1, lite ? 1 : 2);
      if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); c.style.width = `${w}px`; c.style.height = `${h}px`; }
      const g = c.getContext('2d');
      if (v.ph === 'lobby') { if (v.game === 'maze') mazeTitle(g, c.width, c.height); else brawlTitle(g, c.width, c.height, this.big); } else this.paint(g, c.width, c.height, v, this.big, dt, true);
      return;
    }
    const pace = lite ? 0.25 : 0.07;
    for (const c of this.cabs) { // live screens on the cabinets nearby
      if (this.near(c.x, c.y, c.z) < 0.55 || (c.at += dt) < pace) continue;
      const w = this.views.get(c.id), g = c.cv.getContext('2d');
      if (!w || w.ph === 'lobby') { if (c.game === 'maze') mazeTitle(g, c.cv.width, c.cv.height); else brawlTitle(g, c.cv.width, c.cv.height, c.brawl); } else this.paint(g, c.cv.width, c.cv.height, w, c.brawl, c.at, false);
      c.at = 0; c.map.needsUpdate = true;
    }
    if (v?.game === 'box') this.showBars(v);
  }

  // ---------- the ring ----------
  boxer(id) { // where someone is in the ring, or null
    const v = this.views.get('ring'), i = v ? v.seats.indexOf(id) : -1;
    return i < 0 ? null : this.corner(v, i);
  }
  corner(v, i) {
    const s = this.slide(v, 'f', i, 1.6), [, , r0] = s.a, [, , r1, a] = s.b;
    return { x: RING.x + s.x, y: RING.y + 0.012, z: RING.z + s.y, r: r0 + Math.atan2(Math.sin(r1 - r0), Math.cos(r1 - r0)) * s.k, a: a === 'cross' ? 'rightx' : a, color: CORNER[i], i }; // 'cross' is already a way of sitting
  }
  ringBot(v) {
    const i = v.seats.indexOf(null), want = i >= 0 && v.seats.some((s) => s !== null) && v.f.length;
    if (!want) { this.bot?.dispose(); this.bot = null; return; }
    if (!this.bot) { this.bot = new Avatar(cleanLook(RIVAL_LOOK[v.rival]), this.materials); this.scene.add(this.bot.root); this.bot.rival = v.rival; }
    if (this.bot.rival !== v.rival) { this.bot.rival = v.rival; this.bot.setLook(cleanLook(RIVAL_LOOK[v.rival])); }
    this.bot.gloves(CORNER[i]); this.bot.i = i;
  }
  updateBot(dt) {
    if (!this.bot) return;
    const q = this.corner(this.views.get('ring'), this.bot.i);
    this.bot.root.position.set(q.x, q.y, q.z); this.bot.root.rotation.y = q.r; this.bot.update(dt, q.a);
  }
  camera(pos, look, dt) { // over your own shoulder, on your opponent
    const v = this.view, me = this.corner(v, this.slot), o = this.corner(v, 1 - this.slot), dx = o.x - me.x, dz = o.z - me.z, d = Math.hypot(dx, dz) || 1;
    const a = Math.atan2(dx, dz), y = (this.camYaw = this.camYaw === undefined ? a : this.camYaw + Math.atan2(Math.sin(a - this.camYaw), Math.cos(a - this.camYaw)) * (1 - Math.exp(-dt * 7)));
    const s = Math.sin(y), c = Math.cos(y), tall = innerWidth < innerHeight, back = tall ? 2.9 : 1.75, side = tall ? 1.35 : 1.9;
    pos.set(me.x - s * back - c * side, me.y + (tall ? 2.35 : 2.0), me.z - c * back + s * side);
    const f = Math.min(1.3, d * 0.62);
    look.set(me.x + s * f, me.y + (o.a === 'down' ? 0.8 : 1.12), me.z + c * f);
  }
  showBars(v) {
    const B = (this.bars ||= [0, 1].map((i) => { const { el } = this, q = { name: el('b'), hp: el('i'), en: el('u'), downs: el('small') }; q.root = el('div', { className: `corner c${i}` }, el('div', {}, q.name, q.downs), el('div', { className: 'hp' }, q.hp), el('div', { className: 'en' }, q.en)); return q; }));
    if (!this.clockEl) { this.clockEl = this.el('div', { className: 'bell' }, this.el('b'), this.el('small')); this.sayEl = this.el('div', { id: 'ringsay' }, this.el('b'), this.el('p'), this.el('div', { className: 'rise' }, this.el('i'))); this.box.replaceChildren(B[0].root, this.clockEl, B[1].root, this.sayEl); }
    v.f.forEach((f, i) => { const s = v.seats[i]; B[i].name.textContent = s === null ? (v.seats.some((q) => q !== null) ? this.rivalName(v) : '') : s === this.me() ? 'You' : this.nameOf(s); B[i].hp.style.width = `${f[4]}%`; B[i].en.style.width = `${f[5]}%`; B[i].downs.textContent = f[6] ? `Down ${f[6]}` : ''; });
    this.clockEl.firstChild.textContent = v.clock; this.clockEl.lastChild.textContent = `Round ${v.round}`;
    const i = this.slot, down = v.ph === 'count', mine = down && v.floored === i;
    let big = '', small = '';
    if (v.ph === 'intro') { big = v.tm > 0.6 ? `Round ${v.round}` : 'Box!'; } else if (down) { big = v.count || 'Down!'; small = mine ? (this.touch ? 'Tap Jab as fast as you can to get up' : 'Mash Space to get up') : 'Will they beat the count?'; } else if (v.ph === 'rest') { big = 'Break'; small = 'Catch your breath'; }
    const [b, p, r] = this.sayEl.children;
    if (b.textContent !== String(big)) b.textContent = big;
    p.textContent = small; r.hidden = !mine; r.firstChild.style.width = `${(v.f[i]?.[7] || 0) * 100}%`;
  }
}
