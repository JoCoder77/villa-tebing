// Every piece draws at the local origin, standing on y = 0 and facing +z.
export const C = {
  teak: '#a5673a', dark: '#5d3823', pale: '#d3a873', bamboo: '#cfae6a', rattan: '#c39a5f',
  plaster: '#f1e8d8', marble: '#ebe6dd', stone: '#b5aa98', slate: '#5d605f', black: '#22262a',
  brass: '#d9a441', steel: '#a9b1b5', cream: '#f3e9d6', white: '#fbf8f1', linen: '#e4d9c3',
  leaf: '#3f8a4c', leaf2: '#5aa653', leafDark: '#2b6440', palm: '#4f9a4a', trunk: '#8a6a49',
  teal: '#1f7a78', coral: '#ef6f53', sun: '#f7b733', navy: '#26385f', plum: '#6b3a62',
  sage: '#93a583', clay: '#c4694a', sky: '#6db7d6', pink: '#f2a0a8', red: '#c8372f',
  warm: '#ffd9a0', neonPink: '#ff5fa8', neonBlue: '#4fd8ff', neonGreen: '#7dff9a',
};
const PI = Math.PI;

const legs = (b, w, d, h, r, color) => {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(sx * w / 2, 0, sz * d / 2, r * 0.7, r, h, color, { seg: 6 });
};

// ---------- seating ----------
export function sofa(b, { w = 2.6, color = C.linen, accent = C.teal, frame = C.teak } = {}) {
  b.box(0, 0.08, 0, w, 0.16, 1, frame, { solid: true });
  b.collide(-w / 2, 0, -0.5, w / 2, 0.44, 0.5);
  b.collide(-w / 2, 0, -0.55, w / 2, 0.95, -0.25);
  const n = Math.max(1, Math.round((w - 0.4) / 0.85)), cw = (w - 0.4) / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.2 + cw * (i + 0.5);
    b.box(x, 0.24, 0.06, cw - 0.03, 0.22, 0.86, color);
    b.box(x, 0.46, -0.3, cw - 0.05, 0.46, 0.2, color, { rx: -0.16 });
    b.seat(x, 0.46, 0.1);
  }
  for (const s of [-1, 1]) {
    b.box(s * (w / 2 - 0.1), 0.24, 0, 0.2, 0.38, 1, color);
    b.box(s * (w / 2 - 0.42), 0.48, -0.12, 0.4, 0.36, 0.14, s > 0 ? accent : C.sun, { rx: -0.35, rz: s * 0.15 });
  }
}

export function armchair(b, { color = C.sage } = {}) {
  legs(b, 0.7, 0.7, 0.2, 0.04, C.dark);
  b.box(0, 0.2, 0, 0.86, 0.24, 0.84, color);
  b.box(0, 0.42, -0.34, 0.86, 0.55, 0.18, color, { rx: -0.15 });
  for (const s of [-1, 1]) b.box(s * 0.42, 0.2, 0.02, 0.14, 0.42, 0.8, color);
  b.collide(-0.48, 0, -0.45, 0.48, 0.44, 0.42).collide(-0.48, 0, -0.45, 0.48, 0.95, -0.2);
  b.seat(0, 0.45, 0.08);
}

export function eggChair(b, { color = C.cream } = {}) {
  b.cyl(0, 0, -0.1, 0.5, 0.5, 0.05, C.black, { seg: 10 });
  b.beam([0, 0, -0.62], [0, 1.9, -0.62], 0.035, C.black).beam([0, 1.9, -0.62], [0, 2.1, 0], 0.035, C.black);
  b.beam([0, 2.1, 0], [0, 1.75, 0], 0.015, C.black);
  // woven shell: meridians and hoops over the back and sides of an egg, open at the front
  const egg = (az, el) => [Math.sin(az) * Math.cos(el) * 0.6, 1.08 + Math.sin(el) * 0.7, -Math.cos(az) * Math.cos(el) * 0.55];
  for (let i = -5; i <= 5; i++) for (let k = 0; k < 7; k++) b.beam(egg(i * 0.36, -1.5 + k * 0.43), egg(i * 0.36, -1.5 + (k + 1) * 0.43), Math.abs(i) === 5 ? 0.03 : 0.014, C.rattan);
  for (const el of [-0.85, -0.45, -0.05, 0.35, 0.75]) for (let i = -5; i < 5; i++) b.beam(egg(i * 0.36, el), egg((i + 1) * 0.36, el), 0.013, C.rattan);
  b.ball(0, 0.6, 0.02, 0.44, color, { sy: 0.4 }).ball(0, 0.98, -0.32, 0.36, color, { sz: 0.35 });
  b.collide(-0.55, 0, -0.65, 0.55, 0.7, 0.4);
  b.seat(0, 0.74, 0.1);
}

export function beanbag(b, { color = C.coral } = {}) {
  b.ball(0, 0.28, 0, 0.55, color, { sy: 0.6 }).ball(0, 0.55, -0.26, 0.36, color, { sy: 0.8 });
  b.collide(-0.42, 0, -0.45, 0.42, 0.4, 0.42);
  b.seat(0, 0.4, 0.08);
}

export function chair(b, { color = C.linen, wood = C.teak } = {}) {
  legs(b, 0.4, 0.4, 0.44, 0.025, wood);
  b.box(0, 0.42, 0, 0.48, 0.07, 0.48, color);
  b.box(0, 0.6, -0.23, 0.46, 0.38, 0.05, wood, { rx: -0.12 });
  b.collide(-0.24, 0, -0.26, 0.24, 0.48, 0.24);
  b.seat(0, 0.49, 0.02);
}

export function stool(b, { h = 0.7, color = C.clay } = {}) {
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2 + PI / 4;
    b.beam([Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], [Math.cos(a) * 0.13, h, Math.sin(a) * 0.13], 0.02, C.dark);
  }
  b.torus(0, 0.25, 0, 0.18, 0.012, C.brass, { seg: 8 });
  b.cyl(0, h - 0.02, 0, 0.2, 0.21, 0.09, color, { seg: 10 });
  b.collide(-0.17, 0, -0.17, 0.17, h + 0.07, 0.17);
  b.seat(0, h + 0.07, 0.02);
}

export function lounger(b, { color = C.white } = {}) {
  b.box(0, 0.2, 0.1, 0.72, 0.08, 2, C.teak);
  legs(b, 0.6, 1.7, 0.2, 0.04, C.teak);
  b.box(0, 0.28, 0.42, 0.68, 0.1, 1.35, color);
  b.box(0, 0.42, -0.55, 0.68, 0.1, 0.75, color, { rx: 0.5 });
  b.box(0, 0.62, -0.7, 0.44, 0.09, 0.24, C.sun, { rx: 0.5 });
  b.collide(-0.36, 0, -0.95, 0.36, 0.38, 1.1);
  b.seat(0, 0.42, 0.15, 0, { pose: 'lounge', label: 'Lounge' });
}

