import * as THREE from 'three';
import { Builder } from './builder.js';
import { C } from './furniture.js';
import { shoreLine, ROCKS, BOATS, SEA_Y, RAMPS, RAMP, onRamp, rampTop } from './waves.js';
import { PYLONS } from './track.js';

export const DOCK = { x0: 4, x1: 23, z0: -27, z1: -20.2, y: -44.6 };
export const SKIS = ['#ef6f53', '#f7b733', '#45b8ae', '#fbf8f1', '#7b52c7', '#f2a0a8'].map((color, id) => ({ id, color, x: 6 + id * 3, z: -29.4, yaw: Math.PI }));
export const RANGE = 620;
const SOLID = [...ROCKS, ...BOATS.map(([x, z]) => [x, z, 2.6]), ...PYLONS.map(([x, z, r]) => [x, z, r])];
const angle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), ease = (dt, k) => 1 - Math.exp(-dt * k);

export const newSki = (d) => ({ id: d.id, x: d.x, y: SEA_Y, z: d.z, yaw: d.yaw, pitch: 0, roll: 0, vx: 0, vy: 0, vz: 0, spin: 0, spd: 0, thr: 0, wet: 1, lastWater: null });

// Arcade handling on real water: springs hold the hull on the waves, and with
// enough speed a crest throws you clear of them.
export function rideSki(s, dt, { thr, steer, boost }, waves) {
  const ramp = RAMPS.find((r) => Math.abs(r.x - s.x) < 9 && Math.abs(r.z - s.z) < 9);
  const surface = (x, z) => { const w = waves.level(x, z), o = ramp && onRamp(ramp, x, z), t = o ? rampTop(ramp, o.u, waves) : -1e9; return t > w && t < s.y + 1.1 ? t : w; };
  const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), L = (a, b) => surface(s.x + fx * a + fz * b, s.z + fz * a - fx * b);
  const bow = L(1.3, 0), stern = L(-1.2, 0), left = L(0, 0.55), right = L(0, -0.55), water = (bow + stern + left + right) / 4;
  const rise = s.lastWater === null ? 0 : Math.max(-6, Math.min(8, (water - s.lastWater) / dt));
  s.lastWater = water;
  const sub = water - s.y, wet = Math.max(0, Math.min(1, (sub + 0.3) / 0.3));
  s.wet = wet;
  const f = s.vx * fx + s.vz * fz, l = s.vx * fz - s.vz * fx;
  let ay = -11;
  if (sub > -0.17) ay += (sub + 0.17) * 65 - (s.vy - rise) * 7 * wet;
  s.vy += ay * dt; s.y += s.vy * dt;
  if (s.y < water - 0.8) { s.y = water - 0.8; s.vy = Math.max(s.vy, 0); }
  const deck = ramp && onRamp(ramp, s.x, s.z);
  if (deck) { // a ramp is solid: ride up it exactly, and leave the lip at the speed you climbed
    const t = rampTop(ramp, deck.u, waves), slope = 1.25 * RAMP.H / RAMP.L * (Math.max(0, deck.u) / RAMP.L) ** 0.25, climb = (s.vx * ramp.fx + s.vz * ramp.fz) * slope;
    if (s.y < t && s.y > t - 1.1) { s.y = t; s.vy = Math.max(s.vy, climb); }
  }
  const push = (thr > 0 ? thr * (boost ? 20 : 13.5) : thr * 7) * wet;
  let nf = f + (push - Math.sign(f) * f * f * 0.02 * (0.3 + 0.7 * wet) - f * 0.22 * wet - (bow - stern) / 2.5 * 5 * wet) * dt;
  const nl = l * Math.exp(-dt * 2.4 * wet);
  nf = Math.max(-5, nf);
  const bite = Math.min(1, Math.abs(nf) / 7) * (nf < -0.5 ? -1 : 1) + (thr > 0 ? 0.25 : 0);
  s.spin += (steer * bite * 1.55 / (1 + Math.abs(nf) / 38) - s.spin) * ease(dt, wet > 0.2 ? 5 : 0.6);
  s.yaw += s.spin * dt;
  s.vx = fx * nf + fz * nl; s.vz = fz * nf - fx * nl;
  s.x += s.vx * dt; s.z += s.vz * dt;
  s.spd = nf; s.thr = Math.max(0, thr) * (boost ? 1.3 : 1);
  if (wet > 0.05) {
    s.pitch += (-Math.atan2(bow - stern, 2.5) - Math.max(0, thr) * 0.07 - Math.min(0.09, Math.abs(nf) * 0.005) - s.pitch) * ease(dt, 7);
    s.roll += (Math.atan2(left - right, 1.1) * 0.8 - s.spin * Math.min(1, Math.abs(nf) / 12) * 0.34 - s.roll) * ease(dt, 6);
  } else s.pitch += (Math.atan2(-s.vy, 14) * 0.5 - s.pitch) * ease(dt, 1.6);

  // things to bump into
  let bump = 0;
  const bounce = (nx, nz, depth) => { s.x += nx * depth; s.z += nz * depth; const v = s.vx * nx + s.vz * nz; if (v < 0) { s.vx -= nx * v * 1.35; s.vz -= nz * v * 1.35; bump = Math.max(bump, -v); } };
  const edge = shoreLine(s.x) - 4.5;
  if (s.z > edge) bounce(0, -1, s.z - edge);
  for (const [x, z, r] of SOLID) { const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz) || 1; if (d < r + 0.9) bounce(dx / d, dz / d, r + 0.9 - d); }
  if (ramp) { // running into the tall end or the sides
    const o = onRamp(ramp, s.x, s.z, 0.4);
    if (o && rampTop(ramp, Math.max(0, o.u), waves) > s.y + 0.9) { const side = RAMP.W / 2 + 0.4 - Math.abs(o.v), end = RAMP.L + 0.4 - o.u, k = Math.sign(o.v) || 1; end < side ? bounce(ramp.fx, ramp.fz, end) : bounce(ramp.fz * k, -ramp.fx * k, side); }
  }
  s.air = wet < 0.05 ? (s.air || 0) + dt : 0;
  const D = DOCK, px = Math.max(D.x0, Math.min(D.x1, s.x)), pz = Math.max(D.z0, Math.min(D.z1, s.z)), dx = s.x - px, dz = s.z - pz, d = Math.hypot(dx, dz);
  if (d < 1) d ? bounce(dx / d, dz / d, 1 - d) : bounce(0, -1, s.z - D.z0 + 1);
  const far = Math.hypot(s.x, s.z + 20);
  if (far > RANGE) { const nx = -s.x / far, nz = -(s.z + 20) / far; s.vx += nx * (far - RANGE) * dt * 3; s.vz += nz * (far - RANGE) * dt * 3; s.tooFar = true; } else s.tooFar = false;
  return bump;
}

