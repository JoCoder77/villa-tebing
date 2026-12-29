import * as THREE from 'three';
import { WAVES, SEA_Y, ROCKS, CURL } from './waves.js';

// Tiling noise: rg = ripple slope, b = foam cells, a = smooth height (also used for clouds).
export function noiseTexture() {
  const N = 256, data = new Uint8Array(N * N * 4), waves = [], pts = [], T = Math.PI * 2 / N;
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 34; i++) { const f = 1.5 + r() * r() * 15, a = r() * 6.283, x = Math.round(Math.cos(a) * f), y = Math.round(Math.sin(a) * f); if (x || y) waves.push([x * T, y * T, r() * 6.283, 1 / Math.hypot(x, y) ** 0.9, Math.hypot(x, y)]); }
  for (let i = 0; i < 90; i++) pts.push([r() * N, r() * N]);
  const amp = Math.sqrt(waves.reduce((s, w) => s + w[3] ** 2, 0));
  const buckets = Array.from({ length: 64 }, () => []);
  for (const [px, py] of pts) for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { const x = px + ox, y = py + oy; for (let gx = Math.floor((x - 44) / 32); gx <= (x + 44) / 32; gx++) for (let gy = Math.floor((y - 44) / 32); gy <= (y + 44) / 32; gy++) if (gx >= 0 && gx < 8 && gy >= 0 && gy < 8) buckets[gy * 8 + gx].push([x, y]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let h = 0, sx = 0, sy = 0, d1 = 1e9, d2 = 1e9;
    for (const [kx, ky, p, a, f] of waves) { const th = kx * x + ky * y + p; h += Math.sin(th) * a; const c = Math.cos(th) * a; sx += c * kx / T; sy += c * ky / T; }
    for (const [px, py] of buckets[(y >> 5) * 8 + (x >> 5)]) { const d = (px - x) ** 2 + (py - y) ** 2; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    const i = (y * N + x) * 4, c = (v) => Math.max(0, Math.min(255, v));
    data[i] = c(128 + sx / amp * 24); data[i + 1] = c(128 + sy / amp * 24);
    data[i + 2] = c(255 - (Math.sqrt(d2) - Math.sqrt(d1)) * 20); data[i + 3] = c(128 + h / amp * 62);
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

const SHAPE = `
  uniform vec4 uWave[6]; uniform float uSea;
  float lineAt(float x){ return -17.0 + clamp((abs(x)-28.0)/34.0,0.0,1.0)*(sin(x*0.045)*13.0-5.0); }
  float shelter(vec2 p){ return 0.3 + 0.7*smoothstep(0.0,1.0,(lineAt(p.x)-p.y-6.0)/70.0); }`;

export class Sea {
  constructor(waves, shared, quality) {
    this.waves = waves;
    this.uniforms = {
      ...shared, uWave: { value: WAVES.map((w) => new THREE.Vector4(w.kx, w.kz, w.amp, 0)) }, uSea: { value: 1 },
      uRock: { value: ROCKS.map((r) => new THREE.Vector3(...r)) },
    };
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      uniforms: this.uniforms, defines: {},
      vertexShader: `${SHAPE}
        varying vec3 vP; varying vec2 vX; varying float vS;
        void main(){
          vec2 x = position.xz + modelMatrix[3].xz; float r = length(position.xz);
          vS = shelter(x) * uSea; vX = x; vec3 p = vec3(x.x, ${SEA_Y.toFixed(1)}, x.y);
          for (int i=0;i<6;i++){ vec4 w=uWave[i]; float k=length(w.xy), th=dot(w.xy,x)+w.w;
            float a = w.z*vS*(1.0-smoothstep(7.0,16.0,r*k*0.05)); // too fine for the mesh out there
            p.y += a*sin(th); p.xz += w.xy/k*a*${CURL}*cos(th); }
          vP = p; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
        }`,
      fragmentShader: `${SHAPE}
        varying vec3 vP; varying vec2 vX; varying float vS;
        uniform vec3 uTop,uHor,uSunCol,uLight; uniform float uTime,uNight,uLightPower,uDim,uRain,uFogFar,uFlash; uniform sampler2D uNoise; uniform vec3 uRock[8];
        void main(){
          vec3 V = cameraPosition-vP; float dist = length(V); V /= dist;
          vec2 s = vec2(0.0); float jac = 1.0, h = 0.0;
          for (int i=0;i<6;i++){ vec4 w=uWave[i]; float th=dot(w.xy,vX)+w.w, a=w.z*vS; s += w.xy*a*cos(th); h += a*sin(th); jac -= ${CURL}*length(w.xy)*a*sin(th); }
          vec4 n1 = texture2D(uNoise, vX*0.052+vec2(0.012,0.021)*uTime), n2 = texture2D(uNoise, vX.yx*0.017-vec2(0.006,0.009)*uTime);
          float rough = 0.55+0.3*uSea;
          s += ((n1.xy-0.5)*0.75 + (n2.xy-0.5)*0.6)*rough;
          #ifndef LITE
          vec4 n3 = texture2D(uNoise, vX*0.19+vec2(-0.05,0.043)*uTime);
          s += (n3.xy-0.5)*(0.4*rough + uRain*1.1)*(1.0-smoothstep(25.0,140.0,dist));
          #endif
          vec3 N = normalize(vec3(-s.x, max(jac,0.25), -s.y));
          N = normalize(mix(N, vec3(0.0,1.0,0.0), smoothstep(120.0,1100.0,dist)*0.65));
          float day = 1.0-uNight, lit = (0.16+0.84*day)*(1.0-0.55*uDim) + uFlash*0.35;
          float ndv = max(dot(N,V),0.0), F = 0.02+0.98*pow(1.0-ndv,5.0)*0.82;
          vec3 R = reflect(-V,N); R.y = abs(R.y);
          vec3 sky = mix(uHor,uTop,pow(smoothstep(0.0,0.62,R.y),0.62));
          float off = lineAt(vX.x)-vX.y;
          vec3 deep = mix(vec3(0.004,0.055,0.10), vec3(0.03,0.075,0.095), uDim), shoal = mix(vec3(0.03,0.40,0.42), vec3(0.06,0.22,0.23), uDim);
          vec3 body = mix(shoal, deep, smoothstep(0.0,85.0,off+(n2.a-0.5)*40.0));
          // light coming through the thin tops of waves
          float back = pow(max(dot(-V.xz, uLight.xz),0.0),2.0);
          body += vec3(0.01,0.23,0.20)*clamp(h*0.34+0.16,0.0,0.9)*(0.35+back)*(1.0-0.5*uDim);
          vec3 c = mix(body*lit, sky, F);
          float sp = max(dot(R,uLight),0.0);
          c += uSunCol*uLightPower*(pow(sp,420.0)*5.0 + pow(sp,46.0)*0.22)*(1.0-uDim*0.8);
          float cell = n1.b*0.6 + texture2D(uNoise, vX*0.13-vec2(0.02,0.01)*uTime).b*0.4;
          float crest = smoothstep(0.80-0.10*uSea, 0.44, jac + (n2.a-0.5)*0.35);
          float edge = off + (n1.a-0.5)*7.0 + sin(uTime*0.6+vX.x*0.05)*1.4;
          float wash = smoothstep(6.0,0.5,edge) + 0.55*smoothstep(1.8,0.0,abs(edge-10.0-sin(uTime*0.4)*3.0));
          for (int i=0;i<8;i++){ float d = length(vX-uRock[i].xy)-uRock[i].z; wash = max(wash, smoothstep(3.4,0.0,d+(n1.a-0.5)*4.0)); }
          float foam = clamp(smoothstep(0.98-0.75*crest,1.0,cell)*step(0.02,crest)*0.85 + wash*smoothstep(0.95-wash*0.75,1.05,cell+0.12),0.0,1.0);
          c = mix(c, vec3(0.90,0.95,0.96)*lit*0.95+uHor*0.05, foam*(1.0-smoothstep(250.0,800.0,dist)*0.6));
          c = mix(c, uHor, smoothstep(uFogFar*0.12, uFogFar*1.15, dist));
          gl_FragColor = vec4(c,1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.setQuality(quality);
  }

  // Rings that grow with distance, always centred on the viewer.
  setQuality(q) {
    const [rings, seg] = { high: [170, 200], low: [110, 128], lite: [70, 84] }[q], pos = [], idx = [], grow = (1500 / 0.7) ** (1 / rings);
    for (let i = 0; i <= rings; i++) { const r = i ? 0.7 * grow ** i + i * 0.12 : 0; for (let j = 0; j < seg; j++) { const a = (j + (i % 2) / 2) / seg * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
    this.mesh.geometry.dispose();
    this.mesh.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(idx);
    const m = this.mesh.material, lite = q !== 'high';
    if (!!m.defines.LITE !== lite) { if (lite) m.defines.LITE = 1; else delete m.defines.LITE; m.needsUpdate = true; }
  }

  update(camera) {
    this.mesh.position.set(camera.position.x, 0, camera.position.z);
    this.uniforms.uSea.value = this.waves.size;
    this.waves.phase.forEach((p, i) => { this.uniforms.uWave.value[i].w = p; });
  }
}