export function daybed(b, { color = C.cream, drape = C.white } = {}) {
  b.box(0, 0.05, 0, 2.2, 0.28, 2, C.teak);
  b.box(0, 0.33, 0, 2.05, 0.16, 1.85, color);
  b.collide(-1.1, 0, -1, 1.1, 0.44, 1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(sx * 1.05, 0, sz * 0.95, 0.09, 2.35, 0.09, C.dark, { solid: true });
    b.box(sx * 0.98, 0.35, sz * 0.88, 0.1, 1.95, 0.16, drape);
  }
  for (const s of [-1, 1]) {
    b.box(0, 2.3, s * 0.95, 2.2, 0.08, 0.09, C.dark);
    b.box(s * 1.05, 2.3, 0, 0.09, 0.08, 2, C.dark);
  }
  b.box(0, 2.38, 0, 2.3, 0.05, 2.1, drape);
  for (let i = 0; i < 4; i++) b.box(-0.75 + i * 0.5, 0.52, -0.7, 0.44, 0.36, 0.16, [C.teal, C.sun, C.coral, C.linen][i], { rx: -0.3 });
  b.seat(-0.5, 0.49, 0.4).seat(0.5, 0.49, 0.4);
}

// ---------- bedrooms ----------
export function bed(b, { w = 2.2, color = C.teal, frame = C.teak, canopy = false, head = 1.25 } = {}) {
  const L = 2.2;
  b.box(0, 0, 0, w + 0.3, 0.26, L + 0.2, frame);
  b.box(0, 0.26, 0.02, w, 0.28, L, C.white);
  b.box(0, 0.42, 0.42, w + 0.05, 0.16, L - 0.75, color);
  b.box(0, 0.5, -0.2, w + 0.06, 0.1, 0.32, C.white);
  b.box(0, 0, -L / 2 - 0.14, w + 0.9, head, 0.12, frame, { solid: true });
  for (let i = -4; i <= 4; i++) b.box(i * (w + 0.7) / 9, 0.1, -L / 2 - 0.07, 0.05, head - 0.15, 0.04, C.dark);
  for (const s of [-1, 1]) {
    b.box(s * w * 0.25, 0.55, -0.78, w * 0.4, 0.16, 0.46, C.white, { rx: 0.25 });
    b.box(s * w * 0.2, 0.62, -0.5, 0.42, 0.34, 0.13, s > 0 ? color : C.linen, { rx: -0.45 });
    b.seat(s * w * 0.25, 0.58, 0.1, 0, { pose: 'lie', label: 'Lie down' });
  }
  b.collide(-w / 2 - 0.15, 0, -L / 2 - 0.1, w / 2 + 0.15, 0.54, L / 2 + 0.1);
  if (canopy) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.box(sx * (w / 2 + 0.08), 0, sz * (L / 2 + 0.02), 0.09, 2.5, 0.09, C.dark);
      b.box(sx * (w / 2 + 0.02), 0.6, sz * (L / 2 - 0.12), 0.1, 1.85, 0.22, C.white);
    }
    for (const s of [-1, 1]) {
      b.box(0, 2.45, s * (L / 2 + 0.02), w + 0.25, 0.08, 0.08, C.dark);
      b.box(s * (w / 2 + 0.08), 2.45, 0, 0.08, 0.08, L + 0.1, C.dark);
    }
  }
}

export function nightstand(b, { color = C.warm } = {}) {
  b.box(0, 0.12, 0, 0.5, 0.4, 0.42, C.teak, { solid: true });
  b.box(0, 0.3, 0.215, 0.42, 0.02, 0.02, C.brass);
  b.cyl(0, 0.52, 0, 0.09, 0.05, 0.2, C.clay, { seg: 6 }).cyl(0, 0.72, 0, 0.17, 0.11, 0.22, color, { mat: 'glow', seg: 8 });
}

export function bunk(b, { color = C.coral } = {}) {
  for (const y of [0.3, 1.75]) {
    b.box(0, y, 0, 1.25, 0.14, 2.2, C.teak);
    b.box(0, y + 0.14, 0, 1.12, 0.16, 2.08, C.white);
    b.box(0, y + 0.22, 0.35, 1.16, 0.11, 1.4, color);
    b.box(0, y + 0.3, -0.8, 0.7, 0.13, 0.38, C.white);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * 0.62, 0, sz * 1.08, 0.09, 2.35, 0.09, C.dark);
  b.box(-0.62, 2.05, 0.2, 0.05, 0.2, 1.7, C.dark).box(0.62, 2.05, -0.3, 0.05, 0.2, 1.4, C.dark);
  for (let i = 0; i < 5; i++) b.box(0.66, 0.35 + i * 0.36, 0.75, 0.05, 0.05, 0.5, C.dark);
  b.collide(-0.66, 0, -1.12, 0.66, 0.56, 1.12).collide(-0.66, 1.75, -1.12, 0.66, 2.05, 1.12);
  b.seat(0, 0.62, 0.05, 0, { pose: 'lie', label: 'Lie down' });
  b.seat(0, 2.07, 0.05, 0, { pose: 'lie', label: 'Climb into top bunk' });
}

export function wardrobe(b, { w = 2.4 } = {}) {
  b.box(0, 0, 0, w, 2.5, 0.6, C.teak, { solid: true });
  const n = Math.round(w / 0.6);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * w / n;
    b.box(x, 0.08, 0.31, w / n - 0.04, 2.34, 0.03, C.pale);
    b.box(x + (i % 2 ? -1 : 1) * (w / n / 2 - 0.08), 1.1, 0.34, 0.025, 0.3, 0.03, C.brass);
  }
}

export function desk(b, { w = 1.6, gamer = false } = {}) {
  b.box(0, 0.72, 0, w, 0.06, 0.7, gamer ? C.black : C.teak);
  b.collide(-w / 2, 0, -0.35, w / 2, 0.78, 0.35);
  for (const s of [-1, 1]) b.box(s * (w / 2 - 0.05), 0, 0, 0.06, 0.72, 0.6, gamer ? C.black : C.dark);
  if (gamer) {
    for (const s of [-1, 0, 1]) b.box(s * 0.62, 1.0, -0.2 + Math.abs(s) * 0.07, 0.58, 0.34, 0.03, [C.neonPink, C.neonBlue, C.neonGreen][s + 1], { mat: 'glow', ry: -s * 0.3 });
    b.box(0, 0.78, 0.1, 0.5, 0.02, 0.16, C.neonBlue, { mat: 'glow' });
    b.box(w / 2 - 0.15, 0.78, 0, 0.2, 0.46, 0.44, C.black).box(w / 2 - 0.26, 0.84, 0, 0.01, 0.34, 0.34, C.neonPink, { mat: 'glow' });
  } else {
    b.box(0, 0.78, 0, 0.4, 0.02, 0.28, C.steel).box(0, 0.79, -0.15, 0.4, 0.26, 0.02, C.black, { rx: -0.2 });
    b.cyl(-w / 2 + 0.2, 0.78, -0.12, 0.08, 0.06, 0.2, C.clay, { seg: 6 });
    b.ball(-w / 2 + 0.2, 1.08, -0.12, 0.16, C.leaf2, { mat: 'leaf' });
  }
  b.at(0, 0, 0.7, PI, () => (gamer ? gamerChair(b) : chair(b)));
}