function hull(b, color) {
  const sec = [[-1.35, 0.42, 0.12, 0.34], [-0.6, 0.52, -0.02, 0.4], [0.4, 0.5, -0.02, 0.44], [1.1, 0.3, 0.12, 0.5], [1.62, 0.04, 0.4, 0.56]]; // z, half width, keel, gunwale
  for (let i = 0; i < 4; i++) {
    const [z0, w0, k0, g0] = sec[i], [z1, w1, k1, g1] = sec[i + 1];
    for (const s of [-1, 1]) {
      b.quad([0, k0 - 0.12, z0], [0, k1 - 0.12, z1], [s * w1, k1 + 0.1, z1], [s * w0, k0 + 0.1, z0], C.white, 'leaf', 0.02);
      b.quad([s * w0, k0 + 0.1, z0], [s * w1, k1 + 0.1, z1], [s * w1 * 0.94, g1, z1], [s * w0 * 0.94, g0, z0], color, 'leaf', 0.03);
      b.quad([s * w0 * 0.94, g0, z0], [s * w1 * 0.94, g1, z1], [0, g1 + 0.06, z1], [0, g0 + 0.06, z0], i > 1 ? color : C.black, 'leaf', 0.03);
    }
  }
  b.quad([-0.42, 0.22, -1.35], [0.42, 0.22, -1.35], [0.4, 0.34, -1.35], [-0.4, 0.34, -1.35], C.black, 'leaf');
  b.box(0, 0.42, -0.45, 0.3, 0.32, 1.35, C.black).box(0, 0.72, -0.45, 0.34, 0.09, 1.3, color);
  b.box(0, 0.46, 0.6, 0.42, 0.34, 0.6, color, { rx: 0.35 }).box(0, 0.78, 0.68, 0.36, 0.2, 0.04, '#bfe9f2', { rx: -0.5 });
  b.beam([0, 0.75, 0.55], [0, 1.0, 0.42], 0.035, C.black).beam([-0.36, 1.02, 0.36], [0.36, 1.02, 0.36], 0.024, C.black, { seg: 6 });
  for (const s of [-1, 1]) b.beam([s * 0.24, 1.02, 0.36], [s * 0.37, 1.02, 0.35], 0.032, C.slate, { seg: 6 });
  b.box(0, 0.36, -1.37, 0.2, 0.06, 0.02, C.red, { mat: 'glow' });
}

