import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Builder } from './builder.js';
import { buildHouse, POOL } from './house.js';
import { Environment, buildLandscape, bakeLamps, lampLit } from './environment.js';
import { World } from './physics.js';
import { Avatar, EMOTES, isPose } from './avatar.js';
import { DEFAULT_LOOK, cleanLook, randomLook } from './looks.js';
import { Net } from './net.js';
import { Sound, TRACKS } from './audio.js';
import { Tables, GamePanel, GAME_NAMES } from './games-ui.js';
import { Cinema, FILMS } from './cinema.js';
import { styleEditor } from './style-ui.js';
import { SkiFleet, SeaPark, rideSki, DOCK } from './jetski.js';
import { PoolGame } from './pool-view.js';
import { WEATHER } from './weather.js';
import { SEA_Y, shoreLine } from './waves.js';
import { KartFleet, Board, lapText } from './karts.js';
import { rideKart, place, shove, spot, TRACK } from './track.js';
import { Hoops } from './hoops.js';
import { BOARDS } from './yard.js';
import { ArcadeUI, CAB_NAMES } from './arcade-ui.js';
import { RING } from './boxing.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('villa.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('villa.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 200); }); // let the loading screen paint

// ---------- scene ----------
const canvas = $('view');
let quality = store.get('quality', touch ? 'low' : 'high');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = quality !== 'lite';
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.08, 1800);

const house = buildHouse(new Builder()), world = new World(house.colliders);
const lamps = bakeLamps(house.lights, world, house.yardLights);
const mat = {
  land: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  solid: lampLit(new THREE.MeshLambertMaterial({ vertexColors: true }), lamps),
  leaf: lampLit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), lamps),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  glass: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.13, depthWrite: false }),
};
for (const b of [house, buildLandscape()]) for (const k of b.buckets.keys()) {
  const m = new THREE.Mesh(b.geometry(k), mat[k]);
  m.castShadow = k === 'solid' || k === 'leaf'; m.receiveShadow = m.castShadow || k === 'land'; // terrain only receives: a thin sheet would shadow itself
  if (k === 'glass') m.renderOrder = 2;
  scene.add(m);
  b.buckets.get(k).p = b.buckets.get(k).n = b.buckets.get(k).c = null;
}
const env = new Environment(scene, lamps, quality, house.colliders);
const waves = env.waves, fleet = new SkiFleet(scene, mat, waves, env.u), park = new SeaPark(scene, mat, waves), karts = new KartFleet(scene, mat);
const lapBoard = new Board(scene, BOARDS.laps), hoopBoard = new Board(scene, BOARDS.hoops);
const tables = new Tables(scene, house.tables, mat);
const cinema = new Cinema(scene, house.anchors.cinema);

// light-up dance floor
const D = house.anchors.dance, tileCount = D.n * D.m;
const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(D.s - 0.05, 0.03, D.s - 0.05), new THREE.MeshBasicMaterial(), tileCount);
for (let i = 0; i < tileCount; i++) tiles.setMatrixAt(i, new THREE.Matrix4().setPosition(D.x + ((i % D.n) - (D.n - 1) / 2) * D.s, D.y, D.z + (((i / D.n) | 0) - (D.m - 1) / 2) * D.s));
scene.add(tiles);
const tint = new THREE.Color();

let composer, bloom;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, { high: 1.75, low: 1.1, lite: 0.7 }[quality]));
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w < h ? 74 : 62;
  if (composer) { composer.dispose(); composer = null; }
  if (quality === 'high') {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass((bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.3, 0.6, 1)));
    composer.addPass(new OutputPass());
    composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
  }
  frameJoin(); camera.updateProjectionMatrix();
}
function setQuality(q, save = true) { quality = q; if (save) store.set('quality', q); env.setQuality(q); renderer.shadowMap.enabled = q !== 'lite'; for (const m of [mat.solid, mat.leaf, mat.land]) m.needsUpdate = true; resize(); }

// ---------- state ----------
const net = new Net(new URLSearchParams(location.search).get('room'));
const sound = new Sound();
sound.volume = store.get('volume', sound.volume);
const people = new Map(), taken = new Map(); // id -> person, seat id -> person id
let look = cleanLook(store.get('look', DEFAULT_LOOK)), joined = false, wantJoin = null, me = null, avatar;
const clock = { hour: 16.6, at: performance.now(), day: 900, music: 1, film: 0, weather: 'sunny', auto: true, now: 0 };
const seaTime = () => ((clock.now + performance.now() - clock.at) / 1000) % 36000; // shared by everyone, so waves line up
const hourNow = () => (clock.hour + (performance.now() - clock.at) / 1000 / clock.day * 24) % 24;
const setWorld = (w) => { env.weather.set(w.weather, !joined); Object.assign(clock, w, { at: performance.now() }); sound.track = w.music; cinema.film = w.film; };

const self = { x: 0, y: 0, z: 0, vy: 0, grounded: true, swim: false, ry: Math.PI, seat: null, emote: null, emoteEnd: 0, back: null, action: 'idle', ski: null, driving: false, kart: null };
const cam = { yaw: Math.PI, pitch: 0.16, dist: 4, cur: 4, y: 0 };

// ---------- join screen ----------
avatar = new Avatar(look, mat);
scene.add(avatar.root);
const STAGE = new THREE.Vector3(0, 0, -15.6);
avatar.root.position.copy(STAGE); avatar.root.rotation.y = Math.PI;
let spin = Math.PI;
function frameJoin() {
  if (joined) return camera.clearViewOffset();
  const w = innerWidth, h = innerHeight, tall = w <= 760;
  // keep the character centred in the space the panel leaves free
  camera.setViewOffset(w, h, tall ? 0 : -(458 / 2), tall ? h * 0.29 : 0, w, h);
}
const setLook = (l) => { look = cleanLook(l); store.set('look', look); avatar.setLook(look); if (joined) net.send('look', { look }); };
let redraw = styleEditor($('tabs'), $('options'), () => look, setLook);
$('random').onclick = () => { setLook(randomLook()); redraw(); };
$('name').value = store.get('name', '');
$('join').onsubmit = (e) => {
  e.preventDefault();
  const name = $('name').value.trim();
  if (!name) return $('name').focus();
  store.set('name', name);
  wantJoin = name;
  sound.start();
  $('name').blur();
  net.send('join', { name, look });
};

// ---------- people ----------
function addPerson(p) {
  removePerson(p.id);
  const mine = p.id === me, a = mine ? avatar : new Avatar(p.look, mat);
  if (!mine) scene.add(a.root);
  const tag = el('div', { className: 'tag' }, el('b', { textContent: p.name }));
  $('labels').append(tag);
  const q = { ...p, avatar: a, tag, px: p.x, py: p.y, pz: p.z, pr: p.r, action: p.a };
  people.set(p.id, q);
  if (p.seat !== null) taken.set(p.seat, p.id);
  $('count').textContent = people.size;
  return q;
}
function removePerson(id) {
  const p = people.get(id);
  if (!p) return;
  if (id !== me) p.avatar.dispose();
  p.tag.remove(); people.delete(id);
  for (const [s, who] of taken) if (who === id) taken.delete(s);
  $('count').textContent = people.size;
}
const nameOf = (id) => people.get(id)?.name || 'Guest';

function log(text, who) {
  const li = el('li', who ? {} : { className: 'note' });
  if (who) li.append(el('b', { textContent: who }));
  li.append(text);
  $('log').append(li);
  while ($('log').children.length > 7) $('log').firstChild.remove();
  setTimeout(() => li.classList.add('old'), 14000);
}