function gamerChair(b) {
  b.cyl(0, 0.04, 0, 0.28, 0.06, 0.1, C.black, { seg: 5 }).cyl(0, 0.1, 0, 0.03, 0.03, 0.34, C.steel);
  b.box(0, 0.42, 0, 0.52, 0.1, 0.52, C.black).box(0, 0.52, -0.25, 0.5, 0.82, 0.1, C.black, { rx: -0.1 });
  for (const s of [-1, 1]) b.box(s * 0.2, 0.55, -0.2, 0.07, 0.75, 0.1, C.neonPink, { rx: -0.1 });
  b.collide(-0.27, 0, -0.3, 0.27, 0.5, 0.27);
  b.seat(0, 0.52, 0.02);
}

export function tv(b, { w = 2, y = 1.2, color = '#2d6f8f' } = {}) {
  b.box(0, y, 0.03, w, w * 0.56, 0.06, C.black);
  b.box(0, y + 0.04, 0.07, w - 0.08, w * 0.56 - 0.08, 0.01, color, { mat: 'glow' });
  b.box(0, 0.25, 0.25, w + 0.4, 0.35, 0.45, C.teak, { solid: true });
}

export function vanity(b) {
  b.box(0, 0.35, 0, 1.7, 0.45, 0.55, C.teak, { solid: true }).box(0, 0.8, 0, 1.8, 0.06, 0.6, C.marble);
  for (const s of [-1, 1]) {
    b.cyl(s * 0.42, 0.86, 0, 0.16, 0.24, 0.13, C.white, { seg: 10 });
    b.box(s * 0.42, 0.86, -0.22, 0.03, 0.28, 0.03, C.brass).box(s * 0.42, 1.12, -0.15, 0.03, 0.03, 0.16, C.brass);
  }
  b.box(0, 1.25, -0.25, 1.7, 1, 0.03, '#bcd8de').box(0, 1.2, -0.27, 1.8, 1.1, 0.03, C.warm, { mat: 'glow' });
}

export function bathtub(b) {
  b.cyl(0, 0, 0, 0.42, 0.52, 0.58, C.white, { seg: 12, sx: 1.75 });
  b.cyl(0, 0.56, 0, 0.45, 0.45, 0.03, '#8fd3dc', { seg: 12, sx: 1.8 });
  b.beam([1.0, 0, -0.35], [1.0, 1, -0.35], 0.025, C.brass).beam([1.0, 1, -0.35], [0.72, 0.95, -0.2], 0.025, C.brass);
  b.collide(-0.88, 0, -0.5, 0.88, 0.56, 0.5);
  b.seat(-0.35, 0.3, 0, PI / 2, { label: 'Get in the bath' });
}

export function toilet(b) {
  b.cyl(0, 0, 0.05, 0.16, 0.22, 0.4, C.white, { seg: 8, sz: 1.3 }).box(0, 0.35, -0.25, 0.42, 0.5, 0.18, C.white);
  b.collide(-0.22, 0, -0.34, 0.22, 0.42, 0.33);
  b.seat(0, 0.42, 0.1);
}

export function shower(b) {
  b.box(0, 0, 0, 1.3, 0.05, 1.2, C.slate);
  b.box(0, 2.25, -0.2, 0.42, 0.03, 0.42, C.brass).beam([0, 2.27, -0.2], [0, 2.27, -0.6], 0.02, C.brass);
  b.box(0.66, 0.05, 0, 0.03, 2.1, 1.2, '#cfeef0', { mat: 'glass', solid: true });
}

// ---------- tables, storage, kitchen ----------
export function coffeeTable(b, { r = 0.65, wood = C.teak } = {}) {
  b.cyl(0, 0, 0, r * 0.55, r * 0.7, 0.32, C.dark, { seg: 9 }).cyl(0, 0.32, 0, r, r * 0.97, 0.09, wood, { seg: 11, solid: true });
  b.collide(-r * 0.8, 0, -r * 0.8, r * 0.8, 0.41, r * 0.8);
  b.box(-0.18, 0.41, 0.1, 0.34, 0.04, 0.24, C.teal, { ry: 0.3 }).box(-0.17, 0.45, 0.1, 0.28, 0.03, 0.2, C.coral, { ry: 0.1 });
  b.cyl(0.25, 0.41, -0.1, 0.12, 0.16, 0.1, C.stone, { seg: 7 });
  for (let i = 0; i < 4; i++) b.ball(0.25 + Math.cos(i * 1.6) * 0.06, 0.54, -0.1 + Math.sin(i * 1.6) * 0.06, 0.06, i % 2 ? C.sun : C.coral, { detail: 0 });
}

export function diningTable(b, { w = 6, seats = 6 } = {}) {
  b.box(0, 0.7, 0, w, 0.1, 1.3, C.teak);
  b.collide(-w / 2, 0, -0.62, w / 2, 0.8, 0.62);
  for (const s of [-1, 1]) b.box(s * w * 0.33, 0, 0, 0.18, 0.7, 0.9, C.dark);
  for (let i = 0; i < seats; i++) {
    const x = -w / 2 + (i + 0.5) * w / seats;
    for (const s of [-1, 1]) {
      b.at(x, 0, s * 0.95, s > 0 ? PI : 0, () => chair(b, { color: C.sage }));
      b.cyl(x, 0.8, s * 0.4, 0.11, 0.15, 0.02, C.white, { seg: 10 }).cyl(x + 0.22, 0.8, s * 0.35, 0.03, 0.045, 0.14, '#d9f0f0', { seg: 6, mat: 'glass' });
    }
  }
  for (const x of [-w * 0.3, 0, w * 0.3]) {
    b.cyl(x, 0.8, 0, 0.1, 0.07, 0.22, C.clay, { seg: 7 });
    for (let i = 0; i < 5; i++) b.ball(x + Math.cos(i * 1.26) * 0.12, 1.1 + (i % 2) * 0.08, Math.sin(i * 1.26) * 0.12, 0.09, [C.white, C.sun, C.leaf2][i % 3], { detail: 0 });
  }
}

export function roundTable(b, { r = 0.7, seats = 4, color = C.clay } = {}) {
  b.cyl(0, 0, 0, 0.35, 0.1, 0.1, C.dark, { seg: 9 }).cyl(0, 0.1, 0, 0.07, 0.07, 0.6, C.dark).cyl(0, 0.7, 0, r, r, 0.07, C.pale, { seg: 14 });
  b.collide(-r * 0.75, 0, -r * 0.75, r * 0.75, 0.77, r * 0.75).cyl(0, 0.77, 0, 0.08, 0.06, 0.2, C.teal, { seg: 7 }).ball(0, 1.08, 0, 0.16, C.leaf2, { mat: 'leaf' });
  for (let i = 0; i < seats; i++) { const a = i / seats * PI * 2; b.at(Math.sin(a) * (r + 0.3), 0, Math.cos(a) * (r + 0.3), a + PI, () => chair(b, { color })); }
}

