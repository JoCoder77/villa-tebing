// Weather everyone shares: the server picks it, each client eases into it.
import * as THREE from 'three';

export const WEATHER = {
  sunny: { name: 'Sunny', cloud: 0.16, dim: 0, rain: 0, sea: 1.25, fog: 1100, wind: 0.25 },
  cloudy: { name: 'Cloudy', cloud: 0.62, dim: 0.35, rain: 0, sea: 1.4, fog: 900, wind: 0.45 },
  mist: { name: 'Sea mist', cloud: 0.55, dim: 0.42, rain: 0, sea: 1.05, fog: 170, wind: 0.1 },
  rain: { name: 'Rain', cloud: 0.92, dim: 0.66, rain: 0.55, sea: 1.6, fog: 480, wind: 0.6 },
  storm: { name: 'Thunderstorm', cloud: 1, dim: 0.86, rain: 1, sea: 2.15, fog: 330, wind: 1 },
};

// Highest roof or floor over each half metre, so rain stops at the thatch.
function coverMap(colliders) {
  const N = 256, X0 = -76, Z0 = -40, S = 0.6, h = new Float32Array(N * N).fill(-46);
  const put = (x0, x1, z0, z1, y) => { for (let j = Math.max(0, Math.ceil((z0 - Z0) / S - 0.5)); j < Math.min(N, (z1 - Z0) / S - 0.5); j++) for (let i = Math.max(0, Math.ceil((x0 - X0) / S - 0.5)); i < Math.min(N, (x1 - X0) / S - 0.5); i++) h[j * N + i] = Math.max(h[j * N + i], y); };
  for (const c of colliders) if (c.cam && c.x1 - c.x0 > 0.6 && c.z1 - c.z0 > 0.6) put(c.x0, c.x1, c.z0, c.z1, c.y1);
  put(-10.5, 10.5, -11.7, 11.7, 9.2); put(-25.6, -9.1, -13.6, 11.6, 8.8); put(9.1, 25.6, -13.6, 11.6, 8.8); put(-76, 77.6, 10.4, 113.6, 0);
  const t = new THREE.DataTexture(h, N, N, THREE.RedFormat, THREE.FloatType);
  t.needsUpdate = true;
  return { value: t };
}