// ---------- network ----------
net.on.hello = (m) => {
  setWorld(m.world);
  $('here').textContent = m.here.length ? `Home right now: ${m.here.slice(0, 5).join(', ')}${m.here.length > 5 ? ` and ${m.here.length - 5} more` : ''}` : 'Nobody home yet. Be the first in.';
  $('offline').hidden = true;
  if (joined) net.send('join', { name: wantJoin, look }); // we dropped out: walk back in
};
net.on.full = () => { $('here').textContent = 'The villa is full right now (24 people). Try again in a bit.'; };
net.on.welcome = (m) => {
  for (const id of [...people.keys()]) removePerson(id);
  taken.clear();
  me = m.id;
  setWorld(m.world);
  const again = joined;
  addPerson({ id: me, name: m.name, look, x: 0, y: 0, z: 6, r: Math.PI, a: 'idle', seat: null });
  m.players.forEach(addPerson);
  pool.forget(); self.ski = self.kart = null; race = null; hoops.reset(); $('speed').hidden = $('laps').hidden = true;
  m.tables.forEach(showTable);
  m.skis.forEach((k) => net.on.ski({ s: k, quiet: true }));
  m.karts.forEach((k) => net.on.kart({ k, quiet: true })); m.balls.forEach((b) => hoops.set(b, me));
  showLaps(m.laps); hoopBoard.draw('Hoops today', m.points.map((p) => [p.name, `${p.points}`]), 'No buckets yet');
  self.seat = null; panel.hide(); pool.hide(); arcade.reset(); m.cabs.forEach((v) => net.on.cab({ v }));
  if (again) return;
  joined = true;
  const spot = findSpot(0, 0, 5.6) || { x: 0, y: 0, z: 5.6 };
  Object.assign(self, spot, { vy: 0, ry: Math.PI });
  cam.y = self.y;
  $('join').hidden = true; $('hud').hidden = false;
  frameJoin(); camera.updateProjectionMatrix();
  log(touch ? 'Welcome! Use the stick to walk and drag to look.' : 'Welcome! WASD to walk, mouse to look, E to use things.');
};
net.on.in = (m) => { addPerson(m.p); log(`${m.p.name} came in`); };
net.on.out = (m) => { log(`${nameOf(m.id)} left`); removePerson(m.id); };
net.on.s = (m) => { for (const [id, x, y, z, r, a] of m.l) { const p = people.get(id); if (p && id !== me) Object.assign(p, { x, y, z, r, a }); } for (const [id, ...at] of m.k || []) { const k = fleet.items[id]; if (k.driver !== me) k.to = at; } for (const [id, ...at] of m.c || []) { const k = karts.items[id]; if (k.driver !== me) k.to = at; } };
net.on.kart = (m) => {
  if (!m.k) return;
  const k = karts.items[m.k.id], mine = k.driver === me;
  if (m.refused) return log('Someone just took that kart.');
  k.driver = m.k.driver;
  if (k.driver === me) {
    if (self.seat) leaveSeat(false);
    place(k, -9 - k.id * 5, 4.4); k.run = -1e6; k.to = null; k.t0 = 0; k.last = 0;
    Object.assign(self, { kart: k, emote: null }); pool.hide(); cam.yaw = k.yaw; cam.pitch = 0.24; cam.dist = 4.6;
    log(touch ? 'Push the stick to drive. Hold Drift in corners for a boost.' : 'W to go, A and D to steer, S to brake. Hold Space in corners to drift, let go for a boost. R starts a race.');
  } else if (k.driver === null || m.quiet) { [k.x, k.y, k.z, k.yaw, k.pitch, k.roll] = m.k.at; k.to = null; k.spd = k.slide = 0; if (mine && self.kart === k) self.kart = null; }
};
let race = null;
net.on.race = (m) => {
  race = { at: performance.now() + m.in, laps: m.laps, lap: 0, in: m.grid.includes(me), said: 9 };
  log(`${m.by === me ? 'You' : nameOf(m.by)} started a race: ${m.laps} laps`);
  if (race.in && self.kart) { const i = m.grid.indexOf(me); place(self.kart, -6 - i * 4.5, i % 2 ? 2.4 : -2.4); self.kart.run = -1e6; self.kart.t0 = 0; cam.yaw = self.kart.yaw; }
};
net.on.laps = (m) => { showLaps(m.laps); if (m.record) toast(m.id === me ? `New lap record! ${lapText(m.ms)}` : `${nameOf(m.id)} set a lap record: ${lapText(m.ms)}`); };
net.on.finish = (m) => { const th = ['1st', '2nd', '3rd'][m.place - 1] || `${m.place}th`; log(`${m.id === me ? 'You' : nameOf(m.id)} finished ${th} of ${m.of}`); if (m.id === me) { toast(m.place === 1 ? 'You won the race!' : `You finished ${th}`); sound.click('win'); if (race) race.in = false; } };
const showLaps = (l) => { record = l[0]?.ms || 0; lapBoard.draw('Lap records', l.map((q) => [q.name, lapText(q.ms)]), 'No laps yet. Hop in a kart!'); };
let record = 0;
net.on.ball = (m) => { const had = hoops.items[m.b.id].holder; hoops.set(m.b, me); if (m.b.holder === me && had === null && !hoops.told) { hoops.told = true; log(touch ? 'Hold Shoot and let go in the green. Get close for a dunk.' : 'Hold Space and let go in the green to shoot. Get close for a dunk. E to pass.'); } if (m.by && had !== null && had !== undefined && had !== m.by && m.b.holder === m.by) { if (had === me) toast(`${nameOf(m.by)} stole the ball`); else if (m.by === me) toast('Stolen!'); } };
net.on.steal = () => toast('Missed the steal');
net.on.bucket = (m) => {
  hoopBoard.draw('Hoops today', m.points.map((p) => [p.name, `${p.points}`]), '');
  const who = m.id === me ? 'You' : nameOf(m.id), what = m.far < 3 ? 'dunked it' : `hit a ${m.worth === 3 ? 'three' : 'two'} from ${m.far} m`;
  if (m.id === me || (self.z > 10 && self.x > 15)) toast(`${who} ${what}${m.streak > 2 ? `, ${m.streak} in a row!` : ''}`);
  if (m.id === me) sound.click('win');
};
net.on.ski = (m) => {
  if (!m.s) return;
  const k = fleet.items[m.s.id], was = [k.driver, k.rider].includes(me);
  k.driver = m.s.driver; k.rider = m.s.rider;
  if (m.towed || m.quiet) { [k.x, , k.z, k.yaw] = m.s.at; k.trail.length = 0; k.to = null; }
  if (k.driver === null) k.to = null; else if (k.driver !== me) k.to = m.s.at;
  const on = [k.driver, k.rider].includes(me);
  if (on) {
    if (!was && self.seat) leaveSeat(false);
    self.ski = k; self.driving = k.driver === me; k.to = self.driving ? null : k.to; k.lastWater = null;
    if (!was) { cam.yaw = k.yaw; cam.pitch = 0.2; cam.dist = 5.5; pool.hide(); if (self.driving) log(touch ? 'Push the stick to ride, all the way for full power.' : 'W to go, A and D to steer, S to brake, Shift for full power, E to hop off.'); }
  } else if (m.refused) log('That jet ski is full.');
};
net.on.cab = (m) => {
  const was = arcade.mine;
  arcade.set(m.v, m.e, m.refused);
  if (arcade.mine && !was) { document.exitPointerLock?.(); closeDrawer(); pool.hide(); self.emote = null; keys.clear(); arcade.camYaw = undefined; }
  if (was && !arcade.mine && !self.seat && !self.ski && !self.kart) { arcade.clear(); const at = was === 'ring' ? [RING.x + (self.x > RING.x ? 4.9 : -4.9), 0, RING.z + (self.x > RING.x ? 3.3 : -3.3)] : [self.x, self.y, self.z]; Object.assign(self, findSpot(...at, 4) || {}, { vy: 0, grounded: true }); cam.y = self.y; cam.yaw = self.ry; cam.dist = Math.max(cam.dist, 3); }
};
net.on.aim = (m) => { if (m.table === pool.def.id && !pool.myShot) { const l = Math.hypot(m.dx, m.dz) || 1; pool.dir = { x: m.dx / l, z: m.dz / l }; } };
net.on.bolt = (m) => { env.weather.strike(m); sound.thunder(Math.hypot(m.x - self.x, m.z - self.z) / 343, 1 - Math.hypot(m.x, m.z) / 1500); };
net.on.seat = (m) => {
  if (m.id === me) {
    if (m.taken) { log('Someone is already sitting there.'); if (self.seat) leaveSeat(false); return; }
  }
  for (const [s, who] of taken) if (who === m.id) taken.delete(s);
  if (m.seat !== null) taken.set(m.seat, m.id);
  const p = people.get(m.id);
  if (p) p.seat = m.seat;
};
net.on.table = (m) => {
  if (m.v.game === 'pool') return showTable(m.v);
  tables.set(m.v);
  if (panel.view?.id === m.v.id || m.v.seats.includes(me)) panel.show(m.v, me);
};
const showTable = (v) => (v.game === 'pool' ? pool.set(v, me) : tables.set(v));
net.on.chat = (m) => {
  const p = people.get(m.id);
  if (!p) return;
  log(m.text, p.name);
  if (m.id !== me) sound.click('chat');
  p.bubble?.remove();
  p.bubble = el('p', { textContent: m.text });
  p.tag.prepend(p.bubble);
  clearTimeout(p.bubbleTimer);
  p.bubbleTimer = setTimeout(() => p.bubble.remove(), 4000 + m.text.length * 60);
};
net.on.look = (m) => { const p = people.get(m.id); if (p && m.id !== me) p.avatar.setLook(m.look); };
net.on.world = (m) => {
  setWorld(m.world);
  const who = m.by === me ? 'You' : nameOf(m.by);
  if (m.what === 'music') log(`${who} put on: ${TRACKS[clock.music].name}`);
  if (m.what === 'film') log(`${who} put on: ${FILMS[clock.film]}`);
  if (m.what === 'weather') log(m.by ? `${who} changed the weather: ${WEATHER[clock.weather].name}` : { sunny: 'The sun is coming out', cloudy: 'Clouds are rolling in', mist: 'Mist is drifting in off the sea', rain: 'It is starting to rain', storm: 'A thunderstorm is rolling in' }[clock.weather]);
  if (m.what === 'time') log(`${who} set the time to ${clockText(clock.hour)}`);
};
net.on.note = (m) => { const p = people.get(m.id); if (p) sound.note(m.n, closeness(p.px, p.py, p.pz, 24)); };
net.on.close = () => { if (joined) $('offline').hidden = false; };