// Inflatable ramps and the rings past them.
export class SeaPark {
  constructor(scene, materials, waves) {
    this.waves = waves;
    this.items = RAMPS.map((r) => {
      const g = new THREE.Group(), b = new Builder(r.i + 60), n = 10, { L, W, H } = RAMP, col = [C.coral, C.sun, C.teal, C.pink][r.i % 4], h = (u) => (u / L) ** 1.25 * H;
      for (let k = 0; k < n; k++) {
        const u0 = k / n * L, u1 = (k + 1) / n * L, z0 = u0 - L / 2, z1 = u1 - L / 2;
        b.quad([-W / 2, h(u0), z0], [W / 2, h(u0), z0], [W / 2, h(u1), z1], [-W / 2, h(u1), z1], k % 2 ? C.white : col, 'leaf', 0.02);
        for (const s of [-1, 1]) { b.quad([s * W / 2, -1.6, z0], [s * W / 2, -1.6, z1], [s * W / 2, h(u1), z1], [s * W / 2, h(u0), z0], k % 2 ? col : C.white, 'leaf', 0.02); b.beam([s * W / 2, h(u0) + 0.06, z0], [s * W / 2, h(u1) + 0.06, z1], 0.16, col, { seg: 6 }); }
      }
      b.quad([-W / 2, -1.6, L / 2], [W / 2, -1.6, L / 2], [W / 2, H, L / 2], [-W / 2, H, L / 2], col, 'leaf').beam([-W / 2, H + 0.06, L / 2], [W / 2, H + 0.06, L / 2], 0.16, C.white, { seg: 6 });
      for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { const u = 2.2 + k * 2.4, z = u - L / 2; b.quad([0, h(u + 0.9) + 0.03, z + 0.9], [0, h(u + 1.4) + 0.03, z + 1.4], [s * 1.5, h(u + 0.5) + 0.03, z + 0.5], [s * 1.5, h(u) + 0.03, z], C.warm, 'glow'); }
      for (const m of b.buckets.keys()) g.add(new THREE.Mesh(b.geometry(m), materials[m]));
      g.position.set(r.x, SEA_Y, r.z); g.rotation.y = r.yaw; scene.add(g);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r.ring.r, 0.2, 6, 28), new THREE.MeshBasicMaterial({ color: col }));
      ring.position.set(r.ring.x, SEA_Y + r.ring.y, r.ring.z); ring.rotation.y = r.yaw; scene.add(ring);
      const legs = new Builder(1), side = r.ring.r + 0.35;
      for (const s of [-1, 1]) legs.beam([s * side, -r.ring.y - 0.6, 0], [s * side, 0.5, 0], 0.09, C.white, { seg: 5 }).ball(s * side, -r.ring.y, 0, 0.7, col, { sy: 0.7 }).beam([s * side, 0, 0], [s * r.ring.r, 0, 0], 0.07, C.white);
      const legMesh = new THREE.Mesh(legs.geometry('solid'), materials.solid); ring.add(legMesh);
      return { r, g, ring, color: new THREE.Color(col), hit: 0 };
    });
  }
  // Did the ride at k just fly through a ring?
  update(dt, k) {
    let through = null;
    for (const q of this.items) {
      q.g.position.y = rampTop(q.r, 0, this.waves); q.hit = Math.max(0, q.hit - dt);
      q.ring.material.color.copy(q.color).multiplyScalar(q.hit > 0 ? 2.4 : 1.1);
      if (!k) { q.was = undefined; continue; }
      const o = q.r.ring, d = (k.x - o.x) * q.r.fx + (k.z - o.z) * q.r.fz;
      if (q.was !== undefined && q.was < 0 && d >= 0 && d < 3 && Math.hypot(k.x - o.x, k.y + 0.6 - SEA_Y - o.y, k.z - o.z) < o.r) { q.hit = 1.2; through = q; }
      q.was = d;
    }
    return through;
  }
}

