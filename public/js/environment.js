// Cliff, jungle, ocean, sky and the day/night cycle.
import * as THREE from 'three';
import { Builder } from './builder.js';
import * as F from './furniture.js';
import { POOL } from './house.js';
import { nearTrack } from './track.js';
import { Waves, shore, ROCKS, BOATS, SEA_Y } from './waves.js';
import { Sea, noiseTexture } from './sea.js';
import { Weather } from './weather.js';
const { C } = F;

const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function buildLandscape() {
  const b = new Builder(41), r = b.rand;
  const xs = [];
  for (let x = -330; x < -34; x += 7) xs.push(x);
  xs.push(-33, -29.5, -27, -25.2, -20, -15, -10, -5, 0, 5, 10, 15, 20, 25.2, 27, 29.5, 33);
  for (let x = 40; x <= 330; x += 7) xs.push(x);
  const home = [[-26, -60], [-18, -45.5], [-14, -37], [-12.5, -27], [-8.5, -18], [-6.5, -10.5], [-4.2, -5.1], [10.35, -5.0], [10.4, -0.35], [19, 0.2], [29, 2.4], [42, 6], [55, 10.2], [69, 15.2], [85, 21], [104, 28.5], [112.6, 32], [126, 37.5], [150, 48], [190, 60]];
  const wild = [[-26, -60], [-18, -45.5], [-15, -35], [-13, -25], [-11, -15], [-10, -7], [-7.5, 0.4], [2, 1.8], [10, 2.2], [19, 3], [29, 5], [42, 8], [55, 12], [69, 17], [85, 23], [104, 30.5], [112.6, 34], [126, 39.5], [150, 50], [190, 62]];
  const grid = xs.map((x) => {
    const inside = Math.abs(x) <= 25.3, off = shore(x), lift = clamp01((Math.abs(x) - 30) / 40) * (Math.sin(x * 0.06 + 1) * 5 + 2);
    return (inside ? home : wild).map(([z, y], j) => {
      const fixed = inside && j >= 6 && j <= 9, k = fixed ? 0 : j < 6 ? 1.6 : j > 11 ? 1.9 : 0.8;
      const zz = z + off * (j < 9 ? 1 : 0.4) + (r() - 0.5) * 2 * k;
      const yard = Math.abs(x) < 78 && j >= 6 && !(inside && j < 8), px = x + (fixed || inside ? 0 : (r() - 0.5) * 2.4);
      if (yard) return [px, z < 113 ? -0.5 - 0.2 * r() : (z - 111) * 0.55 + r() * 2, z < 113 ? z + (j < 9 && !inside ? off : 0) : z]; // levelled for the backyard and the track
      return [px, y + (j > 1 ? lift * clamp01((y + 45) / 45) : 0) + (r() - 0.5) * k * 1.6, inside && j < 6 ? Math.min(zz, z + 1) : zz];
    });
  });
  const rock = ['#4e4a45', '#7d7466', '#b8a98e', '#cdbd9f', '#bfae90', '#a8987c'];
  for (let i = 0; i < xs.length - 1; i++) {
    const inside = Math.abs(xs[i]) <= 25.3 && Math.abs(xs[i + 1]) <= 25.3;
    for (let j = 0; j < home.length - 1; j++) {
      const green = inside ? j >= 8 : j >= 6;
      const col = green ? ['#5f9a4c', '#4f8a45', '#6fa653'][(r() * 3) | 0] : j < 6 ? (r() < 0.12 && j > 2 ? '#6f8f52' : rock[j]) : '#8d7f69';
      b.quad(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1], col, 'land', 0.08);
    }
  }
  const topY = (x, z) => { // height of the green bits, sampled from the grid
    let i = xs.findIndex((v) => v > x) - 1;
    if (i < 0) i = 0;
    const row = grid[i];
    for (let j = 6; j < row.length - 1; j++) if (z >= row[j][2] && z <= row[j + 1][2]) return row[j][1] + (row[j + 1][1] - row[j][1]) * (z - row[j][2]) / (row[j + 1][2] - row[j][2] || 1);
    return 0;
  };
  const clear = (x, z, s) => (Math.abs(x) > 74 + s || z > 114 + s || z < 9 - s) && nearTrack(x, z) > s + 1.5;
  // palms and jungle, thicker further from the house
  for (let i = 0; i < 130; i++) {
    const x = (r() - 0.5) * 300, side = Math.abs(x) > 30, z = side ? shore(x) - 2 + r() * (r() > 0.4 ? 150 : 50) : 118 + r() * 40;
    if (!clear(x, z, 3)) continue;
    F.palmFronds(b, x, topY(x, z) - 0.4, z, { h: 6 + r() * 6, len: 2.6 + r() * 1.3, n: 9, trunk: 0.2, lean: (r() - 0.5) * 4 });
  }
  for (let i = 0; i < 330; i++) {
    const x = (r() - 0.5) * 330, side = Math.abs(x) > 29, z = side ? shore(x) - 3 + r() * 165 : 116 + r() * 60, s = 1 + r() * 2.6;
    if (!clear(x, z, s)) continue;
    b.ball(x, topY(x, z) + s * 0.4, z, s, [C.leaf, C.leaf2, C.leafDark, '#4b8f3f', '#79a84a'][(r() * 5) | 0], { sy: 0.75, ry: r() * 6, vary: 0.12 });
  }
  // shrubs clinging to the rock face
  for (let i = 0; i < 70; i++) {
    const col = (r() * xs.length) | 0, j = 2 + ((r() * 4) | 0), p = grid[col][j];
    b.ball(p[0], p[1] + 0.3, p[2] - 0.2, 0.7 + r() * 1.1, r() > 0.5 ? C.leaf : '#6f9a48', { sy: 0.7, detail: 0 });
  }
  // sea stacks and boulders
  const tall = [24, 13, 19, 9, 5, 5, 7, 6];
  ROCKS.forEach(([x, z, foot], i) => {
    const s = foot / 1.2, h = tall[i];
    b.ball(x, -46 + h * 0.35, z, s, '#a89a80', { sy: h / s * 0.7, ry: r() * 3, vary: 0.1 }).ball(x, -45, z, s * 1.35, '#57524b', { sy: 0.35 });
    if (h > 10) for (let k = 0; k < 4; k++) b.ball(x + (r() - 0.5) * s, -46 + h * 1.0, z + (r() - 0.5) * s, s * 0.4, C.leaf, { sy: 0.6 });
  });
  // islands on the horizon
  for (const [x, z, s] of [[-420, -900, 130], [-260, -980, 80], [520, -820, 110]]) for (let k = 0; k < 4; k++) b.ball(x + k * s * 0.7, -52, z + r() * 40, s * (0.5 + r() * 0.5), '#6f8d86', { sy: 0.35 + r() * 0.3 });
  return b;
}