export function bookshelf(b, { w = 2.4, h = 2.6 } = {}) {
  b.box(0, 0, -0.17, w, h, 0.03, C.dark);
  b.collide(-w / 2, 0, -0.2, w / 2, h, 0.2);
  for (const s of [-1, 1]) b.box(s * w / 2, 0, 0, 0.05, h, 0.38, C.teak);
  const rows = Math.round(h / 0.43), cols = [C.teal, C.coral, C.sun, C.navy, C.cream, C.plum, C.sage, C.clay];
  for (let r = 0; r <= rows; r++) {
    const y = r * (h - 0.05) / rows;
    b.box(0, y, 0, w, 0.05, 0.38, C.teak);
    if (r === rows) break;
    let x = -w / 2 + 0.1;
    while (x < w / 2 - 0.15) {
      if (b.rand() < 0.12) {
        b.cyl(x + 0.14, y + 0.05, 0.02, 0.07, 0.11, 0.2, C.clay, { seg: 6 });
        x += 0.36;
      } else {
        const t = 0.05 + b.rand() * 0.05, bh = 0.22 + b.rand() * 0.11;
        b.box(x + t / 2, y + 0.05, 0.02, t - 0.006, bh, 0.24, cols[(b.rand() * cols.length) | 0]);
        x += t;
      }
    }
  }
}

export function kitchenRun(b, { w = 11 } = {}) {
  b.box(0, 0, 0, w, 0.88, 0.65, C.dark, { solid: true }).box(0, 0.88, 0, w, 0.06, 0.7, C.marble);
  b.box(0, 0.94, -0.33, w, 0.9, 0.04, C.teal, { vary: 0.1 });
  const n = Math.floor(w / 0.7);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * w / n;
    b.box(x, 0.06, 0.33, w / n - 0.03, 0.78, 0.02, C.teak).box(x, 0.76, 0.35, 0.22, 0.02, 0.02, C.brass);
    if (i > 2 && i < n - 3) b.box(x, 2.0, -0.15, w / n - 0.03, 0.75, 0.36, C.teak);
  }
  b.box(0, 1.94, -0.15, w - 4, 0.03, 0.1, C.warm, { mat: 'glow' });
  b.box(-w / 2 + 0.8, 0, 0, 1.5, 2.4, 0.75, C.steel, { solid: true });
  b.box(-w / 2 + 0.8, 0.1, 0.38, 0.015, 2.2, 0.015, C.black).box(-w / 2 + 0.7, 0.9, 0.4, 0.03, 0.8, 0.04, C.black).box(-w / 2 + 0.9, 0.9, 0.4, 0.03, 0.8, 0.04, C.black);
  b.box(1.4, 0.94, 0, 1, 0.02, 0.5, C.black);
  for (const x of [1.15, 1.65]) for (const z of [-0.12, 0.12]) b.torus(x, 0.97, z, 0.08, 0.01, C.coral, { mat: 'glow', seg: 8 });
  b.cyl(1.15, 0.97, -0.12, 0.13, 0.13, 0.16, C.brass, { seg: 10 });
  b.box(-1.4, 0.93, 0, 0.8, 0.02, 0.42, C.slate).beam([-1.4, 0.94, -0.25], [-1.4, 1.35, -0.25], 0.02, C.brass).beam([-1.4, 1.35, -0.25], [-1.4, 1.3, -0.02], 0.02, C.brass);
  for (let i = 0; i < 5; i++) b.cyl(2.7 + i * 0.16, 0.94, -0.18, 0.05, 0.05, 0.16 + (i % 3) * 0.05, [C.clay, C.cream, C.sage][i % 3], { seg: 6 });
}

export function island(b, { w = 4.6 } = {}) {
  b.box(0, 0, 0, w - 0.4, 0.9, 0.9, C.teak, { solid: true }).box(0, 0.9, 0, w, 0.09, 1.25, C.marble, { solid: true });
  for (let i = -8; i <= 8; i++) b.box(i * (w - 0.5) / 17, 0.02, 0.46, 0.06, 0.86, 0.02, C.dark);
  b.cyl(-0.9, 0.99, 0, 0.2, 0.3, 0.12, C.pale, { seg: 9 });
  for (let i = 0; i < 7; i++) b.ball(-0.9 + Math.cos(i * 0.9) * 0.14, 1.15, Math.sin(i * 0.9) * 0.14, 0.09, [C.sun, C.coral, C.leaf2][i % 3], { detail: 0 });
  b.box(0.8, 0.99, 0, 0.6, 0.03, 0.36, C.pale).ball(0.7, 1.06, 0, 0.08, C.clay, { sx: 2 });
  for (let i = 0; i < 5; i++) b.at(-w / 2 + (i + 0.5) * w / 5, 0, 0.95, PI, () => stool(b));
}

export function barCounter(b, { w = 5 } = {}) {
  b.box(0, 0, 0, w, 1.02, 0.6, C.dark, { solid: true }).box(0, 1.02, 0.08, w + 0.2, 0.07, 0.85, C.teak);
  for (let i = 0; i < w * 5; i++) b.cyl(-w / 2 + 0.1 + i * 0.2, 0.05, 0.31, 0.06, 0.06, 0.92, C.bamboo, { seg: 6, vary: 0.12 });
  b.box(0, 0.02, 0.36, w, 0.03, 0.03, C.sun, { mat: 'glow' });
  for (let i = 0; i < 5; i++) b.at(-w / 2 + (i + 0.5) * w / 5, 0, 0.85, PI, () => stool(b, { h: 0.74, color: C.teal }));
  for (let i = 0; i < 3; i++) {
    b.cyl(-1.2 + i * 1.1, 1.09, 0.15, 0.04, 0.09, 0.16, [C.coral, C.sun, C.neonGreen][i], { seg: 7, mat: 'glow' });
    b.box(-1.17 + i * 1.1, 1.18, 0.15, 0.012, 0.2, 0.012, C.white, { rz: -0.3 });
  }
}

export function bottleShelf(b, { w = 4.5 } = {}) {
  b.collide(-w / 2, 0, -0.18, w / 2, 2.4, 0.18);
  b.box(0, 0, 0, w, 0.9, 0.36, C.dark);
  const cols = ['#4c8f5c', '#c98a35', '#9dd4d8', '#b8433c', '#e8dcb8', '#5a78b8'];
  for (let r = 0; r < 3; r++) {
    const y = 0.95 + r * 0.5;
    b.box(0, y, 0, w, 0.04, 0.32, C.teak).box(0, y + 0.04, -0.14, w, 0.44, 0.02, '#a8793f', { mat: 'glow' });
    for (let i = 0; i < w * 5; i++) {
      const x = -w / 2 + 0.12 + i * 0.2, c = cols[(b.rand() * 6) | 0];
      b.cyl(x, y + 0.04, 0.02, 0.05, 0.05, 0.2, c, { seg: 6 }).cyl(x, y + 0.24, 0.02, 0.02, 0.02, 0.1, c, { seg: 5 });
    }
  }
}

// ---------- lighting ----------
export function floorLamp(b, { h = 1.6 } = {}) {
  b.cyl(0, 0, 0, 0.16, 0.14, 0.04, C.dark, { seg: 8 }).cyl(0, 0.04, 0, 0.02, 0.02, h - 0.2, C.brass, { seg: 5 });
  b.cyl(0, h - 0.2, 0, 0.26, 0.16, 0.34, C.warm, { mat: 'glow', seg: 9 });
  b.collide(-0.12, 0, -0.12, 0.12, h, 0.12);
  b.light(0, h - 0.1, 0, '#ffbf7a', 0.8, 9);
}

