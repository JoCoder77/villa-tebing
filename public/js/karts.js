// What the karts and the yard's score boards look like. Handling lives in track.js.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { C } from './furniture.js';
import { KARTS, newKart } from './track.js';

function body(b, color) {
  b.box(0, 0.1, 0.05, 0.86, 0.07, 1.75, C.black).box(0, 0.16, 0.86, 0.66, 0.16, 0.44, color, { rx: 0.22 }).box(0, 0.1, 1.08, 1.16, 0.13, 0.16, color).box(0, 0.12, -0.92, 1.2, 0.16, 0.13, C.black);
  for (const s of [-1, 1]) b.box(s * 0.56, 0.11, 0, 0.26, 0.2, 0.84, color).box(s * 0.56, 0.31, 0, 0.2, 0.03, 0.7, C.white);
  b.box(0, 0.18, -0.24, 0.5, 0.1, 0.5, C.black).box(0, 0.24, -0.5, 0.5, 0.52, 0.1, C.black, { rx: -0.22 }).box(0.36, 0.16, -0.62, 0.34, 0.3, 0.36, C.steel).beam([0.42, 0.3, -0.7], [0.42, 0.42, -1.05], 0.05, C.slate, { seg: 6 });
  b.beam([0, 0.2, 0.72], [0, 0.56, 0.36], 0.022, C.steel).torus(0, 0.57, 0.35, 0.16, 0.022, C.black, { rx: -0.7, seg: 12 });
  for (const s of [-1, 1]) b.box(s * 0.24, 0.24, 1.09, 0.16, 0.07, 0.03, '#fff6dc', { mat: 'glow' }).box(s * 0.4, 0.2, -0.99, 0.16, 0.06, 0.02, C.red, { mat: 'glow' });
}

export class KartFleet {
  constructor(scene, materials) {
    const wb = [new Builder(1), new Builder(1)];
    wb.forEach((b, i) => { const w = i ? 0.24 : 0.17; b.cyl(0, -w / 2, 0, 0.17, 0.17, w, '#1b1c20', { seg: 12, rz: Math.PI / 2 }).box(0, -0.12, 0, w + 0.02, 0.24, 0.05, C.steel).box(0, -0.025, 0, w + 0.02, 0.05, 0.24, C.steel); });
    const wg = wb.map((b) => b.geometry('solid'));
    this.items = KARTS.map((d) => {
      const g = new THREE.Group(), b = new Builder(d.id + 20);
      g.rotation.order = 'YXZ'; body(b, d.color);
      for (const m of b.buckets.keys()) { const o = new THREE.Mesh(b.geometry(m), materials[m]); o.castShadow = m !== 'glow'; g.add(o); }
      const wheels = [[-0.55, 0.66, 0], [0.55, 0.66, 0], [-0.6, -0.62, 1], [0.6, -0.62, 1]].map(([x, z, k]) => { const o = new THREE.Group(), m = new THREE.Mesh(wg[k], materials.solid); m.castShadow = true; o.position.set(x, 0.17, z); o.add(m); g.add(o); return o; });
      scene.add(g);
      return { ...newKart(d), g, wheels, driver: null, to: null, turn: 0 };
    });
  }

  update(dt, mine) {
    const k = 1 - Math.exp(-dt * 10);
    for (const s of this.items) {
      if (s !== mine && s.to) {
        const far = Math.hypot(s.to[0] - s.x, s.to[2] - s.z) > 25 ? 1 : k, dy = Math.atan2(Math.sin(s.to[3] - s.yaw), Math.cos(s.to[3] - s.yaw));
        // lead a little, or fast karts trail behind where they really are
        const lead = 0.09 * s.to[6], x = s.to[0] + Math.sin(s.to[3]) * lead, z = s.to[2] + Math.cos(s.to[3]) * lead;
        s.x += (x - s.x) * far; s.y += (s.to[1] - s.y) * far; s.z += (z - s.z) * far; s.yaw += dy * far;
        s.pitch += (s.to[4] - s.pitch) * k; s.roll += (s.to[5] - s.roll) * k; s.spd = s.to[6]; s.slide = s.to[7]; s.turn = dy * 2;
      }
      s.g.position.set(s.x, s.y + 0.04, s.z); s.g.rotation.set(s.pitch, s.yaw, s.roll);
      s.wheels.forEach((w, i) => { w.children[0].rotation.x += s.spd * dt / 0.17; if (i < 2) w.rotation.y += (Math.max(-0.45, Math.min(0.45, s.turn)) - w.rotation.y) * k; });
    }
  }
}

// A sign that text can be written on.
export class Board {
  constructor(scene, d) {
    const c = (this.canvas = document.createElement('canvas')); c.width = 640; c.height = 640 * d.h / d.w | 0;
    this.map = new THREE.CanvasTexture(c); this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), new THREE.MeshBasicMaterial({ map: this.map }));
    m.position.set(d.x, d.y, d.z); m.rotation.y = d.ry; scene.add(m);
  }
  draw(title, rows, empty) {
    const c = this.canvas, g = c.getContext('2d'), f = (w, s) => { g.font = `${w} ${s}px "Gabarito Variable", Gabarito, sans-serif`; };
    g.fillStyle = '#10211f'; g.fillRect(0, 0, c.width, c.height); g.textBaseline = 'middle';
    g.fillStyle = '#f7b733'; g.textAlign = 'left'; f(800, 44); g.fillText(title, 26, 40);
    if (!rows.length) { g.fillStyle = '#c9d6cf'; f(500, 32); g.fillText(empty, 26, 110); }
    rows.slice(0, Math.floor((c.height - 72) / 44)).forEach(([a, b], i) => {
      const y = 96 + i * 44; g.fillStyle = i ? '#f7ecd9' : '#7dff9a'; f(600, 34); g.textAlign = 'left'; g.fillText(`${i + 1}  ${a}`, 26, y, c.width - 210); g.textAlign = 'right'; g.fillText(b, c.width - 26, y);
    });
    this.map.needsUpdate = true;
  }
}
export const lapText = (ms) => `${Math.floor(ms / 60000) ? `${Math.floor(ms / 60000)}:` : ''}${((ms % 60000) / 1000).toFixed(2).padStart(ms >= 60000 ? 5 : 1, '0')}`;