const TRAIL = 44;
export class SkiFleet {
  constructor(scene, materials, waves, shared) {
    this.waves = waves;
    this.items = SKIS.map((d) => {
      const g = new THREE.Group(), b = new Builder(d.id + 1);
      g.rotation.order = 'YXZ';
      hull(b, d.color);
      for (const k of b.buckets.keys()) g.add(new THREE.Mesh(b.geometry(k), materials[k]));
      scene.add(g);
      const geo = new THREE.BufferGeometry(), idx = [];
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 9), 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('uvw', new THREE.BufferAttribute(new Float32Array(TRAIL * 9), 3).setUsage(THREE.DynamicDrawUsage)); // across, along, strength
      for (let i = 0; i < TRAIL - 1; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
      geo.setIndex(idx);
      this.wakeMat ||= new THREE.ShaderMaterial({
        uniforms: shared, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
        vertexShader: 'attribute vec3 uvw; varying vec3 vU; varying vec2 vX; void main(){ vU=uvw; vX=position.xz; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }',
        fragmentShader: `varying vec3 vU; varying vec2 vX; uniform sampler2D uNoise; uniform float uNight,uDim;
          void main(){ float e=abs(vU.x); float cell=texture2D(uNoise,vX*0.16).b*0.6+texture2D(uNoise,vX*0.41).b*0.4;
            float shape = smoothstep(1.0,0.86,e)*(0.35+0.65*smoothstep(0.45,0.85,e)) + smoothstep(0.42,0.0,e)*0.9;
            float a = shape*vU.z*smoothstep(0.95-vU.z*0.85,1.05,cell+0.2);
            gl_FragColor=vec4(vec3(0.92,0.97,0.98)*(1.0-0.75*uNight)*(1.0-0.35*uDim),a*0.92);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });
      const wake = new THREE.Mesh(geo, this.wakeMat);
      wake.frustumCulled = false; wake.visible = false; wake.renderOrder = 1;
      scene.add(wake);
      return { ...newSki(d), g, wake, trail: [], drop: 0, driver: null, rider: null, to: null };
    });
    // spray, shared by all skis
    const N = (this.max = 260), pg = new THREE.BufferGeometry();
    this.drops = Array.from({ length: N }, () => ({ life: 0, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0 })); this.nextDrop = 0;
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3).fill(-999), 3).setUsage(THREE.DynamicDrawUsage));
    const dot = new Uint8Array(32 * 32 * 4).fill(255);
    for (let i = 0; i < 1024; i++) dot[i * 4 + 3] = Math.max(0, 1 - Math.hypot((i % 32) - 15.5, (i >> 5) - 15.5) / 15) * 255;
    const map = new THREE.DataTexture(dot, 32, 32); map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
    this.sprayMat = new THREE.PointsMaterial({ size: 0.2, map, color: '#eef8f8', transparent: true, opacity: 0.8, depthWrite: false });
    this.spray = new THREE.Points(pg, this.sprayMat); this.spray.frustumCulled = false; scene.add(this.spray);
  }

  splash(x, y, z, n, power, fx = 0, fz = 0) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, p = this.drops[this.nextDrop++ % this.max], v = power * (0.3 + Math.random() * 0.7);
      Object.assign(p, { life: 0.5 + Math.random() * 0.6, x, y, z, vx: Math.cos(a) * v * 0.6 + fx, vy: v * (0.7 + Math.random() * 0.6), vz: Math.sin(a) * v * 0.6 + fz });
    }
  }

  update(dt, mine, night) {
    for (const s of this.items) {
      if (s !== mine) {
        if (s.to) { // someone else is driving
          const k = ease(dt, 9), far = Math.hypot(s.to[0] - s.x, s.to[2] - s.z) > 30 ? 1 : k;
          s.x += (s.to[0] - s.x) * far; s.y += (s.to[1] - s.y) * k; s.z += (s.to[2] - s.z) * far;
          s.yaw += angle(s.yaw, s.to[3]) * k; s.pitch += (s.to[4] - s.pitch) * k; s.roll += (s.to[5] - s.roll) * k; s.spd = s.to[6]; s.thr = s.to[7];
          s.wet = s.y - this.waves.level(s.x, s.z) < 0.35 ? 1 : 0;
        }
        if (s.driver === null) { // drifting on the swell
          const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), w = this.waves, bow = w.level(s.x + fx, s.z + fz), st = w.level(s.x - fx, s.z - fz), l = w.level(s.x + fz * 0.5, s.z - fx * 0.5), r = w.level(s.x - fz * 0.5, s.z + fx * 0.5);
          s.y += ((bow + st) / 2 - s.y) * ease(dt, 8); s.pitch += (-Math.atan2(bow - st, 2) - s.pitch) * ease(dt, 6); s.roll += (Math.atan2(l - r, 1) - s.roll) * ease(dt, 6); s.spd = s.thr = 0;
        }
      }
      s.g.position.set(s.x, s.y, s.z); s.g.rotation.set(s.pitch, s.yaw, s.roll);
      this.wake(s, dt);
      if (s.driver !== null && s.wet > 0.2 && Math.abs(s.spd) > 5 && Math.random() < dt * Math.abs(s.spd) * 2.6) {
        const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), side = Math.random() < 0.5 ? -1 : 1, bowy = Math.random() < 0.5;
        this.splash(s.x + fx * (bowy ? 0.7 : -1.5) + fz * side * 0.45, s.y + 0.1, s.z + fz * (bowy ? 0.7 : -1.5) - fx * side * 0.45, 2, 1.3 + Math.abs(s.spd) * 0.13, fx * s.spd * 0.45 + fz * side * 2.2, fz * s.spd * 0.45 - fx * side * 2.2);
      }
    }
    const pos = this.spray.geometry.attributes.position;
    this.drops.forEach((p, i) => {
      if (p.life <= 0) { if (pos.getY(i) > -900) pos.setXYZ(i, 0, -999, 0); return; }
      p.life -= dt; p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      pos.setXYZ(i, p.x, p.life <= 0 ? -999 : p.y, p.z);
    });
    pos.needsUpdate = true;
    this.sprayMat.opacity = 0.8 - night * 0.5;
  }

  wake(s, dt) {
    for (const p of s.trail) p.age += dt;
    s.drop -= dt;
    if (s.driver !== null && s.drop <= 0 && Math.abs(s.spd) > 1.2) {
      s.drop = 0.085;
      s.trail.unshift({ x: s.x - Math.sin(s.yaw) * 1.1, z: s.z - Math.cos(s.yaw) * 1.1, px: Math.cos(s.yaw), pz: -Math.sin(s.yaw), age: 0, on: s.wet > 0.2 ? Math.min(1, Math.abs(s.spd) / 9) : 0 });
    }
    while (s.trail.length > TRAIL || (s.trail.length && s.trail[s.trail.length - 1].age > 4.2)) s.trail.pop();
    s.wake.visible = s.trail.length > 1;
    if (!s.wake.visible) return;
    const P = s.wake.geometry.attributes.position, U = s.wake.geometry.attributes.uvw;
    for (let i = 0; i < TRAIL; i++) {
      const p = s.trail[Math.min(i, s.trail.length - 1)], w = 0.4 + p.age * 1.25, a = i >= s.trail.length - 1 ? 0 : p.on * Math.max(0, 1 - p.age / 4) ** 1.2;
      for (let k = 0; k < 3; k++) { const o = (k - 1) * w, x = p.x + p.px * o, z = p.z + p.pz * o; P.setXYZ(i * 3 + k, x, this.waves.level(x, z) + 0.05, z); U.setXYZ(i * 3 + k, k - 1, i, a); }
    }
    P.needsUpdate = U.needsUpdate = true;
  }
}