// Hangs from y = 0 downward.
export function pendant(b, { drop = 1, r = 0.4, lit = true } = {}) {
  b.beam([0, 0, 0], [0, -drop, 0], 0.012, C.black);
  b.ball(0, -drop - r * 0.7, 0, r * 0.5, C.warm, { mat: 'glow' });
  for (let i = 0; i < 6; i++) b.torus(0, -drop - r * 1.4 * (i + 0.6) / 6, 0, r * Math.sin((i + 1.2) / 6.6 * PI * 0.72), 0.018, C.rattan, { seg: 10 });
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4;
    b.beam([Math.cos(a) * r * 0.5, -drop - 0.03, Math.sin(a) * r * 0.5], [Math.cos(a) * r * 0.86, -drop - r * 1.28, Math.sin(a) * r * 0.86], 0.012, C.rattan);
  }
  if (lit) b.light(0, -drop - r, 0, '#ffc182', 1, 11);
}

export function lantern(b, { h = 0.5, lit = false } = {}) {
  b.box(0, 0, 0, h * 0.55, 0.04, h * 0.55, C.dark).box(0, 0.05, 0, h * 0.32, h * 0.62, h * 0.32, '#ffcf80', { mat: 'glow' });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(x * h * 0.23, 0, z * h * 0.23, 0.03, h * 0.8, 0.03, C.dark);
  b.cyl(0, h * 0.8, 0, h * 0.42, 0.03, h * 0.3, C.dark, { seg: 4, ry: PI / 4 });
  if (lit) b.light(0, h * 0.8, 0, '#ffb45e', 0.7, 7);
}

// ---------- plants ----------
export function pottedPlant(b, { kind = 'monstera', s = 1, pot = C.clay } = {}) {
  b.cyl(0, 0, 0, 0.2 * s, 0.28 * s, 0.42 * s, pot, { seg: 8, solid: true });
  b.cyl(0, 0.4 * s, 0, 0.25 * s, 0.25 * s, 0.03, '#4a3626', { seg: 8 });
  if (kind === 'palm') return palmFronds(b, 0, 0.42 * s, 0, { h: 1.1 * s, len: 0.95 * s, n: 9, trunk: 0.05 * s });
  if (kind === 'snake') {
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, r = 0.13 * s;
      b.beam([Math.cos(a) * r * 0.6, 0.4 * s, Math.sin(a) * r * 0.6], [Math.cos(a) * r * 1.9, (0.95 + b.rand() * 0.5) * s, Math.sin(a) * r * 1.9], 0.045 * s, i % 3 ? C.leaf : '#a9b85c', { r1: 0.008, seg: 3, mat: 'leaf' });
    }
    return;
  }
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4, r = (0.25 + b.rand() * 0.4) * s, y = (0.75 + b.rand() * 0.75) * s;
    b.beam([0, 0.4 * s, 0], [Math.cos(a) * r, y, Math.sin(a) * r], 0.013 * s, C.leafDark);
    leaf(b, Math.cos(a) * r, y, Math.sin(a) * r, a, 0.46 * s, 0.34 * s, -0.35, i % 2 ? C.leaf : C.leaf2);
  }
}

// A folded leaf that points outward along angle a.
export function leaf(b, x, y, z, a, len, w, droop, color) {
  const c = Math.cos(a), s = Math.sin(a), px = -s * w / 2, pz = c * w / 2;
  const mid = [x + c * len * 0.45, y + droop * len * 0.2, z + s * len * 0.45], tip = [x + c * len, y + droop * len, z + s * len];
  const L = [mid[0] + px, mid[1] + w * 0.22, mid[2] + pz], R = [mid[0] - px, mid[1] + w * 0.22, mid[2] - pz], o = [x, y, z];
  b.tri(o, L, mid, color, 'leaf').tri(mid, L, tip, color, 'leaf').tri(o, mid, R, color, 'leaf').tri(mid, tip, R, color, 'leaf');
}

export function palmFronds(b, x, y, z, { h = 6, len = 2.6, n = 11, trunk = 0.17, lean = 0 } = {}) {
  let p = [x, y, z];
  const seg = 5;
  for (let i = 1; i <= seg; i++) {
    const t = i / seg, q = [x + lean * t * t, y + h * t, z];
    b.beam(p, q, trunk * (1.15 - 0.4 * t), i % 2 ? C.trunk : '#9b7a56', { r1: trunk * (1.02 - 0.4 * t), seg: 6 });
    p = q;
  }
  for (let i = 0; i < n; i++) {
    const a = i / n * PI * 2 + b.rand() * 0.4, lift = 0.15 + b.rand() * 0.45, c = Math.cos(a), s = Math.sin(a), w = len * 0.17;
    const col = i % 3 ? C.palm : C.leaf2;
    let prev = null;
    for (let k = 0; k <= 4; k++) {
      const t = k / 4, r = len * t, yy = p[1] + len * (lift * t * 1.6 - 0.95 * t * t), ww = w * Math.sin(PI * (0.12 + t * 0.86));
      const cur = [
        [p[0] + c * r - s * ww, yy - ww * 0.6, p[2] + s * r + c * ww], [p[0] + c * r, yy, p[2] + s * r],
        [p[0] + c * r + s * ww, yy - ww * 0.6, p[2] + s * r - c * ww]];
      if (prev) b.quad(prev[0], prev[1], cur[1], cur[0], col, 'leaf').quad(prev[1], prev[2], cur[2], cur[1], col, 'leaf');
      prev = cur;
    }
  }
}

export function frangipani(b, { s = 1 } = {}) {
  const grow = (p, a, tilt, len, depth) => {
    const q = [p[0] + Math.cos(a) * Math.sin(tilt) * len, p[1] + Math.cos(tilt) * len, p[2] + Math.sin(a) * Math.sin(tilt) * len];
    b.beam(p, q, 0.045 * s * (depth + 1), '#9a8a78', { r1: 0.04 * s * (depth + 0.5), seg: 6 });
    if (depth === 0) {
      for (let i = 0; i < 7; i++) leaf(b, ...q, i * 0.9, 0.5 * s, 0.17 * s, -0.15, i % 2 ? C.leaf : C.leaf2);
      for (let i = 0; i < 3; i++) b.ball(q[0] + (b.rand() - 0.5) * 0.3 * s, q[1] + 0.09 * s, q[2] + (b.rand() - 0.5) * 0.3 * s, 0.075 * s, i % 3 ? C.white : '#ffd866', { detail: 0, sy: 0.6 });
      return;
    }
    const n = depth === 3 ? 3 : 2 + (b.rand() > 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) grow(q, a + i * 6.28 / n + b.rand() * 0.6, 0.45 + b.rand() * 0.45, len * 0.78, depth - 1);
  };
  grow([0, 0, 0], 0.4, 0.08, 1.15 * s, 3);
}

// ---------- fun ----------
export function rug(b, { w = 4, d = 3, color = C.cream, accent = C.clay, round = false } = {}) {
  if (round) {
    b.cyl(0, 0.022, 0, w / 2, w / 2, 0.02, accent, { seg: 20 }).cyl(0, 0.03, 0, w / 2 - 0.2, w / 2 - 0.2, 0.02, color, { seg: 20 });
    b.cyl(0, 0.038, 0, w / 4, w / 4, 0.02, accent, { seg: 16 });
    return;
  }
  b.box(0, 0.022, 0, w, 0.02, d, accent).box(0, 0.03, 0, w - 0.3, 0.02, d - 0.3, color);
  const n = Math.floor((w - 0.8) / 0.7);
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) b.box((i - (n - 1) / 2) * 0.7, 0.038, s * (d / 2 - 0.45), 0.24, 0.02, 0.24, accent, { ry: PI / 4 });
}