// ---------- lamp light volume ----------
// All lamps are baked into a small 3D texture with walls taken into account, so
// every room is lit at once for the price of one texture lookup.
export function bakeLamps(lights, world, yardLights = []) {
  const A = volume(lights, world.colliders.filter((c) => c.cam), 0.5, { x: -27, y: -4.5, z: -28 }, { x: 108, y: 27, z: 78 });
  const B = volume(yardLights, [], 2, { x: -80, y: -18, z: -74 }, { x: 80, y: 16, z: 95 }); // outside there is little to cast a shadow
  return { ...A, uYardCol: B.uLampCol, uYardDir: B.uLampDir, uYardMin: B.uLampMin, uYardSize: B.uLampSize };
}
function volume(lights, walls, CELL, o, n) {
  const count = n.x * n.y * n.z, col = new Float32Array(count * 3), dir = new Float32Array(count * 3);
  for (const l of lights) {
    const R = l.dist, c = new THREE.Color(l.color);
    const near = walls.filter((w) => w.x1 > l.x - R && w.x0 < l.x + R && w.y1 > l.y - R && w.y0 < l.y + R && w.z1 > l.z - R && w.z0 < l.z + R);
    const lo = (a) => Math.max(0, Math.floor((l[a] - R - o[a]) / CELL)), hi = (a) => Math.min(n[a] - 1, Math.ceil((l[a] + R - o[a]) / CELL));
    for (let k = lo('z'); k <= hi('z'); k++) for (let j = lo('y'); j <= hi('y'); j++) for (let i = lo('x'); i <= hi('x'); i++) {
      const dx = l.x - (o.x + (i + 0.5) * CELL), dy = l.y - (o.y + (j + 0.5) * CELL), dz = l.z - (o.z + (k + 0.5) * CELL), d = Math.hypot(dx, dy, dz);
      if (d > R) continue;
      const x = l.x - dx, y = l.y - dy, z = l.z - dz;
      let blocked = false;
      for (const w of near) {
        let t0 = 0, t1 = 1;
        const f = (p, q, a0, a1) => { const v = q || 1e-9; let s = (a0 - p) / v, e = (a1 - p) / v; if (s > e) [s, e] = [e, s]; if (s > t0) t0 = s; if (e < t1) t1 = e; };
        f(x, dx, w.x0, w.x1); if (t0 >= t1) continue;
        f(y, dy, w.y0, w.y1); if (t0 >= t1) continue;
        f(z, dz, w.z0, w.z1);
        if (t0 < t1) { blocked = true; break; }
      }
      const fall = (1 - d / R) ** 2 / (0.35 + 0.12 * d) * l.power * (blocked ? 0.07 : 1), q = (k * n.y * n.x + j * n.x + i) * 3;
      col[q] += c.r * fall; col[q + 1] += c.g * fall; col[q + 2] += c.b * fall;
      dir[q] += dx / d * fall; dir[q + 1] += dy / d * fall; dir[q + 2] += dz / d * fall;
    }
  }
  const A = new Uint8Array(count * 4), B = new Uint8Array(count * 4), enc = (v) => Math.min(255, Math.sqrt(v / 4) * 255);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) A[i * 4 + k] = enc(col[i * 3 + k]);
    const l = Math.hypot(dir[i * 3], dir[i * 3 + 1], dir[i * 3 + 2]) || 1;
    for (let k = 0; k < 3; k++) B[i * 4 + k] = (dir[i * 3 + k] / l * 0.5 + 0.5) * 255;
  }
  const tex = (data) => {
    const t = new THREE.Data3DTexture(data, n.x, n.y, n.z);
    t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    return t;
  };
  return {
    uLampCol: { value: tex(A) }, uLampDir: { value: tex(B) }, uLampPower: { value: 1 },
    uLampMin: { value: new THREE.Vector3(o.x, o.y, o.z) }, uLampSize: { value: new THREE.Vector3(n.x, n.y, n.z).multiplyScalar(CELL) },
  };
}