export class Weather {
  constructor(scene, shared, colliders, quality) {
    this.now = { ...WEATHER.sunny }; this.goal = 'sunny'; this.flash = 0; this.speed = 0.16; this.wet = 0;
    this.calmFlashes = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const u = (this.uniforms = { ...shared, uCover: coverMap(colliders), uCam: { value: new THREE.Vector3() }, uWind: { value: 0.3 }, uMany: { value: 0 } });
    const cover = `uniform sampler2D uCover; uniform vec3 uCam; uniform float uTime,uWind,uMany; varying float vA;
      float coverAt(vec2 p){ vec2 q=(p-vec2(-76.0,-40.0))/153.6; return (q.x<0.0||q.y<0.0||q.x>1.0||q.y>1.0) ? -46.0 : texture2D(uCover,q).r; }`;
    const mat = (vs, fs) => new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: cover + vs, fragmentShader: fs });
    this.rain = new THREE.LineSegments(new THREE.BufferGeometry(), mat(`
      attribute vec4 seed; // xyz in 0..1, w = 0 head / 1 tail
      void main(){ vec3 box = vec3(30.0,20.0,30.0), vel = vec3(uWind*5.0,-21.0,uWind*3.0);
        vec3 p = seed.xyz*box + vel*uTime*(0.85+0.3*fract(seed.x*37.0));
        p = mod(p-uCam+box*0.5, box)-box*0.5+uCam; vec2 g = p.xz;
        p -= vel*0.022*seed.w; float keep = step(fract(seed.y*91.7+seed.z*13.1), uMany)*step(coverAt(g), p.y);
        vA = keep*(1.0-0.6*seed.w)*smoothstep(15.0,9.0,length(g-uCam.xz));
        gl_Position = keep<0.5 ? vec4(2.0,2.0,2.0,1.0) : projectionMatrix*viewMatrix*vec4(p,1.0); }`,
    'uniform vec3 uHor; varying float vA; void main(){ gl_FragColor=vec4(uHor*0.55+0.28, vA*0.42);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'));
    this.drips = new THREE.Points(new THREE.BufferGeometry(), mat(`
      attribute vec4 seed;
      void main(){ float life = uTime*(2.2+seed.w)+seed.w*7.0, n = floor(life), f = fract(life);
        vec2 p = fract(seed.xy+vec2(n*0.618,n*0.377))*24.0-12.0; p += floor(uCam.xz); float y = coverAt(p);
        float keep = step(seed.z,uMany)*step(-40.0,y)*step(abs(y-uCam.y),14.0); vA = keep*(1.0-f);
        vec4 e = viewMatrix*vec4(p.x,y+0.03+0.12*f*(1.0-f)*4.0,p.y,1.0); gl_Position = keep<0.5 ? vec4(2.0,2.0,2.0,1.0) : projectionMatrix*e;
        gl_PointSize = clamp((0.4+f)*46.0/-e.z,1.0,14.0); }`,
    'uniform vec3 uHor; varying float vA; void main(){ float d=length(gl_PointCoord-0.5); float r=smoothstep(0.5,0.38,d)*smoothstep(0.16,0.34,d); gl_FragColor=vec4(uHor*0.4+0.4, r*vA*0.6);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'));
    for (const o of [this.rain, this.drips]) { o.frustumCulled = false; o.renderOrder = 3; scene.add(o); }
    this.boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.5, 7), fog: false, side: THREE.DoubleSide, transparent: true });
    this.bolt = new THREE.Mesh(new THREE.BufferGeometry(), this.boltMat); this.bolt.visible = false; this.bolt.frustumCulled = false; scene.add(this.bolt);
    this.setQuality(quality);
  }

  setQuality(q) {
    const n = { high: 5200, low: 2200, lite: 900 }[q], a = new Float32Array(n * 8), d = new Float32Array((n / 5 | 0) * 4), zero = (k) => new THREE.BufferAttribute(new Float32Array(k * 3), 3);
    for (let i = 0; i < n; i++) { const s = [Math.random(), Math.random(), Math.random()]; a.set([...s, 0, ...s, 1], i * 8); }
    for (let i = 0; i < d.length; i++) d[i] = Math.random();
    for (const [o, arr] of [[this.rain, a], [this.drips, d]]) { o.geometry.dispose(); o.geometry = new THREE.BufferGeometry().setAttribute('position', zero(arr.length / 4)).setAttribute('seed', new THREE.BufferAttribute(arr, 4)); }
  }

  set(kind, instant = false) { this.goal = kind; if (instant) this.now = { ...WEATHER[kind] }; }

  strike({ x, z, seed }) {
    let r = seed;
    const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647), pos = [], side = new THREE.Vector2(z + 20, -x).normalize();
    const limb = (px, py, pz, w, end) => {
      while (py > end) {
        const nx = px + (rnd() - 0.5) * 26, ny = py - 8 - rnd() * 16, nz = pz + (rnd() - 0.5) * 26, a = side.x * w, b = side.y * w;
        pos.push(px - a, py, pz - b, px + a, py, pz + b, nx + a, ny, nz + b, px - a, py, pz - b, nx + a, ny, nz + b, nx - a, ny, nz - b);
        if (w > 0.7 && rnd() < 0.3) limb(nx, ny, nz, w * 0.45, ny - 60 - rnd() * 60);
        px = nx; py = ny; pz = nz;
      }
    };
    limb(x, 230, z, 1.3, -46);
    this.bolt.geometry.dispose();
    this.bolt.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.boltAge = 0;
  }

  update(dt, camera) {
    const g = WEATHER[this.goal], k = 1 - Math.exp(-dt * this.speed * 2.4);
    for (const n in g) if (typeof g[n] === 'number') this.now[n] += (g[n] - this.now[n]) * k;
    this.flash = 0;
    if (this.boltAge !== undefined) {
      const t = (this.boltAge += dt), glow = t < 0.09 ? 1 : t < 0.16 ? 0.25 : t < 0.24 ? 0.8 : Math.max(0, 0.7 - (t - 0.24) * 1.8);
      this.bolt.visible = glow > 0.02; this.boltMat.opacity = Math.min(1, glow);
      this.flash = this.calmFlashes ? Math.max(0, 0.16 - Math.abs(t - 0.4) * 0.4) : glow;
      if (t > 1) this.boltAge = undefined;
    }
    const u = this.uniforms;
    u.uCam.value.copy(camera.position); u.uWind.value = this.now.wind; u.uMany.value = this.now.rain;
    this.rain.visible = this.drips.visible = this.now.rain > 0.02;
  }
}