const closeness = (x, y, z, range) => Math.max(0, 1 - Math.hypot(x - self.x, (y - self.y) * 1.6, z - self.z) / range);
const clockText = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

// ---------- seats and things to use ----------
const panel = new GamePanel($('game'), { nameOf, sound, send: (t, d) => net.send(t, d), leave: (mine) => (mine ? leaveSeat() : panel.hide()) });

const poolDef = house.tables.find((t) => t.game === 'pool');
const pool = new PoolGame(scene, poolDef, mat, {
  root: $('pool'), nameOf, sound, send: (t, d) => net.send(t, d),
  near: () => !self.seat && !self.ski && Math.hypot(self.x - poolDef.x, self.z - poolDef.z) < 3.6 && Math.abs(self.y) < 0.5,
  onAim: (on) => { if (on) { document.exitPointerLock?.(); keys.clear(); self.emote = null; } else Object.assign(self, findSpot(self.x, 0, self.z) || {}); },
});
const others = () => [...people.values()].filter((p) => p.id !== me);
const hoops = new Hoops(scene, mat, {
  self, cam, sound, meter: $('meter'), send: (t, d) => net.send(t, d), others, near: (x, y, z) => closeness(x, y, z, 32),
  personAt: (id) => { if (id === me) return { x: self.x, y: self.y, z: self.z, r: self.ry, a: self.action }; const p = people.get(id); return p && { x: p.px, y: p.py, z: p.pz, r: p.pr, a: p.a }; },
});
const arcade = new ArcadeUI({
  scene, materials: mat, cabs: house.cabs, el, root: $('cab'), touch, sound, self, nameOf, me: () => me, stick: { get x() { return stick.x; }, get y() { return stick.y; } },
  send: (t, d) => net.send(t, d), near: (x, y, z) => closeness(x, y, z, 26), lookOf: (id) => (id === me ? look : people.get(id)?.look), sweat: (...a) => fleet.splash(...a), toast: (s) => toast(s),
});
let toastTimer;
function toast(text) { const t = $('toast'); t.textContent = text; t.hidden = false; t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600); }
function leaveKart() {
  const k = self.kart;
  if (!k) return;
  net.send('unkart'); self.kart = null; k.driver = null; $('speed').hidden = $('laps').hidden = true; if (race) race.in = false;
  const p = spot(-9 - k.id * 5, 4.4);
  Object.assign(k, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: 0, roll: 0, spd: 0, slide: 0, to: null });
  Object.assign(self, findSpot(p.x, 0, 46.8, 4) || { x: 0, y: 0, z: 40 }, { vy: 0, grounded: true, ry: Math.PI }); cam.y = self.y; cam.dist = 4;
}
pool.onReturn = () => { leaveSeat(); leaveKart(); if (self.ski) hopOff(); goTo(poolDef.x, 0, poolDef.z + 1.6); };

let fading = false;
function lift(x, y, z, yaw) {
  if (fading) return;
  fading = true; $('fade').classList.add('on');
  setTimeout(() => { goTo(x, y, z); cam.yaw = yaw; $('fade').classList.remove('on'); fading = false; }, 320);
}
const localUse = { 'lift-down': () => lift(14.4, DOCK.y, -23.4, Math.PI), 'lift-up': () => lift(11.8, 0, -18.9, -Math.PI / 2) };
const nearDock = (m) => Math.hypot(Math.max(DOCK.x0 - self.x, 0, self.x - DOCK.x1), Math.max(DOCK.z0 - self.z, 0, self.z - DOCK.z1)) < m;
const onDock = () => Object.assign(self, findSpot(Math.min(DOCK.x1 - 1, Math.max(DOCK.x0 + 1, self.x)), DOCK.y, -25.6, 5) || { x: 12, y: DOCK.y, z: -24 }, { vy: 0, grounded: true });
function hopOff() {
  const k = self.ski;
  if (!k) return;
  net.send('unski'); self.ski = null; $('speed').hidden = true;
  if (k.driver === me) k.driver = k.rider; else k.rider = null;
  if (k.driver === null) k.to = null;
  Object.assign(self, { x: k.x + Math.cos(k.yaw) * 1.1, z: k.z - Math.sin(k.yaw) * 1.1, y: k.y - 0.6, vy: 0, grounded: false });
  if (nearDock(4)) onDock(); else { sound.click('splash'); fleet.splash(self.x, SEA_Y + 0.3, self.z, 24, 3); }
  cam.y = self.y; cam.dist = Math.min(cam.dist, 4);
}

function findSpot(x, y, z, max = 2.6) {
  for (let r = 0; r <= max; r += 0.2) for (let k = 0; k < (r ? 14 : 1); k++) {
    const p = { x: x + Math.cos(k * 0.449) * r, z: z + Math.sin(k * 0.449) * r };
    const g = world.ground(p.x, y + 0.6, p.z, 1.6);
    if (g > -Infinity && Math.abs(g - y) < 0.75 && world.free(p.x, g, p.z)) return { x: p.x, y: g, z: p.z };
  }
  return null;
}

function sitOn(seat) {
  self.back = { x: self.x, y: self.y, z: self.z };
  self.seat = seat; self.emote = null; self.vy = 0;
  Object.assign(self, { x: seat.x, y: seat.y, z: seat.z, ry: seat.ry });
  net.send('sit', { seat: seat.id, table: seat.table, side: seat.side });
  if (seat.table) { document.exitPointerLock?.(); cam.yaw = seat.ry; cam.pitch = 0.42; cam.dist = Math.min(cam.dist, 3); }
  $('piano').hidden = !seat.piano;
}
function leaveSeat(tell = true) {
  if (!self.seat) return;
  const s = self.seat, b = self.back;
  self.seat = null;
  const spot = b && Math.hypot(b.x - s.x, b.z - s.z) < 3 ? b : findSpot(s.x, s.y - 0.45, s.z) || b || { x: 0, y: 0, z: 5.6 };
  Object.assign(self, spot, { vy: 0, grounded: true });
  if (tell) net.send('stand');
  $('piano').hidden = true;
  if (panel.side >= 0) panel.hide();
}
function goTo(x, y, z) {
  if (arcade.mine) return log('Leave the game first.');
  leaveSeat(); leaveKart(); if (self.ski) hopOff();
  const to = findSpot(x, y, z, 5);
  if (!to) return log('No room to stand there right now.');
  Object.assign(self, to, { vy: 0 }); cam.y = self.y;
  closeDrawer();
}