const ART = [
  (b, w, h) => { // sunset
    b.box(0, 0, 0, w, h, 0.02, '#f2935c').box(0, 0, 0.012, w, h * 0.38, 0.02, '#1f6f7c');
    b.cyl(0, h * 0.4, 0.02, w * 0.17, w * 0.17, 0.02, '#ffe08a', { seg: 14, rx: PI / 2 });
    b.box(0, h * 0.24, 0.025, w * 0.4, h * 0.02, 0.01, '#ffe08a').box(0, h * 0.14, 0.025, w * 0.25, h * 0.02, 0.01, '#ffe08a');
  },
  (b, w, h) => { // abstract blocks
    b.box(0, 0, 0, w, h, 0.02, C.cream).box(-w * 0.2, h * 0.1, 0.015, w * 0.35, h * 0.5, 0.02, C.clay).box(w * 0.18, h * 0.38, 0.02, w * 0.4, h * 0.45, 0.02, C.teal);
    b.cyl(w * 0.05, h * 0.42, 0.03, w * 0.13, w * 0.13, 0.02, C.sun, { seg: 12, rx: PI / 2 });
  },
  (b, w, h) => { // volcano
    b.box(0, 0, 0, w, h, 0.02, '#f4d9b0');
    b.tri([-w * 0.45, 0, 0.02], [w * 0.45, 0, 0.02], [0, h * 0.7, 0.02], '#35586b').tri([-w * 0.11, h * 0.53, 0.025], [w * 0.11, h * 0.53, 0.025], [0, h * 0.7, 0.025], C.white);
    b.box(0, 0, 0.022, w, h * 0.16, 0.02, C.leaf);
  },
  (b, w, h) => { // batik
    b.box(0, 0, 0, w, h, 0.02, C.navy);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) b.box((i - 1.5) * w / 4.4, h * (j + 0.36) / 4.4, 0.015, w * 0.13, w * 0.13, 0.015, (i + j) % 2 ? C.sun : C.cream, { rz: PI / 4 });
  },
];
export function art(b, { w = 1.2, h = 0.9, y = 1.3, kind = 0 } = {}) {
  b.at(0, y, 0.03, 0, () => {
    b.box(0, -0.05, -0.012, w + 0.1, h + 0.1, 0.03, C.dark);
    ART[kind % ART.length](b, w, h);
  });
}

export function surfboard(b, { color = C.coral, h = 2.1 } = {}) {
  b.ball(0, h / 2, 0, 1, color, { detail: 2, sx: 0.26, sy: h / 2, sz: 0.045, rx: -0.12 });
  b.box(0, 0.1, 0.045, 0.03, h - 0.25, 0.02, C.white, { rx: -0.12 });
  b.collide(-0.25, 0, -0.12, 0.25, 1.9, 0.12);
}

export function guitar(b) {
  b.at(0, 0.05, 0, 0, () => {
    b.cyl(0, 0.12, 0, 0.19, 0.19, 0.09, C.clay, { seg: 10, rx: PI / 2 - 0.15 }).cyl(0, 0.38, 0, 0.14, 0.14, 0.09, C.clay, { seg: 10, rx: PI / 2 - 0.15 });
    b.cyl(0, 0.27, 0.045, 0.06, 0.06, 0.02, C.black, { seg: 8, rx: PI / 2 - 0.15 });
    b.box(0, 0.5, -0.05, 0.05, 0.62, 0.03, C.dark, { rx: -0.15 }).box(0, 1.1, -0.1, 0.1, 0.16, 0.03, C.dark, { rx: -0.15 });
  });
}

export function piano(b) {
  b.cyl(0, 0.62, -0.25, 0.95, 0.95, 0.32, C.black, { seg: 9 }).box(0, 0.62, 0.45, 1.75, 0.32, 0.8, C.black);
  b.box(0, 0.66, 0.92, 1.6, 0.06, 0.3, C.black).box(0, 0.72, 0.93, 1.5, 0.02, 0.24, C.white);
  for (let i = 0; i < 18; i++) if (![2, 6].includes(i % 7)) b.box(-0.69 + i * 0.083, 0.735, 0.87, 0.035, 0.02, 0.13, C.black);
  b.cyl(-0.1, 1.2, -0.45, 0.95, 0.95, 0.03, C.black, { seg: 9, rz: 0.75 });
  b.beam([0.55, 0.94, -0.3], [0.32, 1.48, -0.3], 0.015, C.brass);
  for (const [x, z] of [[-0.7, 0.6], [0.7, 0.6], [0, -0.9]]) b.cyl(x, 0, z, 0.04, 0.07, 0.62, C.black, { seg: 6 });
  b.collide(-0.9, 0, -1.15, 0.9, 1, 1.02);
  b.box(0, 0.42, 1.5, 0.9, 0.09, 0.36, C.black);
  for (const s of [-1, 1]) b.box(s * 0.38, 0, 1.5, 0.05, 0.42, 0.3, C.black);
  b.collide(-0.45, 0, 1.32, 0.45, 0.5, 1.68);
  b.seat(0, 0.51, 1.5, PI, { label: 'Play the piano', piano: true });
}

export function poolTable(b) {
  b.box(0, 0.6, 0, 2.7, 0.24, 1.5, C.dark, { solid: true }).box(0, 0.84, 0, 2.4, 0.012, 1.2, '#1f8a6b');
  b.collide(-1.3, 0, -0.7, 1.3, 0.9, 0.7);
  for (const s of [-1, 1]) {
    b.box(0, 0.84, s * 0.67, 2.7, 0.07, 0.15, C.teak).box(s * 1.275, 0.84, 0, 0.15, 0.07, 1.4, C.teak);
    for (const x of [-1.17, 0, 1.17]) b.cyl(x, 0.846, s * 0.57, 0.065, 0.065, 0.012, C.black, { seg: 8 });
    for (const x of [-1.1, 1.1]) b.box(x, 0, s * 0.5, 0.18, 0.6, 0.18, C.dark);
  }
  const p = b.point(0, 0.853, 0);
  b.tables.push({ id: 'pool-1', game: 'pool', x: p.x, y: p.y, z: p.z, ry: b.angle });
}