export function lampLit(material, lamps) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, lamps);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLampPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvLampPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLampPos;
      uniform highp sampler3D uLampCol, uLampDir, uYardCol, uYardDir;
      uniform vec3 uLampMin, uLampSize, uYardMin, uYardSize;
      uniform float uLampPower;`)
      .replace('#include <aomap_fragment>', `
      {
        vec3 wn = inverseTransformDirection(normal, viewMatrix);
        vec3 lp = (vLampPos + wn * 0.32 - uLampMin) / uLampSize;
        if (all(greaterThan(lp, vec3(0.0))) && all(lessThan(lp, vec3(1.0)))) {
          vec3 lc = texture(uLampCol, lp).rgb; lc = lc * lc * 4.0;
          vec3 ld = texture(uLampDir, lp).rgb * 2.0 - 1.0;
          reflectedLight.indirectDiffuse += lc * (0.6 + 0.4 * dot(wn, ld)) * uLampPower * diffuseColor.rgb;
        } else {
          lp = (vLampPos + wn * 0.5 - uYardMin) / uYardSize;
          if (all(greaterThan(lp, vec3(0.0))) && all(lessThan(lp, vec3(1.0)))) {
            vec3 lc = texture(uYardCol, lp).rgb; lc = lc * lc * 4.0;
            vec3 ld = texture(uYardDir, lp).rgb * 2.0 - 1.0;
            reflectedLight.indirectDiffuse += lc * (0.6 + 0.4 * dot(wn, ld)) * uLampPower * diffuseColor.rgb;
          }
        }
      }`);
  };
  return material;
}

// ---------- sky ----------
const KEYS = [
  // hour, zenith, horizon, light colour, light power, ambient sky, ambient ground, ambient power, night
  [0, '#070d24', '#14284a', '#a9c4ff', 0.55, '#5d7ab8', '#1f2a40', 0.62, 1],
  [4.7, '#0a1330', '#2a3a62', '#a9c4ff', 0.4, '#6680bb', '#262f45', 0.6, 1],
  [5.7, '#2c4679', '#e08a70', '#ffb08a', 0.0, '#a996b8', '#4c4650', 0.85, 0.75],
  [6.8, '#4a86c4', '#ffd2a0', '#ffc890', 1.8, '#c4d0e4', '#8a7762', 1.2, 0.2],
  [9, '#2f86d0', '#c5e6f2', '#fff0d6', 2.8, '#d3e8fa', '#a5957a', 1.55, 0],
  [13, '#2277cc', '#b9e2f2', '#fff7e8', 3.1, '#d8ecfc', '#ab9b80', 1.6, 0],
  [16, '#3b86c8', '#ffe2b4', '#ffe0ac', 2.9, '#dbe1ec', '#ad9470', 1.45, 0.02],
  [17.4, '#4a6eb0', '#ffb26a', '#ffae62', 2.8, '#d6bfc4', '#a07a5c', 1.2, 0.25],
  [18.2, '#4a4c92', '#ff7d4f', '#ff8046', 1.7, '#b795b5', '#7a5650', 0.95, 0.65],
  [18.75, '#2b2f68', '#d4586a', '#ff8a60', 0.0, '#8a7fb4', '#4a4058', 0.8, 0.9],
  [19.7, '#0d1538', '#2c3566', '#a9c4ff', 0.4, '#6680bf', '#262d48', 0.65, 1],
  [24, '#070d24', '#14284a', '#a9c4ff', 0.55, '#5d7ab8', '#1f2a40', 0.62, 1],
].map((k) => k.map((v) => (typeof v === 'string' ? new THREE.Color(v) : v)));

const noFog = { depthWrite: false, depthTest: true, fog: false };

export class Environment {
  constructor(scene, lamps, quality, colliders) {
    this.lamps = lamps;
    this.grey = new THREE.Color(); this.top = new THREE.Color(); this.horizon = new THREE.Color();
    this.sunDir = new THREE.Vector3(); this.moonDir = new THREE.Vector3(); this.lightDir = new THREE.Vector3();
    this.night = 0;
    this.fog = scene.fog = new THREE.Fog(0xffffff, 160, 1100);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    const s = this.sun.shadow;
    s.mapSize.setScalar(quality === 'high' ? 4096 : 2048);
    this.sun.castShadow = quality !== 'lite';
    Object.assign(s.camera, { left: -36, right: 36, top: 32, bottom: -32, near: 1, far: 170 });
    s.bias = -0.0004; s.normalBias = 0.045;
    this.sun.target.position.set(0, 0, -6);
    scene.add(this.hemi, this.sun, this.sun.target);
    this.u = {
      uTime: { value: 0 }, uTop: { value: this.top }, uHor: { value: this.horizon }, uSun: { value: this.sunDir }, uMoon: { value: this.moonDir },
      uSunCol: { value: new THREE.Color() }, uNight: { value: 0 }, uLight: { value: this.lightDir }, uLightPower: { value: 1 },
      uDim: { value: 0 }, uCloud: { value: 0.2 }, uRain: { value: 0 }, uFlash: { value: 0 }, uFogFar: { value: 1100 }, uNoise: { value: noiseTexture() },
    };
    this.waves = new Waves();
    this.sea = new Sea(this.waves, this.u, quality);
    this.weather = new Weather(scene, this.u, colliders, quality);
    scene.add((this.dome = this.makeSky()), this.sea.mesh, this.makePool());
    this.makeClouds(scene);
    this.makeLife(scene);
  }

  makeSky() {
    const m = new THREE.ShaderMaterial({
      ...noFog, side: THREE.BackSide, uniforms: this.u,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform vec3 uTop,uHor,uSun,uMoon,uSunCol; uniform float uNight,uTime,uDim,uCloud,uFlash; uniform sampler2D uNoise;
        float hash(vec3 p){ p = fract(p*vec3(443.897,441.423,437.195)); p += dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
        void main(){
          vec3 d = normalize(vD); float h = max(d.y, 0.0);
          vec3 c = mix(uHor, uTop, pow(smoothstep(0.0, 0.62, h), 0.62));
          float sd = max(dot(d, uSun), 0.0);
          float up = smoothstep(-0.12, 0.05, uSun.y);
          c += uSunCol * (pow(sd, 6.0)*0.22 + pow(sd, 60.0)*0.4) * up;
          c = mix(c, uSunCol * 6.0 + 1.0, smoothstep(0.9990, 0.99925, sd) * up);
          float md = dot(d, uMoon);
          float moon = smoothstep(0.99885, 0.9990, md) * uNight;
          vec3 cr = floor(d * 260.0);
          c = mix(c, vec3(2.4,2.5,2.7) * (0.82 + 0.25*hash(cr)), moon);
          c += vec3(0.25,0.32,0.5) * pow(max(md,0.0), 240.0) * uNight * 0.7;
          vec3 g = d * 170.0; vec3 id = floor(g); float s = hash(id);
          float star = step(0.9935, s) * smoothstep(0.5, 0.12, length(fract(g) - 0.5));
          star *= 0.65 + 0.35 * sin(uTime * 2.0 + s * 900.0);
          c += star * uNight * uNight * smoothstep(0.02, 0.3, d.y) * 1.8 * (1.0 - moon);
          // cloud deck, flattening toward the horizon
          vec2 q = d.xz / (h + 0.14) * 0.055;
          float n = texture2D(uNoise, q + uTime*0.0009).a*0.58 + texture2D(uNoise, q*2.7 - uTime*0.0013).a*0.28 + texture2D(uNoise, q*7.1).a*0.14;
          float cover = smoothstep(0.80 - uCloud*0.75, 0.98 - uCloud*0.62, n) * smoothstep(0.0, 0.16, d.y);
          vec3 cc = mix(uHor*1.05 + uSunCol*0.10*(1.0-uNight), uHor*(0.5 + 0.42*n), max(uDim, uNight*0.6));
          cc += uSunCol * pow(sd, 10.0) * 0.35 * up * (1.0-uDim);
          c = mix(c, cc, cover * (0.86 + 0.14*uDim));
          c += vec3(0.55,0.62,0.85) * uFlash * (0.35 + 0.65*cover) * 0.75;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), m);
    mesh.frustumCulled = false; mesh.renderOrder = -10;
    return mesh;
  }

  makePool() {
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vP; uniform float uTime; void main(){ vec3 p=(modelMatrix*vec4(position,1.0)).xyz; p.y += sin(p.x*1.6+uTime*1.5)*0.018+sin(p.z*2.1-uTime*1.2)*0.018; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);}',
      fragmentShader: `varying vec3 vP; uniform vec3 uTop,uHor,uSunCol,uLight; uniform float uTime,uNight,uLightPower;
        void main(){
          vec3 n = normalize(cross(dFdx(vP),dFdy(vP))); if(n.y<0.0) n=-n;
          vec3 v = normalize(cameraPosition-vP); vec2 q=vP.xz*2.2;
          float k = 0.0; for(int i=0;i<3;i++){ q += vec2(sin(q.y+uTime*0.7), cos(q.x-uTime*0.6)); k += abs(sin(q.x)*sin(q.y)); }
          k = pow(1.0-k/3.0, 5.0);
          vec3 c = mix(vec3(0.05,0.5,0.6), vec3(0.03,0.42,0.55), uNight)*(1.0-0.25*uNight) + k*mix(0.55,0.4,uNight)*vec3(0.7,1.0,1.0);
          float fr = pow(1.0-max(dot(n,v),0.0), 4.0);
          c = mix(c, mix(uHor,uTop,0.3), fr*0.6);
          c += uSunCol*pow(max(dot(n,normalize(v+uLight)),0.0),120.0)*uLightPower;
          gl_FragColor = vec4(c, 0.55+0.35*fr);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const g = new THREE.PlaneGeometry(POOL.x1 - POOL.x0, POOL.z1 - POOL.z0, 40, 16).rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(0, POOL.y, (POOL.z0 + POOL.z1) / 2);
    return mesh;
  }

  makeClouds(scene) {
    this.cloudMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.92 });
    this.clouds = new THREE.Group();
    const b = new Builder(5);
    for (let i = 0; i < 15; i++) {
      const cb = new Builder(100 + i), n = 4 + ((b.rand() * 4) | 0);
      for (let k = 0; k < n; k++) {
        const r = 14 + b.rand() * 16;
        cb.ball((k - n / 2) * 19, b.rand() * 6, b.rand() * 14, r, '#ffffff', { sy: 0.42, vary: 0.03 });
      }
      const g = cb.geometry('solid'), nor = g.attributes.normal, col = g.attributes.color;
      for (let v = 0; v < col.count; v++) { const s = 0.72 + 0.28 * (nor.getY(v) * 0.5 + 0.5); col.setXYZ(v, s, s, s + 0.02); }
      const mesh = new THREE.Mesh(g, this.cloudMat), a = i / 15 * Math.PI * 2;
      mesh.position.set(Math.cos(a) * (560 + b.rand() * 240), 120 + b.rand() * 120, Math.sin(a) * (560 + b.rand() * 240));
      mesh.lookAt(0, mesh.position.y, 0);
      this.clouds.add(mesh);
    }
    scene.add(this.clouds);
  }

  makeLife(scene) {
    // outrigger boats
    const b = new Builder(9);
    b.ball(0, 0.25, 0, 1, C.white, { sx: 0.55, sy: 0.5, sz: 3.6 }).ball(0, 0.42, 0, 1, C.teal, { sx: 0.5, sy: 0.35, sz: 3.3 });
    for (const s of [-1, 1]) { b.beam([s * 2.2, 0.1, -2.4], [s * 2.2, 0.1, 2.4], 0.1, C.bamboo).beam([0, 0.8, s * 1.3], [2.2, 0.15, s * 1.3], 0.05, C.bamboo).beam([0, 0.8, s * 1.3], [-2.2, 0.15, s * 1.3], 0.05, C.bamboo); }
    b.beam([0, 0.6, 0.3], [0, 5.2, 0], 0.07, C.teak).tri([0, 5, 0], [0, 1.2, -2.6], [0, 1, 2], C.coral, 'leaf');
    const mats = { solid: lampLit(new THREE.MeshLambertMaterial({ vertexColors: true }), this.lamps), leaf: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) };
    this.boats = BOATS.map(([x, z, ry]) => {
      const g = new THREE.Group();
      for (const k of ['solid', 'leaf']) g.add(new THREE.Mesh(b.geometry(k), mats[k]));
      g.position.set(x, SEA_Y, z); g.rotation.y = ry;
      scene.add(g);
      return g;
    });
    // birds: two flapping triangles each
    const wing = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, 0, 0, -0.25, 1.1, 0, -0.1], 3));
    const bm = new THREE.MeshBasicMaterial({ color: '#39424d', side: THREE.DoubleSide });
    this.birds = Array.from({ length: 9 }, (_, i) => {
      const g = new THREE.Group(), L = new THREE.Mesh(wing, bm), R = new THREE.Mesh(wing, bm);
      R.scale.x = -1; g.add(L, R); scene.add(g);
      return { g, L, R, r: 34 + (i % 4) * 9, o: i * 0.21 + (i > 5 ? 3 : 0), y: 7 + (i % 3) * 3 };
    });
  }

  setQuality(q) {
    this.sea.setQuality(q); this.weather.setQuality(q);
    this.sun.castShadow = q !== 'lite';
    const n = q === 'high' ? 4096 : 2048, sh = this.sun.shadow;
    if (sh.mapSize.x !== n) { sh.mapSize.setScalar(n); sh.map?.dispose(); sh.map = null; }
  }

  // seaTime comes from the server's clock, so everyone rides the same waves.
  update(hour, time, dt, seaTime, camera) {
    this.weather.update(dt, camera);
    const W = this.weather.now, flash = this.weather.flash;
    let i = 0;
    while (KEYS[i + 1][0] < hour) i++;
    const A = KEYS[i], B = KEYS[i + 1], t = clamp01((hour - A[0]) / (B[0] - A[0])), num = (k) => A[k] + (B[k] - A[k]) * t;
    this.top.lerpColors(A[1], B[1], t); this.horizon.lerpColors(A[2], B[2], t);
    this.sun.color.lerpColors(A[3], B[3], t);
    this.hemi.color.lerpColors(A[5], B[5], t); this.hemi.groundColor.lerpColors(A[6], B[6], t); this.hemi.intensity = num(7);
    this.night = num(8);
    // overcast skies lose their colour and the sun its punch
    for (const [c, k] of [[this.top, 0.92], [this.horizon, 0.8]]) {
      const l = c.r * 0.25 + c.g * 0.6 + c.b * 0.15, g = l * (1 - W.dim * 0.5);
      c.lerp(this.grey.setRGB(g * 0.86, g * 0.95, g * 1.05), W.dim * k);
    }
    this.hemi.color.lerp(this.grey.setRGB(0.62, 0.68, 0.76), W.dim * 0.7);
    this.hemi.intensity = this.hemi.intensity * (1 - W.dim * 0.34) + flash * 1.6;
    const gloom = Math.max(this.night, W.dim > 0.4 ? (W.dim - 0.4) * 0.95 : 0);
    const a = (hour - 6.1) / 12.5 * Math.PI, c = Math.cos(a), s = Math.sin(a);
    this.sunDir.set(c * 0.42, s, c * 0.9 - Math.max(0, s) * 0.35).normalize();
    const m = ((hour - 18.4 + 24) % 24) / 11.8 * Math.PI;
    this.moonDir.set(Math.cos(m) * 0.75, 0.16 + 0.42 * Math.sin(m), -0.8).normalize();
    const day = hour > 5.7 && hour < 18.75;
    this.lightDir.copy(day ? this.sunDir : this.moonDir);
    if (day) this.lightDir.y = Math.max(this.lightDir.y, 0.06);
    this.sun.intensity = num(4) * (1 - W.dim * 0.97);
    // the shadow map covers the house, or whichever part of the yard you are in
    const P = camera.position, away = P.y > -20 && (P.z > 12 || Math.abs(P.x) > 34 || P.z < -40);
    if (away) this.sun.target.position.set(Math.round(P.x / 8) * 8, 0, Math.round(P.z / 8) * 8); else this.sun.target.position.set(0, 0, -6);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.lightDir.normalize(), 85);
    const u = this.u;
    u.uTime.value = time; u.uNight.value = this.night; u.uSunCol.value.copy(this.sun.color); u.uLightPower.value = this.sun.intensity / 2.6;
    u.uDim.value = W.dim; u.uCloud.value = W.cloud; u.uRain.value = W.rain; u.uFlash.value = flash; u.uFogFar.value = W.fog;
    this.fog.near = W.fog * 0.13; this.fog.far = W.fog;
    this.waves.size = W.sea; this.waves.setTime(seaTime); this.sea.update(camera);
    this.fog.color.copy(this.horizon);
    this.lamps.uLampPower.value = 0.22 + 0.95 * gloom;
    this.cloudMat.color.copy(this.horizon).lerp(this.sun.color, 0.35 * (1 - this.night)).multiplyScalar((1.15 - this.night * 0.35) * (1 - W.dim * 0.3));
    this.clouds.rotation.y = time * 0.0022;
    this.boats.forEach((g, k) => { g.position.y = this.waves.level(g.position.x, g.position.z) + 0.1; g.rotation.z = Math.sin(time * 0.7 + k * 2) * 0.07 * (0.5 + W.sea); });
    for (const q of this.birds) {
      const w = time * 0.14 + q.o, f = Math.sin(time * 7 + q.o * 9) * 0.55 * (Math.sin(time * 0.5 + q.o) > -0.3 ? 1 : 0.1);
      q.g.visible = this.night < 0.7 && W.rain < 0.3;
      q.g.position.set(Math.cos(w) * q.r, q.y + Math.sin(w * 2) * 2, -48 + Math.sin(w) * q.r * 0.6);
      q.g.rotation.y = -w;
      q.L.rotation.z = f; q.R.rotation.z = -f;
    }
  }
}