let target = null;
function findTarget() {
  if (arcade.mine) return null;
  if (self.ski) return { label: nearDock(4) ? 'Step onto the dock' : 'Hop off', use: hopOff };
  if (self.kart) return { label: 'Back to the paddock', use: leaveKart };
  if (pool.aiming || hoops.dunk || hoops.charge) return null;
  if (hoops.held) return { label: 'Pass', use: () => hoops.pass() };
  if (self.seat) return { label: self.seat.table ? 'Leave table' : 'Get up', use: () => leaveSeat() };
  let best = null, score = 2.1;
  const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
  const consider = (o, reach, bonus, label, use) => {
    const dx = o.x - self.x, dz = o.z - self.z, d = Math.hypot(dx, dz), up = o.y - self.y;
    if (d > reach || up < -0.9 || up > 2.3) return;
    const s = d - 0.55 * (dx * fx + dz * fz) / (d || 1) - bonus;
    if (s >= score) return;
    const from = { x: self.x, y: self.y + 1.2, z: self.z }, v = { x: dx, y: o.y + 0.3 - from.y, z: dz }, L = Math.hypot(v.x, v.y, v.z) || 1;
    if (d > 0.4 && world.ray(from, { x: v.x / L, y: v.y / L, z: v.z / L }, L) < L - 0.05) return;
    score = s; best = { label, use };
  };
  for (const s of house.seats) if (!taken.has(s.id)) consider(s, 1.75, 0, s.label, () => sitOn(s));
  for (const i of house.interacts) consider(i, i.r, 0.3, i.label, () => (i.action.startsWith('car:') ? toast(CAR_NOTES[i.action.slice(4)] || 'Look, but no driving') : localUse[i.action] ? localUse[i.action]() : i.action.startsWith('ring:') ? net.send('cab-join', { id: 'ring', slot: +i.action.slice(5) }) : net.send(i.action)));
  if (self.z > 40) for (const k of karts.items) if (k.driver === null) consider({ x: k.x, y: 0.4, z: k.z }, 4.2, 2.3, 'Drive this kart', () => net.send('kart', { id: k.id }));
  if (hoops.free()) for (const b of hoops.items) { const q = b.m.position; if (b.holder === null) consider({ x: q.x, y: Math.min(q.y, 2), z: q.z }, 2.4, 0.8, 'Grab the ball', () => net.send('grab', { id: b.id })); else if (b.holder !== me) consider({ x: q.x, y: 1, z: q.z }, 1.8, 0.2, `Steal from ${nameOf(b.holder)}`, () => net.send('grab', { id: b.id })); }
  if (self.y < -40) {
    for (const k of fleet.items) if (k.rider === null || k.driver === null) consider({ x: k.x, y: Math.max(k.y, self.y), z: k.z }, 3.6, 1.2, k.driver === null ? 'Ride jet ski' : `Hop on with ${nameOf(k.driver)}`, () => net.send('ski', { id: k.id }));
    if (self.swim && nearDock(3)) return { label: 'Climb onto the dock', use: onDock };
  }
  for (const c of house.cabs) { const v = arcade.views.get(c.id); if (v?.seats.includes(null)) consider({ x: c.x + Math.sin(c.ry) * 0.75, y: c.y + 1, z: c.z + Math.cos(c.ry) * 0.75 }, 1.7, 0.9, v.seats.some((s) => s !== null) ? `Join ${CAB_NAMES[c.game]}` : `Play ${CAB_NAMES[c.game]}`, () => net.send('cab-join', { id: c.id })); }
  const pv = pool.view;
  if (pv && !pool.open) consider({ x: self.x + Math.max(-1.3, Math.min(1.3, poolDef.x - self.x)) * 0.3, y: 1, z: self.z }, Math.abs(self.x - poolDef.x) < 2.8 && Math.abs(self.z - poolDef.z) < 2.3 ? 9 : -1, 1.3, pv.seats.includes(null) ? 'Play pool' : 'Watch pool', () => (pv.seats.includes(null) ? net.send('join-table', { table: pv.id }) : pool.watch()));
  for (const t of house.tables) { if (t.game === 'pool') continue; const v = tables.views.get(t.id); if (v && v.seats[0] !== null && v.seats[1] !== null && panel.view?.id !== t.id) consider(t, 2.4, 0.4, `Watch ${GAME_NAMES[t.game]}`, () => panel.show(v, me)); }
  return best;
}
$('prompt').onclick = () => target?.use();

// ---------- input ----------
const keys = new Set(), stick = { x: 0, y: 0 };
let jumpQueued = false;
const typing = () => document.activeElement?.matches?.('input:not([type=range]):not([type=color])');
const MOVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
addEventListener('keydown', (e) => {
  if (!joined) return;
  if (e.key === 'Escape') { if (arcade.mine && !drawer && !typing()) arcade.leave(); closeDrawer(); $('msg').blur(); return; }
  if (typing() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Enter' && !document.activeElement?.closest?.('button')) { e.preventDefault(); keys.clear(); document.exitPointerLock?.(); $('msg').focus(); return; }
  if (arcade.mine && (e.code === 'Space' || e.code.startsWith('Arrow')) && !document.activeElement?.closest?.('#drawer')) e.preventDefault();
  if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
  if (arcade.mine) { arcade.key(e, true); return; }
  keys.add(e.code);
  if (e.code === 'Space' && pool.aiming) { e.preventDefault(); document.activeElement?.blur?.(); pool.charging = true; pool.chargeT = 0; return; }
  if (e.code === 'Space' && !document.activeElement?.closest?.('#game, #drawer')) { e.preventDefault(); if (hoops.held) hoops.press(); else jumpQueued = true; }
  if (e.code === 'KeyR' && self.kart) startRace();
  if (e.code === 'KeyE') target?.use();
  if (e.code === 'KeyV') cam.dist = cam.dist > 0.6 ? 0 : 4;
  const n = /^Digit(\d)$/.exec(e.code);
  if (n) {
    const d = (+n[1] + 9) % 10;
    if (self.seat?.piano) playNote(d);
    else if (EMOTES[d]) emote(EMOTES[d]);
  }
});
const startRace = () => { if (self.kart && !(race?.in)) net.send('race'); };
$('go').onclick = (e) => { startRace(); e.currentTarget.blur(); };
// Menus, dragged text and switching windows can all swallow a key's release, which would
// leave you walking forever. Block the first two, and let go of everything on the rest.
const letGo = () => { keys.clear(); arcade.clear(); pool.charging = false; };
addEventListener('contextmenu', (e) => { if (joined && !e.target.closest?.('input')) e.preventDefault(); });
addEventListener('dragstart', (e) => e.preventDefault());
document.addEventListener('visibilitychange', letGo);
let focused = false;
const checkFocus = () => { const f = document.hasFocus(); if (focused && !f) letGo(); focused = f; };
addEventListener('keyup', (e) => { arcade.key(e, false); keys.delete(e.code); if (e.code === 'Space') hoops.release(); if (e.code === 'Space' && pool.charging) { pool.charging = false; pool.shoot(); } });
addEventListener('blur', letGo);
addEventListener('keyup', (e) => { if (e.key === 'Meta') letGo(); }); // Macs drop releases while Cmd is down
const ray = new THREE.Raycaster(), felt = new THREE.Plane(new THREE.Vector3(0, 1, 0), -poolDef.y - 0.03);
function feltPoint(e) {
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
  if (ray.ray.intersectPlane(felt, v3)) pool.point(v3.x - poolDef.x, v3.z - poolDef.z);
}
let lookedAt = 0;

const lookBy = (dx, dy, k) => { cam.yaw -= dx * k; cam.pitch = Math.min(1.35, Math.max(-1.1, cam.pitch + dy * k)); };
const drags = new Map();
canvas.addEventListener('pointerdown', (e) => {
  try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  drags.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0 });
  document.activeElement?.blur?.();
  if (arcade.mine === 'ring') { if (e.pointerType === 'mouse') arcade.mouse(e.button, true); return; }
  if (hoops.held && document.pointerLockElement === canvas) hoops.press();
  if (pool.aiming && (pool.top || pool.placing)) feltPoint(e);
});
canvas.addEventListener('pointermove', (e) => {
  lookedAt = performance.now();
  if (document.pointerLockElement === canvas) return lookBy(e.movementX, e.movementY, 0.0024);
  const d = drags.get(e.pointerId);
  if (!d) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  d.moved += Math.abs(dx) + Math.abs(dy); d.x = e.clientX; d.y = e.clientY;
  if (!joined) { spin += dx * 0.01; return; }
  if (arcade.mine) return;
  if (pool.aiming) { if (pool.top || pool.placing) feltPoint(e); else pool.turnBy(-dx * (e.shiftKey ? 0.0006 : 0.0025)); return; }
  lookBy(dx, dy, e.pointerType === 'touch' ? 0.006 : 0.005);
});
const endDrag = (e) => {
  const d = drags.get(e.pointerId);
  drags.delete(e.pointerId);
  if (arcade.mine) { if (e.pointerType === 'mouse') arcade.mouse(e.button, false); return; }
  if (hoops.charge && document.pointerLockElement === canvas) hoops.release();
  if (pool.aiming) { pool.dropCue(); return; }
  if (joined && d && d.moved < 6 && e.pointerType === 'mouse' && !panel.open && $('drawer').hidden) canvas.requestPointerLock?.()?.catch?.(() => {});
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', (e) => drags.delete(e.pointerId));
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (joined) cam.dist = Math.min(9, Math.max(0, cam.dist + e.deltaY * 0.004)); }, { passive: false });