// A playable cabinet. The screen itself is drawn live by arcade-ui.js.
export function arcade(b, { id, game, w = 0.75, color = C.neonPink } = {}) {
  const maze = game === 'maze', n = maze ? 4 : 2, big = w > 1, H = big ? 2.35 : 1.95, sh = maze ? (big ? 1.12 : 0.66) : (w - 0.14) * 0.5625, sw = maze ? sh * 19 / 23.4 : w - 0.14, sy = big ? 1.52 : maze ? 1.37 : 1.32;
  b.box(0, 0, 0, w, 0.95, 0.75, C.black, { solid: true, cam: true }).box(0, 0.95, -0.15, w, H - 0.95, 0.45, C.black, { solid: true, cam: true });
  b.box(0, sy - sh / 2 - 0.03, 0.085, sw + 0.06, sh + 0.06, 0.02, '#1c2028').box(0, H - 0.22, 0.1, w - 0.04, 0.19, 0.04, color, { mat: 'glow' });
  b.box(0, 0.93, 0.25, w, 0.05, 0.3, C.slate, { rx: 0.15 });
  const step = Math.max(0.36, w / n), keys = big ? n : 1;
  for (let k = 0; k < keys; k++) {
    const x = big ? (k - (n - 1) / 2) * step : 0, c = maze ? ['#ffd93b', '#ff5d5d', '#ff9ad0', '#4fe0e6'][k] : [C.red, C.neonBlue][k];
    b.cyl(x - 0.12, 0.98, 0.27, 0.012, 0.012, 0.1, C.steel).ball(x - 0.12, 1.1, 0.27, 0.035, c);
    for (let i = 0; i < (maze ? 1 : 3); i++) b.cyl(x + 0.04 + i * 0.08, 0.965, 0.27, 0.027, 0.027, 0.03, [C.sun, C.neonGreen, C.neonBlue][i], { seg: 6, mat: 'glow' });
  }
  for (const s of [-1, 1]) b.box(s * (w / 2 + 0.01), 0, 0, 0.02, H - 0.05, 0.62, color);
  if (maze && big) for (const s of [-1, 1]) [['#ff5d5d', '#4fe0e6'], ['#ff9ad0', '#ffa63d']][s > 0 ? 1 : 0].forEach((c, i) => { // ghosts beside the screen
    const x = s * (sw / 2 + (w - sw) / 4), y = 1.2 + i * 0.44;
    b.ball(x, y + 0.13, 0.08, 0.13, c, { sz: 0.25, mat: 'glow' }).box(x, y - 0.03, 0.08, 0.255, 0.16, 0.05, c, { mat: 'glow' });
    for (const k of [-1, 1]) b.box(x + k * 0.05, y + 0.12, 0.115, 0.05, 0.065, 0.02, C.white, { mat: 'glow' }).box(x + k * 0.05 - s * 0.01, y + 0.13, 0.127, 0.022, 0.035, 0.01, C.navy);
  });
  if (!maze) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(s * (w / 2 - 0.12), 0.25 + i * 0.16, 0.38, 0.16, 0.06, 0.012, color, { rz: s * 0.6, mat: 'glow' });
  const at = b.point(0, 0, 0), q = b.point(0, sy, 0.1);
  b.cabs.push({ id, game, x: at.x, y: at.y, z: at.z, ry: b.angle, stand: Array.from({ length: n }, (_, k) => { const v = b.point((k - (n - 1) / 2) * step, 0, 0.72 + (big ? 0 : (k % 2) * 0.28)); return { x: v.x, y: v.y, z: v.z }; }), screen: { x: q.x, y: q.y, z: q.z, w: sw, h: sh } });
}

export function gameTable(b, { id, game }) {
  const p = b.point(0, 0.76, 0);
  b.tables.push({ id, game, x: p.x, y: p.y, z: p.z, ry: b.angle });
  b.cyl(0, 0, 0, 0.38, 0.28, 0.06, C.dark, { seg: 8 }).cyl(0, 0.06, 0, 0.09, 0.12, 0.62, C.dark, { seg: 8 });
  b.box(0, 0.68, 0, 1.15, 0.08, 1.15, C.teak).collide(-0.57, 0, -0.57, 0.57, 0.8, 0.57);
  const name = { chess: 'chess', ttt: 'tic tac toe', connect4: 'Connect 4' }[game];
  for (const side of [0, 1]) {
    const s = side ? -1 : 1;
    b.at(0, 0, s * 0.98, side ? 0 : PI, () => {
      legs(b, 0.44, 0.44, 0.42, 0.03, C.dark);
      b.box(0, 0.4, 0, 0.54, 0.09, 0.54, side ? C.coral : C.teal).box(0, 0.6, -0.26, 0.5, 0.42, 0.06, C.teak, { rx: -0.12 });
      b.collide(-0.27, 0, -0.3, 0.27, 0.49, 0.27);
      b.seat(0, 0.5, 0.02, 0, { label: `Play ${name}`, table: id, side });
    });
  }
}

export function djBooth(b) {
  b.box(0, 0, 0, 2.4, 1, 0.75, C.black, { solid: true });
  for (let i = 0; i < 12; i++) b.box(-1.05 + i * 0.19, 0.12, 0.38, 0.11, 0.2 + ((i * 7) % 5) * 0.13, 0.02, [C.neonPink, C.neonBlue, C.sun][i % 3], { mat: 'glow' });
  for (const s of [-1, 1]) {
    b.cyl(s * 0.68, 1, 0, 0.28, 0.28, 0.04, C.slate, { seg: 14 }).cyl(s * 0.68, 1.04, 0, 0.24, 0.24, 0.02, C.black, { seg: 14 }).cyl(s * 0.68, 1.06, 0, 0.08, 0.08, 0.01, C.coral, { seg: 10 });
    b.box(s * 1.75, 0, 0, 0.75, 1.9, 0.65, C.black, { solid: true });
    b.cyl(s * 1.75, 0.35, 0.31, 0.28, 0.24, 0.05, C.slate, { seg: 12, rx: PI / 2 }).cyl(s * 1.75, 1.0, 0.31, 0.28, 0.24, 0.05, C.slate, { seg: 12, rx: PI / 2 }).cyl(s * 1.75, 1.55, 0.31, 0.12, 0.1, 0.05, C.slate, { seg: 10, rx: PI / 2 });
  }
  b.box(0, 1, 0, 0.5, 0.07, 0.5, C.slate);
  for (let i = 0; i < 6; i++) b.box(-0.17 + (i % 3) * 0.17, 1.07, i < 3 ? -0.1 : 0.1, 0.07, 0.02, 0.07, [C.neonGreen, C.neonPink, C.neonBlue][i % 3], { mat: 'glow' });
  b.interact(0, 1, 0, 2.3, 'Change the music', 'music');
}

export function firepit(b) {
  b.cyl(0, 0, 0, 0.75, 0.85, 0.42, C.stone, { seg: 10, solid: true }).cyl(0, 0.42, 0, 0.62, 0.62, 0.02, '#2b2320', { seg: 10 });
  for (let i = 0; i < 6; i++) b.beam([Math.cos(i) * 0.4, 0.44, Math.sin(i) * 0.4], [Math.cos(i) * 0.05, 0.75, Math.sin(i) * 0.05], 0.05, C.dark);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9, r = i ? 0.2 : 0;
    b.cyl(Math.cos(a) * r, 0.45, Math.sin(a) * r, 0.13, 0.005, i ? 0.4 + (i % 3) * 0.14 : 0.85, i % 2 ? '#ff8a2b' : '#ffd04a', { seg: 5, mat: 'glow' });
  }
  b.light(0, 1.1, 0, '#ff8a3a', 1.6, 10);
}

