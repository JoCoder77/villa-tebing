// The shape of the sea. The same sum of Gerstner waves runs here (so swimmers and
// jet skis float on it) and in the shader in sea.js (so you see what you ride).
export const SEA_Y = -46;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
// How far headlands push the shoreline out (negative z) at a given x.
export const shore = (x) => clamp01((Math.abs(x) - 28) / 34) * (Math.sin(x * 0.045) * 13 - 5);
export const shoreLine = (x) => -17 + shore(x);
export const ROCKS = [[-62, -58, 9.5], [-74, -50, 6], [70, -74, 10.5], [82, -66, 6], [-14, -32, 3.4], [47, -46, 3.2], [-33, -37, 4.6], [36, -38, 4]];
export const BOATS = [[-48, -95, 0.4], [55, -140, 2], [8, -210, 1.2], [-120, -190, 2.6]];
export const CURL = 0.85;

// heading, wavelength (m), amplitude (m)
const SPEC = [[1.45, 61, 0.5], [1.95, 37, 0.36], [1.05, 23, 0.23], [2.4, 13.5, 0.12], [0.6, 8.3, 0.06], [1.7, 5.1, 0.032]];
export const WAVES = SPEC.map(([a, len, amp]) => { const k = 2 * Math.PI / len; return { kx: Math.cos(a) * k, kz: Math.sin(a) * k, k, amp, w: Math.sqrt(9.81 * k), phase: 0 }; });

export class Waves {
  constructor() { this.size = 0.8; this.phase = WAVES.map(() => 0); }
  setTime(t) { WAVES.forEach((w, i) => { this.phase[i] = -((w.w * t) % (Math.PI * 2)); }); }
  // Calmer in the lee of the cliff.
  shelter(x, z) { const s = clamp01((shoreLine(x) - z - 6) / 70); return 0.3 + 0.7 * s * s * (3 - 2 * s); }

  // Water height at a world position. Gerstner waves also move water sideways,
  // so step back to find which bit of water ended up here.
  level(x, z) {
    const s = this.size * this.shelter(x, z);
    let x0 = x, z0 = z, y = 0;
    for (let n = 0; n < 3; n++) {
      let ox = 0, oz = 0;
      y = 0;
      for (let i = 0; i < WAVES.length; i++) {
        const w = WAVES[i], th = w.kx * x0 + w.kz * z0 + this.phase[i], c = Math.cos(th) * w.amp * s * CURL / w.k;
        y += Math.sin(th) * w.amp * s; ox += w.kx * c; oz += w.kz * c;
      }
      if (n < 2) { x0 = x - ox; z0 = z - oz; }
    }
    return SEA_Y + y;
  }
}

// Floating ramps to launch jet skis from, each with a ring hanging in the air past its lip.
export const RAMP = { L: 10, W: 5.6, H: 3.1 };
export const RAMPS = [[12, -108, 3.14], [-46, -128, 2.4], [66, -122, 3.7], [-104, -112, 1.2], [118, -150, -1.9], [-8, -188, 2.75], [40, -232, 0.6]].map(([x, z, yaw], i) => ({ i, x, z, yaw, fx: Math.sin(yaw), fz: Math.cos(yaw) }));
for (const r of RAMPS) r.ring = { x: r.x + r.fx * 15.5, y: 6.1, z: r.z + r.fz * 15.5, r: 2.9 };
// Along (0 at the low end) and across a ramp, or null when off it.
export function onRamp(r, x, z, pad = 0) {
  const dx = x - r.x, dz = z - r.z, u = dx * r.fx + dz * r.fz + RAMP.L / 2, v = dx * r.fz - dz * r.fx;
  return u > -pad && u < RAMP.L + pad && Math.abs(v) < RAMP.W / 2 + pad ? { u, v } : null;
}
export const rampTop = (r, u, waves) => waves.level(r.x, r.z) * 0.5 + SEA_Y * 0.5 - 0.35 + (u / RAMP.L) ** 1.25 * RAMP.H;