if (touch) {
  $('stick').hidden = $('jump').hidden = false;
  $('msg').placeholder = 'Chat';
  const s = $('stick'), knob = s.firstElementChild;
  const set = (e) => {
    const r = s.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2), l = Math.max(1, Math.hypot(x, y));
    stick.x = x / l; stick.y = y / l; knob.style.transform = `translate(${stick.x * 40}px, ${stick.y * 40}px)`;
  };
  s.addEventListener('pointerdown', (e) => { s.setPointerCapture(e.pointerId); set(e); });
  s.addEventListener('pointermove', (e) => { if (s.hasPointerCapture(e.pointerId)) set(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) s.addEventListener(t, () => { stick.x = stick.y = 0; knob.style.transform = ''; });
  $('jump').addEventListener('pointerdown', (e) => { $('jump').setPointerCapture(e.pointerId); if (self.kart) keys.add('Space'); else if (hoops.held) hoops.press(); else jumpQueued = true; });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $('jump').addEventListener(t, () => { keys.delete('Space'); hoops.release(); });
}

$('say').onsubmit = (e) => { e.preventDefault(); const text = $('msg').value.trim(); if (text) net.send('chat', { text }); $('msg').value = ''; $('msg').blur(); };

function emote(x) {
  if (self.seat || self.swim || self.ski || self.kart || hoops.held || pool.aiming) return;
  self.emote = self.emote === x.id ? null : x.id;
  self.emoteEnd = x.time ? performance.now() + x.time * 1000 : Infinity;
}
EMOTES.forEach((x, i) => $('emotes').append(el('button', { title: `${x.name} (${i + 1})`, ariaLabel: x.name, onclick: (e) => { emote(x); e.currentTarget.blur(); } }, x.icon, el('span', { textContent: i + 1 }))));

function playNote(n) {
  sound.note(n); net.send('note', { n });
  const k = $('piano').children[n];
  k.classList.add('down'); setTimeout(() => k.classList.remove('down'), 140);
}
for (let i = 0; i < 10; i++) { const k = el('button', { textContent: (i + 1) % 10, ariaLabel: `Note ${i + 1}` }); k.onpointerdown = () => playNote(i); $('piano').append(k); }

// ---------- drawers ----------
let drawer = null;
function closeDrawer() { $('drawer').hidden = true; drawer = null; for (const b of $('bar').children) b.classList.remove('on'); }
function openDrawer(id, title, build) {
  if (drawer === id) return closeDrawer();
  closeDrawer(); drawer = id;
  document.exitPointerLock?.(); keys.clear();
  $(id).classList.add('on');
  const x = el('button', { className: 'x', textContent: '×', ariaLabel: 'Close', onclick: closeDrawer });
  $('drawer').replaceChildren(el('div', { className: 'head' }, el('h2', { textContent: title }), x), ...build());
  $('drawer').hidden = false;
}
const LEVEL = { high: 'Pretty', low: 'Fast', lite: 'Lightest' };
env.weather.calmFlashes = store.get('calm', env.weather.calmFlashes);
const slider = (label, value, max, step, fn, done) => { const i = el('input', { type: 'range', min: 0, max, step, oninput: () => fn(+i.value), onchange: () => done?.(+i.value) }); i.value = value; return el('label', { className: 'set' }, label, i); };

$('b-time').onclick = () => openDrawer('b-time', 'Time and weather', () => {
  const go = (hour) => net.send('time', { hour });
  const preset = (name, h) => el('button', { onclick: () => go(h) }, name, el('small', { textContent: clockText(h) }));
  const sky = el('div', { className: 'rows grid2' }), mark = () => { for (const b of sky.children) b.classList.toggle('on', b.kind === clock.weather); auto.lastChild.textContent = clock.auto ? 'On' : 'Off'; };
  const auto = el('button', { onclick: () => { net.send('weather', { auto: !clock.auto }); setTimeout(mark, 200); } }, 'Changes by itself', el('small'));
  for (const k in WEATHER) sky.append(el('button', { kind: k, onclick: () => { net.send('weather', { kind: k }); setTimeout(mark, 200); } }, WEATHER[k].name));
  mark();
  return [el('p', { style: 'margin:0', textContent: 'These change it for everyone. A full day takes 15 minutes.' }), el('h3', { textContent: 'Weather' }), sky, el('div', { className: 'rows' }, auto), el('h3', { textContent: 'Time' }), slider('Hour', hourNow(), 23.9, 0.1, (v) => { $('clock').textContent = clockText(v); }, go),
    el('div', { className: 'rows grid2' }, preset('Sunrise', 6.4), preset('Midday', 12.5), preset('Golden hour', 17.2), preset('Sunset', 18), preset('Night', 21), preset('Midnight', 0.5))];
});
$('b-people').onclick = () => openDrawer('b-people', 'Find your way', () => {
  const who = el('div', { className: 'rows' }), others = [...people.values()].filter((p) => p.id !== me);
  for (const p of others) who.append(el('button', { onclick: () => { const y = p.seat !== null ? p.py - 0.45 : p.onSki || p.py < -45.5 ? DOCK.y : p.py; if (p.onKart) return goTo(-10, 0, 45.5); y === DOCK.y ? goTo(13, y, -24) : goTo(p.px + Math.sin(p.pr), y, p.pz + Math.cos(p.pr)); } }, p.name, el('small', { textContent: zoneAt(p.px, p.py, p.pz) })));
  const link = el('button', { className: 'primary', textContent: 'Copy invite link', onclick: async () => { try { await navigator.clipboard.writeText(location.href); link.textContent = 'Copied'; } catch { link.textContent = location.href; } } });
  const rooms = el('div', { className: 'rows' }), seen = new Set();
  for (const z of [...house.zones].sort((a, b) => (a.y && a.y + 9) - (b.y && b.y + 9) || 0)) if (!seen.has(z.name)) { seen.add(z.name); rooms.append(el('button', { onclick: () => { const cx = (z.x0 + z.x1) / 2, cz = (z.z0 + z.z1) / 2; goTo(cx, z.y, { 'Infinity Pool': -17, Backyard: 20, 'Supercar Garage': 24 }[z.name] ?? cz); } }, z.name, el('small', { textContent: z.yard ? 'Out back' : z.y > 0 ? 'Upstairs' : z.y < -40 ? 'By the sea' : z.y < 0 ? 'Downstairs' : 'Main floor' }))); }
  return [link, el('div', { className: 'scroll' }, el('h3', { textContent: others.length ? 'Go to a friend' : 'No friends here yet' }), who, el('h3', { textContent: 'Go to a room' }), rooms)];
});
$('b-look').onclick = () => openDrawer('b-look', 'Your style', () => {
  const tabs = el('div', { id: 'tabs' }), box = el('div', { className: 'options' });
  tabs.setAttribute('role', 'tablist');
  styleEditor(tabs, box, () => look, setLook, 'Hair');
  return [tabs, box];
});
$('b-menu').onclick = () => openDrawer('b-menu', 'Menu', () => {
  const vol = (k) => (v) => { sound.volume[k] = v; store.set('volume', sound.volume); };
  const q = el('button', { onclick: () => { setQuality({ high: 'low', low: 'lite', lite: 'high' }[quality]); q.lastChild.textContent = LEVEL[quality]; } }, 'Graphics', el('small', { textContent: LEVEL[quality] }));
  const fl = el('button', { onclick: () => { env.weather.calmFlashes = !env.weather.calmFlashes; store.set('calm', env.weather.calmFlashes); fl.lastChild.textContent = env.weather.calmFlashes ? 'Soft' : 'Full'; } }, 'Lightning flashes', el('small', { textContent: env.weather.calmFlashes ? 'Soft' : 'Full' }));
  const k = el('dl', { className: 'keys' });
  for (const [a, b] of [['W A S D', 'Walk'], ['Shift', 'Run'], ['Space', 'Jump, shoot hoops, drift a kart'], ['R', 'Start a kart race'], ['E', 'Sit, play, use'], ['J K L', 'Punch, kick, special at the arcade and in the ring'], ['1 to 8', 'Emotes and dances'], ['V', 'First person'], ['Scroll', 'Zoom'], ['Enter', 'Chat'], ['Esc', 'Free the mouse']]) k.append(el('dt', {}, el('kbd', { textContent: a })), el('dd', { textContent: b }));
  return [el('div', { className: 'scroll' }, slider('Music', sound.volume.music, 1, 0.05, vol('music')), slider('Ocean', sound.volume.ambient, 1, 0.05, vol('ambient')), el('div', { className: 'rows' }, q, fl), ...(touch ? [] : [el('h3', { textContent: 'Controls' }), k]))];
});

function zoneAt(x, y, z) {
  let best = null, area = Infinity;
  for (const q of house.zones) { const a = (q.x1 - q.x0) * (q.z1 - q.z0); if (a < area && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && y > q.y - 1.7 && y < q.y + 2.3) { best = q; area = a; } }
  return best?.name || (y < -30 ? 'Open Sea' : '');
}

// ---------- frame loop ----------
let last = performance.now(), sendAt = 0, uiAt = 0, sent = '';
const eye = new THREE.Vector3(), dir = new THREE.Vector3(), v3 = new THREE.Vector3();
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

function moveSelf(dt, now) {
  checkFocus();
  let mx = stick.x, my = -stick.y;
  if (!typing()) {
    mx += (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
    my += (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown'));
  }
  const l = Math.hypot(mx, my), moving = l > 0.12;
  if (self.seat) {
    if (!self.seat.table && !typing() && (jumpQueued || MOVE.some((k) => keys.has(k)) || moving)) leaveSeat();
    jumpQueued = false;
    if (self.seat) { self.action = self.seat.piano ? 'piano' : self.seat.pose; return; }
  }
  if (l > 1) { mx /= l; my /= l; }
  if (arcade.mine) {
    const q = arcade.mine === 'ring' ? arcade.boxer(me) : arcade.spot();
    jumpQueued = false;
    if (q) Object.assign(self, { x: q.x, y: q.y, z: q.z, ry: q.r ?? q.ry, vy: 0, grounded: true, swim: false, emote: null, action: q.a || 'arcade' });
    return;
  }
  if (self.kart) return driveKart(dt, now, mx, my);
  if (self.ski) return rideAlong(dt, mx, my);
  const busy = hoops.act(dt);
  if (busy === 'dunk' || busy === 'shoot') { jumpQueued = false; self.action = busy; if (busy === 'shoot') world.step(self, dt, 0, 0, false, null); return; }
  if (pool.aiming) {
    if (mx) pool.turnBy(-mx * dt * (keys.has('ShiftLeft') ? 0.05 : 0.35));
    const st = pool.stance();
    Object.assign(self, { x: st.x, z: st.z, y: 0, ry: st.ry, vy: 0, grounded: true, action: pool.placing ? 'idle' : 'cue' }); cam.yaw = st.ry; jumpQueued = false;
    return;
  }
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stick.x, stick.y) > 0.93;
  const speed = self.swim ? 2.6 : run ? 6.4 : 3.3, s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
  const vx = (s * my - c * mx) * speed, vz = (c * my + s * mx) * speed;
  const n = Math.ceil(dt / 0.017), wasSwim = self.swim, airborne = !self.grounded, vy = self.vy;
  for (let i = 0; i < n; i++) { world.step(self, dt / n, moving ? vx : 0, moving ? vz : 0, jumpQueued, waterAt); jumpQueued = false; }
  if (self.y < -40 && self.z > shoreLine(self.x) - 1.5 && self.swim) self.z = shoreLine(self.x) - 1.5;
  if (self.swim && !wasSwim && vy < -2) {
    sound.click('splash'); fleet.splash(self.x, waterAt(self.x, self.z, self.y), self.z, Math.min(90, -vy * 4), Math.min(9, -vy * 0.4));
    if (vy < -20) log('What a dive! Swim to the dock, or use People to jump back to a room.');
  }
  if (self.y < SEA_Y - 8) { Object.assign(self, findSpot(0, 0, -17), { vy: 0, grounded: true }); cam.y = self.y; }
  if (moving) { self.ry = turn(self.ry, Math.atan2(vx, vz), 1 - Math.exp(-dt * 13)); self.emote = null; }
  if (self.emote && now > self.emoteEnd) self.emote = null;
  const floating = !self.grounded && (airborne || self.vy > 1);
  self.action = self.swim ? 'swim' : busy ? busy : floating ? 'jump' : hoops.held ? (moving ? 'drive' : 'dribble') : moving ? (run ? 'run' : 'walk') : self.emote || 'idle';
}

const waterAt = (x, z, y) => (y < -35 ? waves.level(x, z) : x > POOL.x0 && x < POOL.x1 && z > POOL.z0 && z < POOL.z1 ? POOL.y : null);

const CAR_NOTES = {
  'Apex GT hypercar': 'Apex GT: 1,200 horsepower, zero cup holders', 'Seventy muscle': 'Seventy muscle: loud, thirsty, perfect', 'Jungle 4x4': 'Jungle 4x4: has seen every volcano on the island', 'Riviera roadster': 'Riviera roadster: one careful owner, many sunsets',
  'Surf bus': 'Surf bus: top speed of about a jog', 'Slab electric': 'Slab electric: drawn with a ruler', 'Grand prix racer': 'Grand prix racer: strictly for looking at',
};
function driveKart(dt, now, mx, my) {
  const k = self.kart, locked = race?.in && now < race.at;
  jumpQueued = false;
  const drift = keys.has('Space'), n = Math.ceil(dt / 0.01), input = locked ? { thr: 0, steer: 0 } : { thr: Math.abs(my) < 0.12 ? 0 : my, steer: Math.abs(mx) < 0.1 ? 0 : -mx, drift };
  for (let i = 0; i < n; i++) {
    const ev = rideKart(k, dt / n, input);
    if (ev.boost) sound.click('chat');
    if (ev.bump > 3) sound.click('pot');
    if (ev.land > 4) { sound.click('pot'); if (ev.air > 0.6) toast(`${ev.air.toFixed(1)} s over the sea`); }
    if (ev.line) { if (ev.lap) finishLap(k, now); k.t0 = now; }
    if (ev.fell) { sound.click('splash'); fleet.splash(k.x, SEA_Y + 0.4, k.z, 60, 6); place(k, TRACK.lip - 52); cam.yaw = k.yaw; toast('Splash! Carry more speed off the ramp'); break; }
  }
  for (const o of karts.items) if (o !== k && o.driver !== null && shove(k, o) > 3) sound.click('pot');
  k.turn = input.steer * 0.5;
  if (k.slide && k.ground && Math.random() < dt * 40) { const s = Math.random() < 0.5 ? -1 : 1; fleet.splash(k.x - Math.sin(k.yaw) * 0.7 + Math.cos(k.yaw) * s * 0.6, k.y + 0.08, k.z - Math.cos(k.yaw) * 0.7 - Math.sin(k.yaw) * s * 0.6, 1, 0.9); sound.screech(1); }
  Object.assign(self, { x: k.x, y: k.y, z: k.z, ry: k.yaw, vy: 0, swim: false, grounded: true, emote: null, action: 'kart' });
  if (now - lookedAt > 700) { const dir = Math.abs(k.spd) > 6 ? Math.atan2(k.vx, k.vz) : k.yaw; cam.yaw = turn(cam.yaw, turn(k.yaw, dir, 0.4), 1 - Math.exp(-dt * 5)); cam.pitch += (0.24 - cam.pitch) * (1 - Math.exp(-dt * 2)); }
  $('speed').hidden = $('laps').hidden = false;
  const kmh = Math.round(Math.abs(k.spd) * 3.6);
  if (kmh !== k.shown) { k.shown = kmh; $('speed').replaceChildren(String(kmh), el('small', { textContent: 'km/h' })); }
  $('speed').classList.toggle('boost', k.boost > 0);
  $('lapnow').textContent = k.t0 ? lapText(now - k.t0) : '0.00';
  $('lapinfo').textContent = [race?.in ? `Lap ${Math.min(race.laps, race.lap + 1)} of ${race.laps}` : '', k.last ? `Last ${lapText(k.last)}` : '', k.best ? `Best ${lapText(k.best)}` : '', record ? `Record ${lapText(record)}` : ''].filter(Boolean).join('  ·  ');
  $('go').hidden = !!race?.in;
  const left = race?.in ? Math.ceil((race.at - now) / 1000) : -9, c = $('count3');
  if (left !== race?.said && race?.in) { race.said = left; if (left <= 3 && left > 0) { c.textContent = left; c.hidden = false; sound.beep(false); } else if (left === 0) { c.textContent = 'Go!'; c.hidden = false; sound.beep(true); } else if (left < 0) c.hidden = true; }
  if (!race?.in) c.hidden = true;
}
function finishLap(k, now) {
  const ms = Math.round(now - k.t0);
  if (!k.t0 || ms < 15000) return;
  k.last = ms; k.best = Math.min(k.best || 1e9, ms); if (race?.in) race.lap++;
  net.send('lap', { ms }); sound.note(9); toast(`Lap ${lapText(ms)}`);
}

function rideAlong(dt, mx, my) {
  const k = self.ski, wasUp = k.wet < 0.05;
  jumpQueued = false;
  if (self.driving) {
    const boost = keys.has('ShiftLeft') || keys.has('ShiftRight') || stick.y < -0.93, n = Math.ceil(dt / 0.012);
    let hit = 0;
    for (let i = 0; i < n; i++) hit = Math.max(hit, rideSki(k, dt / n, { thr: my, steer: -mx, boost }, waves));
    if (wasUp && k.wet > 0.05 && k.vy < -2.5) { sound.click('splash'); fleet.splash(k.x, k.y + 0.2, k.z, 40, 4.5, k.vx * 0.5, k.vz * 0.5); }
    if (k.air) k.flew = k.air; else if (k.flew) { if (k.flew > 1.1) toast(`${k.flew.toFixed(1)} s of air`); k.flew = 0; }
    if (hit > 4) sound.click('pot');
    if (k.tooFar && !k.warned) log('The current is pushing you back toward the villa.');
    k.warned = k.tooFar;
  }
  Object.assign(self, { x: k.x, y: k.y, z: k.z, ry: k.yaw, vy: 0, swim: false, grounded: true, emote: null, action: self.driving ? 'ride' : 'pillion' });
  if (performance.now() - lookedAt > 900) { cam.yaw = turn(cam.yaw, k.yaw, 1 - Math.exp(-dt * 2.6)); cam.pitch += (0.17 - cam.pitch) * (1 - Math.exp(-dt * 1.5)); }
  const kmh = Math.round(Math.abs(k.spd) * 3.6);
  $('speed').hidden = false;
  if (kmh !== k.shown) { k.shown = kmh; $('speed').replaceChildren(String(kmh), el('small', { textContent: 'km/h' })); }
}
// Seats a person on a jet ski, tilting with it.
const saddle = new THREE.Vector3();
function strap(a, k) { k.g.updateMatrixWorld(); saddle.set(0, 0.17, -0.26).applyMatrix4(k.g.matrixWorld); a.root.position.copy(saddle); a.root.quaternion.copy(k.g.quaternion); }
function mount(a, k, driver) { k.g.updateMatrixWorld(); saddle.set(0, 0.72, driver ? -0.22 : -0.8).applyMatrix4(k.g.matrixWorld); a.root.position.copy(saddle); a.root.quaternion.copy(k.g.quaternion); }

function placeCamera(dt) {
  camera.near = self.y < -35 ? 0.3 : 0.08;
  const wide = (innerWidth < innerHeight ? 74 : 62) + (self.ski ? Math.min(16, Math.abs(self.ski.spd) * 0.62) : self.kart ? Math.min(20, Math.abs(self.kart.spd) * 0.6) + (self.kart.boost > 0 ? 5 : 0) : 0);
  camera.fov += (wide - camera.fov) * (1 - Math.exp(-dt * 4));
  if (pool.aiming) { camera.near = pool.camera(camera.position, v3); if (camera.near > 1) { camera.fov = Math.max(48, 2 * Math.atan(1.62 / camera.aspect / 2.75) * 57.3); camera.up.set(0, 0, -1); } camera.lookAt(v3); camera.up.set(0, 1, 0); camera.updateProjectionMatrix(); avatar.root.visible = false; cam.y = self.y; cam.cur = 1; return; }
  camera.updateProjectionMatrix();
  if (arcade.mine === 'ring') { arcade.camera(camera.position, v3, dt); camera.lookAt(v3); avatar.root.visible = true; cam.y = self.y; cam.cur = 1; return; }
  const s = self.seat, lying = s && (s.pose === 'lie' || s.pose === 'lounge');
  cam.y += (self.y - cam.y) * (Math.abs(self.y - cam.y) > 3 ? 1 : self.ski ? 1 - Math.exp(-dt * 7) : 1 - Math.exp(-dt * 16));
  eye.set(self.x, cam.y + (self.ski ? 1.75 : self.kart ? 1.15 : s ? (lying ? 0.55 : 0.92) : self.swim ? 1.42 : 1.62), self.z);
  dir.set(-Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch));
  const first = cam.dist < 0.6;
  if (first) { cam.cur = 0; if (!s) self.ry = turn(self.ry, cam.yaw, 1 - Math.exp(-dt * 13)); }
  else {
    const free = Math.max(0.25, world.ray(eye, dir, cam.dist + 0.3) - 0.3);
    cam.cur = free < cam.cur ? free : cam.cur + (Math.min(free, cam.dist) - cam.cur) * (1 - Math.exp(-dt * 7));
  }
  camera.position.copy(eye).addScaledVector(dir, cam.cur);
  if (self.y < -35) camera.position.y = Math.max(camera.position.y, waves.level(camera.position.x, camera.position.z) + 0.45);
  camera.lookAt(first ? v3.copy(eye).sub(dir) : v3.copy(eye));
  avatar.root.visible = cam.cur > 0.65;
}

function updatePeople(dt) {
  for (const p of people.values()) {
    const j = fleet.items.find((q) => q.driver === p.id || q.rider === p.id);
    if (j && p.id !== me) {
      mount(p.avatar, j, j.driver === p.id); Object.assign(p, { px: j.x, py: j.y, pz: j.z, pr: j.yaw, onSki: true });
      p.avatar.update(dt, j.driver === p.id ? 'ride' : 'pillion');
      continue;
    }
    p.onSki = false;
    const c = karts.items.find((q) => q.driver === p.id);
    p.onKart = !!c;
    if (c && p.id !== me) { strap(p.avatar, c); Object.assign(p, { px: c.x, py: c.y - 0.5, pz: c.z, pr: c.yaw }); p.avatar.update(dt, 'kart'); continue; }
    const bx = arcade.boxer(p.id);
    p.avatar.gloves(bx ? bx.color : null);
    if (bx && p.id !== me) { Object.assign(p, { px: bx.x, py: bx.y, pz: bx.z, pr: bx.r }); p.avatar.root.position.set(bx.x, bx.y, bx.z); p.avatar.root.rotation.set(0, bx.r, 0); p.avatar.update(dt, bx.a); continue; }
    if (p.id === me) { Object.assign(p, { px: self.x, py: cam.y, pz: self.z }); continue; }
    const seat = p.seat !== null ? house.seats[p.seat] : null;
    const t = seat ? { x: seat.x, y: seat.y, z: seat.z, r: seat.ry } : p, far = Math.hypot(t.x - p.px, t.y - p.py, t.z - p.pz) > 5, k = far || seat ? 1 : 1 - Math.exp(-dt * 11);
    p.px += (t.x - p.px) * k; p.py += (t.y - p.py) * k; p.pz += (t.z - p.pz) * k; p.pr = turn(p.pr, t.r, k);
    p.avatar.root.position.set(p.px, p.py, p.pz); p.avatar.root.rotation.set(0, p.pr, 0);
    p.avatar.update(dt, seat ? (seat.piano ? 'piano' : seat.pose) : isPose(p.a) ? p.a : 'idle');
  }
}

let tagTick = 0;
function updateTags() {
  tagTick++;
  for (const p of people.values()) {
    const seat = p.seat !== null ? house.seats[p.seat] : null, h = seat ? (seat.pose === 'lie' ? 0.75 : 1.32) : 2.08;
    v3.set(p.px, p.py + h, p.pz);
    const d = v3.distanceTo(camera.position);
    if (tagTick % 6 === 0 || p.seen === undefined) { dir.copy(v3).sub(camera.position).divideScalar(d || 1); p.seen = world.ray(camera.position, dir, d) >= d - 0.05; }
    v3.project(camera);
    const show = p.seen && d < 30 && v3.z < 1 && (p.id !== me || (cam.cur > 0.65 && p.bubble?.isConnected));
    p.tag.style.display = show ? '' : 'none';
    if (show) p.tag.style.transform = `translate(${((v3.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - v3.y) / 2 * innerHeight).toFixed(1)}px) translateX(-50%) scale(${Math.min(1, Math.max(0.65, 7 / d)).toFixed(3)})`;
  }
}

const perf = { t: 0, n: 0, wait: 3 };
function frame(now) {
  const raw = (now - last) / 1000, dt = Math.min(0.1, Math.max(0.001, raw)), time = now / 1000;
  last = now;
  waves.setTime(seaTime());
  if (joined) {
    fleet.update(dt, self.driving ? self.ski : null, env.night);
    pool.update(dt); karts.update(dt, self.kart);
    moveSelf(dt, now); placeCamera(dt);
    avatar.root.position.set(self.x, self.seat ? self.y : cam.y, self.z); avatar.root.rotation.set(0, self.ry, 0); // also undoes the lean of whatever we rode
    avatar.update(dt, self.action);
    if (self.ski) mount(avatar, self.ski, self.driving);
    if (self.kart) strap(avatar, self.kart);
    hoops.update(dt, me);
    arcade.update(dt, quality !== 'high'); arcade.updateBot(dt);
    if (park.update(dt, self.driving ? self.ski : null)) { toast('Through the ring!'); sound.click('win'); }
    if (now > sendAt) {
      sendAt = now + 66;
      if (self.driving && self.ski) { const k = self.ski; sent = ''; k.pack = [k.x, k.y, k.z, k.yaw, k.pitch, k.roll, k.spd, k.thr].map((v) => +v.toFixed(3)); }
      const m = { x: +self.x.toFixed(2), y: +self.y.toFixed(2), z: +self.z.toFixed(2), r: +self.ry.toFixed(2), a: self.action, ...(self.driving && self.ski ? { k: self.ski.pack } : {}), ...(self.kart ? { c: [self.kart.x, self.kart.y, self.kart.z, Math.atan2(Math.sin(self.kart.yaw), Math.cos(self.kart.yaw)), self.kart.pitch, self.kart.roll, self.kart.spd, self.kart.slide].map((v) => +v.toFixed(3)) } : {}) }, key = JSON.stringify(m);
      if (key !== sent) { net.send('m', m); sent = key; }
    }
  } else {
    if (!drags.size) spin += (Math.PI + Math.sin(time * 0.35) * 0.45 - spin) * (1 - Math.exp(-dt * 0.6));
    avatar.root.rotation.y = spin; avatar.update(dt, 'idle');
    const tall = innerWidth <= 760, d = tall ? 2.9 : 3.3;
    camera.position.set(STAGE.x + Math.sin(time * 0.12) * 0.25, 1.35, STAGE.z - d);
    camera.lookAt(STAGE.x, 1.08, STAGE.z);
  }
  const shot = window.villa?.shot; // developer camera: [x, y, z, lookX, lookY, lookZ]
  if (shot) { camera.position.set(shot[0], shot[1], shot[2]); camera.lookAt(shot[3], shot[4], shot[5]); }
  updatePeople(dt);
  const hour = hourNow();
  env.update(hour, time, dt, seaTime(), camera);
  renderer.toneMappingExposure = 0.95 + env.night * 0.25;
  if (bloom) { bloom.strength = 0.08 + env.night * 0.24 + env.weather.flash * 0.1; bloom.threshold = 1.5 - env.night * 0.5; }
  mat.glow.color.setScalar(0.85 + env.night * 0.75);
  const bpm = TRACKS[clock.music].bpm, beat = bpm ? time * bpm / 60 : time * 0.4, hop = Math.floor(beat), pulse = bpm ? 1 - (beat % 1) * 0.6 : 0.5;
  for (let i = 0; i < tileCount; i++) { const x = i % D.n, y = (i / D.n) | 0; tint.setHSL(((x * 3 + y * 5 + hop * 2) % 11) / 11, 0.8, 0.5).multiplyScalar((0.35 + 0.75 * ((x + y + hop) % 2)) * pulse * (0.8 + env.night * 0.6)); tiles.setColorAt(i, tint); }
  tiles.instanceColor.needsUpdate = true;
  if (camera.position.y < 0) cinema.update(time);

  if (joined && now > uiAt) {
    uiAt = now + 120;
    target = findTarget();
    $('prompt').hidden = !target || (self.driving && self.ski && Math.abs(self.ski.spd) > 3) || (self.kart && Math.abs(self.kart.spd) > 3) || (self.seat?.table && panel.open);
    $('emotes').hidden = !!(self.ski || self.kart || hoops.held);
    if (touch) $('jump').textContent = self.kart ? 'Drift' : hoops.held ? 'Shoot' : 'Jump';
    if (target) $('prompt').lastElementChild.textContent = target.label;
    const place = zoneAt(self.x, self.y, self.z);
    if ($('place').textContent !== place) $('place').textContent = place;
    if (drawer !== 'b-time') $('clock').textContent = clockText(hour);
    if (panel.view && panel.side < 0) { const t = house.tables.find((q) => q.id === panel.view.id); if (Math.hypot(t.x - self.x, t.z - self.z) > 4.5) panel.hide(); }
    const outside = self.z > 10.3 ? 0.55 : self.z < -10 ? 1 : Math.max(0, 1 - (self.z + 10) / 14) * 0.75;
    let near = 0, thr = 0, pitch = 1;
    for (const k of fleet.items) if (k.driver !== null) { const c = k === self.ski ? 1 : closeness(k.x, k.y, k.z, 130) ** 2 * 0.7; if (c > near) { near = c; thr = Math.min(1, k.thr * 0.6 + Math.abs(k.spd) / 60); } }
    for (const k of karts.items) if (k.driver !== null) { const c = k === self.kart ? 0.9 : closeness(k.x, k.y, k.z, 70) ** 2 * 0.7; if (c > near) { near = c; thr = Math.min(1, 0.1 + Math.abs(k.spd) / 32); pitch = 1.7; } }
    sound.weather(env.weather.now.rain, self.z > 10.3 ? 0.9 : outside, thr, near, pitch);
    if (pool.mine && Math.hypot(self.x - poolDef.x, self.y * 2, self.z - poolDef.z) > 14) { net.send('leave-table', { table: 'pool-1' }); pool.hide(); log('You left the pool game.'); }
    if (pool.watching && !pool.near()) pool.hide();
    sound.mix(closeness(13.6, 0, 9, 26) ** 1.4, outside, env.night);
  }
  if (!arcade.covers) { if (composer) composer.render(dt); else renderer.render(scene, camera); if (joined) updateTags(); }
  $('labels').hidden = arcade.covers;

  // Drop to the lighter renderer if this machine is struggling.
  if (quality !== 'lite' && !document.hidden && raw < 0.5) {
    perf.t += raw; perf.n++;
    if (perf.t > 4) { const fps = perf.n / perf.t; perf.t = perf.n = 0; if (perf.wait-- <= 0 && fps < 26) { setQuality(quality === 'high' ? 'low' : 'lite', false); perf.wait = 2; if (joined) log('Switched to lighter graphics to keep things smooth. You can change it in Menu.'); } }
  }
  requestAnimationFrame(frame);
}

resize();
addEventListener('resize', resize);
renderer.compile(scene, camera);
document.body.classList.remove('loading');
if (!touch) $('name').focus();
requestAnimationFrame(frame);
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.villa = { self, cam, env, house, world, people, renderer, goTo, setQuality, net, keys, fleet, karts, hoops, pool, arcade, waves, camera, shot: null }; // handy when developing
