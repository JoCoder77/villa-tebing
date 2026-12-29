// Collects low poly shapes into a few big vertex-coloured meshes, and records
// colliders, seats, lights and interactables as it goes. Has no DOM
// dependency, so tests can build the whole villa in Node.
import * as THREE from 'three';

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const shapeCache = new Map();
function shape(key, make) {
  let pos = shapeCache.get(key);
  if (!pos) {
    let g = make();
    if (g.index) g = g.toNonIndexed();
    pos = g.attributes.position.array;
    shapeCache.set(key, pos);
  }
  return pos;
}

const UP = new THREE.Vector3(0, 1, 0);
const colorCache = new Map();
function lin(hex) {
  let c = colorCache.get(hex);
  if (!c) colorCache.set(hex, (c = new THREE.Color(hex)));
  return c;
}

export class Builder {
  constructor(seed = 7) {
    this.rand = rng(seed);
    this.buckets = new Map();
    this.colliders = [];
    this.seats = [];
    this.lights = [];
    this.interacts = [];
    this.tables = [];
    this.cabs = []; // arcade cabinets
    this.anchors = {};
    this.m = new THREE.Matrix4();
    this.stack = [];
    this.angle = 0;
  }

  // Run fn with everything it draws moved to (x, y, z) and turned by ry.
  at(x, y, z, ry, fn) {
    this.stack.push([this.m, this.angle]);
    const t = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    this.m = this.m.clone().multiply(t);
    this.angle += ry;
    fn(this);
    [this.m, this.angle] = this.stack.pop();
    return this;
  }

  point(x, y, z) {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.m);
  }

  emit(pos, local, color, mat = 'solid', vary = 0.05) {
    let b = this.buckets.get(mat);
    if (!b) this.buckets.set(mat, (b = { p: [], n: [], c: [] }));
    const m = local ? this.m.clone().multiply(local) : this.m;
    const e = m.elements;
    const base = lin(color);
    const k = 1 + (this.rand() - 0.5) * 2 * vary;
    const v = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < pos.length; i += 9) {
      for (let j = 0; j < 9; j += 3) {
        const x = pos[i + j], y = pos[i + j + 1], z = pos[i + j + 2];
        v[j] = e[0] * x + e[4] * y + e[8] * z + e[12];
        v[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        v[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      }
      const ax = v[3] - v[0], ay = v[4] - v[1], az = v[5] - v[2];
      const bx = v[6] - v[0], by = v[7] - v[1], bz = v[8] - v[2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-9) continue;
      nx /= l; ny /= l; nz /= l;
      for (let j = 0; j < 9; j += 3) {
        b.p.push(v[j], v[j + 1], v[j + 2]);
        b.n.push(nx, ny, nz);
        b.c.push(base.r * k, base.g * k, base.b * k);
      }
    }
  }

  // Boxes sit on y (y is the bottom, x/z the centre).
  box(x, y, z, w, h, d, color, o = {}) {
    const l = new THREE.Matrix4();
    if (o.rx || o.ry || o.rz) l.makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0));
    l.setPosition(x, y + h / 2, z).scale(new THREE.Vector3(w, h, d));
    if (color !== null) this.emit(shape('box', () => new THREE.BoxGeometry(1, 1, 1)), l, color, o.mat, o.vary);
    if (o.solid) this.collide(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, o);
    return this;
  }

  cyl(x, y, z, r0, r1, h, color, o = {}) {
    const seg = o.seg || 8;
    const l = new THREE.Matrix4();
    if (o.rx || o.ry || o.rz) l.makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0));
    l.setPosition(x, y + h / 2, z).scale(new THREE.Vector3(o.sx || 1, h, o.sz || 1));
    const key = `cyl${seg}|${r0.toFixed(4)}|${r1.toFixed(4)}|${o.open ? 1 : 0}`;
    this.emit(shape(key, () => new THREE.CylinderGeometry(r1, r0, 1, seg, 1, !!o.open)), l, color, o.mat, o.vary);
    if (o.solid) {
      const r = Math.max(r0, r1) * 0.9;
      this.collide(x - r, y, z - r, x + r, y + h, z + r, o);
    }
    return this;
  }

  // Blobby low poly ball, centred on (x, y, z).
  ball(x, y, z, r, color, o = {}) {
    const d = o.detail ?? 1;
    const l = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0));
    l.setPosition(x, y, z).scale(new THREE.Vector3(r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1)));
    this.emit(shape('ico' + d, () => new THREE.IcosahedronGeometry(1, d)), l, color, o.mat, o.vary);
    return this;
  }

  torus(x, y, z, r, tube, color, o = {}) {
    const l = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx ?? Math.PI / 2, o.ry || 0, o.rz || 0));
    l.setPosition(x, y, z);
    const arc = o.arc || Math.PI * 2;
    this.emit(
      shape(`tor${r}|${tube}|${arc}|${o.seg || 12}`, () => new THREE.TorusGeometry(r, tube, 5, o.seg || 12, arc)),
      l, color, o.mat, o.vary);
    return this;
  }

  // A beam between two points.
  beam(a, b, r, color, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const dir = B.clone().sub(A), len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
    const l = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, len, 1));
    const seg = o.seg || 4, r1 = o.r1 ?? r;
    this.emit(shape(`beam${seg}|${r.toFixed(4)}|${r1.toFixed(4)}`, () => new THREE.CylinderGeometry(r1, r, 1, seg)), l, color, o.mat, o.vary);
    return this;
  }

  quad(a, b, c, d, color, mat, vary) {
    this.emit([...a, ...b, ...c, ...a, ...c, ...d], null, color, mat, vary);
    return this;
  }

  tri(a, b, c, color, mat, vary) {
    this.emit([...a, ...b, ...c], null, color, mat, vary);
    return this;
  }

  collide(x0, y0, z0, x1, y1, z1, o = {}) {
    const box = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)).applyMatrix4(this.m);
    this.colliders.push({
      x0: box.min.x, y0: box.min.y, z0: box.min.z,
      x1: box.max.x, y1: box.max.y, z1: box.max.z,
      cam: !!o.cam,
    });
    return this;
  }

  // Seat: y is the surface you sit on, ry the direction you face.
  seat(x, y, z, ry = 0, o = {}) {
    const p = this.point(x, y, z);
    this.seats.push({ id: this.seats.length, x: p.x, y: p.y, z: p.z, ry: this.angle + ry, pose: 'sit', label: 'Sit', ...o });
    return this;
  }

  light(x, y, z, color = '#ffc98a', power = 1, dist = 10) {
    const p = this.point(x, y, z);
    this.lights.push({ x: p.x, y: p.y, z: p.z, color, power, dist });
    return this;
  }

  interact(x, y, z, r, label, action) {
    const p = this.point(x, y, z);
    this.interacts.push({ x: p.x, y: p.y, z: p.z, r, label, action });
    return this;
  }

  geometry(mat) {
    const b = this.buckets.get(mat);
    if (!b) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    return g;
  }

  triangles() {
    let n = 0;
    for (const b of this.buckets.values()) n += b.p.length / 9;
    return n;
  }
}