export function hotTub(b, { r = 1.5 } = {}) {
  const n = 12;
  for (let i = 0; i < n * 3; i++) {
    const a = i / (n * 3) * PI * 2;
    b.box(Math.cos(a) * r, 0, Math.sin(a) * r, r * 0.17, 0.85, 0.09, C.teak, { ry: PI / 2 - a, vary: 0.13 });
  }
  b.cyl(0, 0.72, 0, r - 0.04, r - 0.04, 0.03, '#3ea9b8', { seg: 18, mat: 'glow' });
  for (let i = 0; i < 14; i++) b.ball(Math.cos(i * 2.4) * r * 0.6 * b.rand(), 0.75, Math.sin(i * 2.4) * r * 0.75, 0.05 + b.rand() * 0.06, C.white, { detail: 0, sy: 0.4 });
  b.collide(-r * 0.88, 0, -r * 0.88, r * 0.88, 0.85, r * 0.88);
  b.box(0, 0, r + 0.25, 0.9, 0.36, 0.4, C.dark, { solid: true });
  for (let i = 0; i < 6; i++) {
    const a = i * PI / 3;
    b.seat(Math.cos(a) * (r - 0.38), 0.4, Math.sin(a) * (r - 0.38), Math.atan2(-Math.cos(a), -Math.sin(a)), { label: 'Hop in the hot tub' });
  }
  b.light(0, 1, 0, '#6fe3f0', 0.7, 6);
}

export function umbrella(b, { color = C.cream } = {}) {
  b.cyl(0, 0, 0, 0.3, 0.26, 0.08, C.slate, { seg: 8 }).cyl(0, 0, 0, 0.035, 0.035, 2.5, C.teak, { seg: 6 });
  b.cyl(0, 2.2, 0, 1.55, 0.05, 0.55, color, { seg: 10, open: true, mat: 'leaf' }).ball(0, 2.8, 0, 0.06, C.teak);
  b.collide(-0.08, 0, -0.08, 0.08, 2.4, 0.08);
}

export function hammock(b, { color = C.coral, w = 3 } = {}) {
  for (const s of [-1, 1]) b.beam([s * w / 2, 0, 0], [s * w / 2 + s * 0.15, 1.5, 0], 0.05, C.teak, { seg: 6 });
  const n = 10, pt = (i, z) => { const t = i / n * 2 - 1; return [t * w * 0.42, 0.5 + t * t * 0.7 + Math.abs(z) * 0.35, z * (1 - t * t * 0.75)]; };
  for (let i = 0; i < n; i++) for (const [z0, z1] of [[-0.55, 0], [0, 0.55]]) b.quad(pt(i, z0), pt(i, z1), pt(i + 1, z1), pt(i + 1, z0), i % 2 ? color : C.cream, 'leaf');
  for (const s of [-1, 1]) b.beam([s * w * 0.42, 1.2, 0], [s * (w / 2 + 0.13), 1.4, 0], 0.012, C.cream);
  b.collide(-w * 0.35, 0, -0.35, w * 0.35, 0.5, 0.35);
  b.seat(0, 0.56, 0, PI / 2, { pose: 'lie', label: 'Chill in the hammock' });
}

export function treadmill(b) {
  b.box(0, 0, 0, 0.8, 0.18, 1.8, C.black, { solid: true }).box(0, 0.18, 0, 0.55, 0.02, 1.7, C.slate);
  for (const s of [-1, 1]) b.beam([s * 0.36, 0.15, 0.75], [s * 0.36, 1.15, 0.85], 0.03, C.steel);
  b.box(0, 1.1, 0.85, 0.8, 0.3, 0.06, C.black, { rx: 0.4 }).box(0, 1.16, 0.81, 0.5, 0.18, 0.05, C.neonBlue, { mat: 'glow', rx: 0.4 });
}

export function weights(b) {
  for (const y of [0.35, 0.8]) {
    b.box(0, y, 0, 2.2, 0.05, 0.4, C.black, { rx: 0.15 });
    for (let i = 0; i < 7; i++) {
      const x = -0.93 + i * 0.31, r = 0.06 + i * 0.008;
      b.cyl(x, y + 0.07, 0, 0.018, 0.018, 0.3, C.steel, { rx: PI / 2 });
      for (const s of [-1, 1]) b.cyl(x, y + 0.17, s * 0.13, r, r, 0.09, i % 2 ? C.slate : C.coral, { seg: 6, rx: PI / 2 });
    }
  }
  for (const s of [-1, 1]) b.box(s * 1.08, 0, 0, 0.06, 1, 0.45, C.black);
  b.collide(-1.1, 0, -0.25, 1.1, 1, 0.25);
}

export function massageTable(b) {
  legs(b, 0.6, 1.7, 0.65, 0.04, C.teak);
  b.box(0, 0.62, 0, 0.8, 0.14, 2, C.cream).box(0, 0.76, 0.3, 0.82, 0.04, 0.9, C.sage).cyl(0, 0.8, -0.8, 0.1, 0.1, 0.5, C.white, { seg: 8, rz: PI / 2 });
  b.collide(-0.4, 0, -1, 0.4, 0.76, 1);
  b.seat(0, 0.8, 0.05, 0, { pose: 'lie', label: 'Lie down' });
}

export function telescope(b) {
  for (let i = 0; i < 3; i++) b.beam([Math.cos(i * 2.1) * 0.4, 0, Math.sin(i * 2.1) * 0.4], [0, 1.15, 0], 0.025, C.dark);
  b.beam([0, 1.1, -0.35], [0, 1.45, 0.55], 0.06, C.brass, { seg: 8, r1: 0.085 });
  b.collide(-0.2, 0, -0.2, 0.2, 1.3, 0.2);
}

export function statue(b) { // carved stone guardian, much simplified
  b.box(0, 0, 0, 0.7, 0.4, 0.7, C.slate).collide(-0.35, 0, -0.35, 0.35, 0.6, 0.35);
  b.cyl(0, 0.4, 0, 0.3, 0.22, 0.6, C.stone, { seg: 7 }).ball(0, 1.18, 0, 0.23, C.stone).cyl(0, 1.32, 0, 0.2, 0.02, 0.38, C.stone, { seg: 6 });
  for (const s of [-1, 1]) b.ball(s * 0.27, 0.9, 0.08, 0.12, C.stone).ball(s * 0.2, 0.5, 0.2, 0.15, C.stone).ball(s * 0.085, 1.2, 0.19, 0.04, C.black, { detail: 0 });
  b.box(0, 0.4, 0, 0.66, 0.22, 0.5, C.red).collide(-0.3, 0.4, -0.3, 0.3, 1.6, 0.3);
}

export function popcorn(b) {
  b.box(0, 0, 0, 0.6, 0.8, 0.5, C.red, { solid: true }).box(0, 0.8, 0, 0.56, 0.6, 0.46, '#fff3c4', { mat: 'glass', solid: true }).box(0, 1.4, 0, 0.64, 0.14, 0.54, C.red);
  for (let i = 0; i < 24; i++) b.ball((b.rand() - 0.5) * 0.44, 0.84 + b.rand() * 0.16, (b.rand() - 0.5) * 0.34, 0.05, '#fff0bd', { detail: 0 });
}

export function towelStack(b) {
  [C.white, C.sage, C.white, C.clay].forEach((c, i) => b.box(0, i * 0.08, 0, 0.42, 0.075, 0.3, c, { ry: i * 0.05 }));
}
