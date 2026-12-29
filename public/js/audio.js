// Everything is synthesised: surf, crickets, piano and the lounge music.
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
export const TRACKS = [
  { name: 'Music off' },
  { name: 'Sunset lo-fi', bpm: 76, swing: 0.16, chords: [[50, 57, 60, 64, 65], [55, 59, 62, 65, 69], [48, 55, 59, 62, 64], [57, 60, 64, 67, 71]], kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx', bass: 'x.....x...x.....', lead: [76, 0, 74, 0, 72, 0, 0, 69, 0, 0, 72, 74, 0, 0, 0, 0], tone: 'triangle' },
  { name: 'Beach house', bpm: 122, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 65]], kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xx', bass: '..x..x.x..x..xx.', stab: 'x..x..x...x..x..', lead: [0, 0, 76, 0, 0, 79, 0, 76, 0, 0, 72, 0, 74, 0, 0, 0], tone: 'square' },
  { name: 'Gamelan dusk', bpm: 92, chords: [[50, 57], [50, 57], [55, 62], [50, 57]], bell: true, scale: [62, 63, 67, 69, 70, 74, 75, 79], hat: '....x.......x...', bass: 'x.......x.......' },
  { name: 'Island dub', bpm: 74, swing: 0.08, chords: [[57, 60, 64], [50, 57, 60, 65], [52, 59, 62, 67], [57, 60, 64]], kick: '........x.......', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.', bass: 'x..x..x.....x.x.', stab: '....x.......x...', lead: [0, 0, 0, 0, 0, 0, 0, 0, 69, 0, 72, 0, 74, 0, 72, 0], tone: 'sine' },
];

export class Sound {
  constructor() { this.track = 0; this.volume = { music: 0.7, ambient: 0.7 }; }

  start() {
    if (this.ctx) return this.ctx.resume();
    const c = (this.ctx = new AudioContext());
    this.master = c.createDynamicsCompressor(); this.master.connect(c.destination);
    const bus = (v) => { const g = c.createGain(); g.gain.value = v; g.connect(this.master); return g; };
    this.music = bus(0); this.surf = bus(0); this.fx = bus(0.6); this.crickets = bus(0); this.rain = bus(0); this.engine = bus(0);
    this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 12000; this.tone.connect(this.music);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const [f, rate, amt] of [[420, 0.09, 0.32], [950, 0.13, 0.13]]) {
      const n = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      n.buffer = this.noise; n.loop = true; lp.type = 'lowpass'; lp.frequency.value = f; g.gain.value = amt; lfo.frequency.value = rate; lg.gain.value = amt * 0.75;
      lfo.connect(lg).connect(g.gain); n.connect(lp).connect(g).connect(this.surf); n.start(); lfo.start();
    }
    const loop = (type, f, out) => { const n = c.createBufferSource(), b = c.createBiquadFilter(); n.buffer = this.noise; n.loop = true; b.type = type; b.frequency.value = f; n.connect(b).connect(out); n.start(); return b; };
    this.rainTone = loop('lowpass', 6000, this.rain); loop('bandpass', 700, this.engine);
    this.motor = [1, 2.02, 0.5].map((m) => { const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(); o.type = 'sawtooth'; lp.type = 'lowpass'; lp.frequency.value = 620; g.gain.value = 0.34 / m ** 0.5; o.connect(lp).connect(g).connect(this.engine); o.start(); return [o, m]; });
    this.step = 0; this.next = c.currentTime + 0.1;
    setInterval(() => this.schedule(), 40);
  }

  // where: 0..1 closeness to the speakers / to open air
  mix(music, outdoors, night) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, v = this.volume;
    this.music.gain.setTargetAtTime(v.music * (0.14 + 0.5 * music), t, 0.3);
    this.tone.frequency.setTargetAtTime(700 + 12000 * music * music, t, 0.3);
    this.surf.gain.setTargetAtTime(v.ambient * (0.1 + 0.42 * outdoors), t, 0.4);
    this.crickets.gain.setTargetAtTime(v.ambient * night * (0.02 + 0.05 * outdoors), t, 0.5);
    if (night > 0.5 && Math.random() < 0.03) for (let i = 0; i < 4; i++) this.osc(4300 + Math.random() * 300, t + i * 0.055, 0.035, 0.5, 'sine', this.crickets);
  }

  // rain 0..1, thr is the throttle of the loudest jet ski, near how close it is
  weather(rain, outdoors, thr, near, pitch = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.rain.gain.setTargetAtTime(this.volume.ambient * rain * (0.12 + 0.3 * outdoors), t, 0.4);
    this.rainTone.frequency.setTargetAtTime(700 + 6500 * outdoors, t, 0.4);
    this.engine.gain.setTargetAtTime(this.volume.ambient * near * (0.1 + 0.16 * thr), t, 0.12);
    for (const [o, m] of this.motor) o.frequency.setTargetAtTime((46 + 78 * thr) * m * pitch, t, 0.1);
  }

  thunder(delay, power) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, v = this.volume.ambient * power;
    this.hit(t, 0.5, v * 0.5, 900, 'lowpass', this.master);
    for (let i = 0; i < 6; i++) this.hit(t + 0.15 + i * 0.42 + Math.random() * 0.3, 1.4, v * (0.75 - i * 0.1), 170 - i * 14, 'lowpass', this.master);
  }

  bounce(v, near) { if (!this.ctx || near < 0.03) return; const t = this.ctx.currentTime, k = Math.min(1, v / 6) * near; const o = this.osc(150, t, 0.13, 0.6 * k, 'sine', this.fx); o.frequency.exponentialRampToValueAtTime(70, t + 0.1); this.hit(t, 0.03, 0.22 * k, 900, 'lowpass', this.fx); }
  clang(near) { if (!this.ctx) return; const t = this.ctx.currentTime; for (const [f, l] of [[410, 0.5], [655, 0.35], [1130, 0.22]]) this.osc(f, t, l, 0.12 * near, 'triangle', this.fx); }
  swish(near) { if (this.ctx) this.hit(this.ctx.currentTime, 0.28, 0.5 * near, 3800, 'bandpass', this.fx); }
  beep(high) { if (this.ctx) this.osc(high ? 1046 : 523, this.ctx.currentTime, high ? 0.7 : 0.22, 0.3, 'square', this.fx); }
  screech(v) { if (this.ctx) this.hit(this.ctx.currentTime, 0.12, 0.09 * v, 2100, 'bandpass', this.fx); }

  // Chirps for the cabinets and thumps for the ring. near is 0..1.
  arcade(k, near = 1, n = 0) {
    if (!this.ctx || near < 0.03) return;
    const t = this.ctx.currentTime, o = (f, at, len, vol, type = 'square') => this.osc(f, t + at, len, vol * near, type, this.fx), h = (len, vol, f, type = 'lowpass', at = 0) => this.hit(t + at, len, vol * near, f, type, this.fx);
    const run = (list, gap, len, vol, type) => list.forEach((m, i) => o(midi(m), i * gap, len, vol, type));
    if (k === 'dot') { this.waka = !this.waka; o(this.waka ? 330 : 440, 0, 0.06, 0.07); }
    if (k === 'big') run([60, 67, 72, 79], 0.05, 0.1, 0.12);
    if (k === 'ghost') run([72, 76, 79, 84, 88], 0.045, 0.1, 0.13);
    if (k === 'fruit' || k === 'join') run([79, 84, 91], 0.07, 0.14, 0.12);
    if (k === 'die') run([76, 74, 72, 70, 67, 64, 60, 55], 0.1, 0.13, 0.13);
    if (k === 'clear' || k === 'win') run([72, 72, 76, 79, 76, 79, 84], 0.09, 0.16, 0.13);
    if (k === 'over') run([67, 64, 60, 55], 0.18, 0.25, 0.12);
    if (k === 'swing') h(0.09, 0.12, 1800, 'bandpass');
    if (k === 'hit') { h(0.09, 0.55, 900); o(160, 0, 0.09, 0.4, 'sine'); }
    if (k === 'heavy' || k === 'counter') { h(0.16, 0.9, 650); o(95, 0, 0.18, 0.7, 'sine'); h(0.05, 0.3, 3000, 'bandpass'); }
    if (k === 'block') h(0.07, 0.35, 420);
    if (k === 'break') { h(0.2, 0.7, 700); o(240, 0, 0.3, 0.2, 'sawtooth'); }
    if (k === 'dodge') h(0.2, 0.25, 2600, 'bandpass');
    if (k === 'shoot') { h(0.25, 0.3, 1500, 'bandpass'); o(520, 0, 0.18, 0.1, 'sawtooth'); }
    if (k === 'super') { h(0.8, 0.8, 800); run([48, 55, 60, 67], 0.05, 0.5, 0.14, 'sawtooth'); }
    if (k === 'clash') { h(0.3, 0.6, 2000, 'bandpass'); o(800, 0, 0.2, 0.15); }
    if (k === 'thud' || k === 'down') { h(0.25, 0.9, 220); o(60, 0, 0.3, 0.8, 'sine'); }
    if (k === 'go') run([72, 84], 0.09, 0.2, 0.13);
    if (k === 'ko') { h(0.6, 1, 300); run([55, 50, 43], 0.12, 0.5, 0.18, 'sawtooth'); }
    if (k === 'bell') for (let i = 0; i < 3; i++) for (const [f, v] of [[1180, 0.2], [1760, 0.1], [2890, 0.05]]) o(f, i * 0.24, 0.8, v, 'triangle');
    if (k === 'count') o(392 + n * 14, 0, 0.16, 0.2);
    if (k === 'up') run([60, 64, 67, 72], 0.06, 0.15, 0.14);
  }

  ball(v) { if (!this.ctx) return; const t = this.ctx.currentTime; this.osc(2300, t, 0.035, 0.05 + 0.2 * v, 'sine', this.fx, 0.001); this.hit(t, 0.02, 0.05 + 0.25 * v, 3000, 'bandpass', this.fx); }

  osc(f, t, len, vol, type, out, attack = 0.005) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
    return o;
  }

  hit(t, len, vol, freq, type = 'highpass', out = this.tone) {
    const n = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    n.buffer = this.noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    n.connect(f).connect(g).connect(out); n.loop = true; n.start(t, Math.random() * 2); n.stop(t + len + 0.05);
  }

  schedule() {
    const T = TRACKS[this.track], now = this.ctx.currentTime;
    if (this.next < now - 0.3) this.next = now + 0.05;
    while (this.next < now + 0.15) {
      if (T.bpm) this.playStep(T, this.step, this.next);
      this.next += 15 / (T.bpm || 120);
      this.step++;
    }
  }

  playStep(T, n, t0) {
    const s = n % 16, bar = Math.floor(n / 16), ch = T.chords[bar % T.chords.length], on = (p) => p && p[s] === 'x', len = 15 / T.bpm, t = t0 + (s % 2 ? (T.swing || 0) * len : 0);
    if (on(T.kick)) { const o = this.osc(120, t, 0.28, 0.75, 'sine', this.tone); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); this.beatAt = t; }
    if (on(T.snare)) { this.hit(t, 0.16, 0.22, 1400); this.osc(190, t, 0.09, 0.2, 'triangle', this.tone); }
    if (on(T.hat)) this.hit(t, 0.045, 0.08, 7500);
    if (on(T.bass)) this.osc(midi(ch[0] - 12), t, len * 2.6, 0.38, 'triangle', this.tone, 0.01);
    if (T.stab) { if (on(T.stab)) for (const c of ch) this.osc(midi(c + 12), t, len * 1.5, 0.055, 'sawtooth', this.tone); }
    else if (s === 0 && !T.bell) for (const c of ch) this.osc(midi(c + 12), t + Math.random() * 0.03, len * 15, 0.075, 'triangle', this.tone, 0.06);
    if (T.lead && T.lead[s] && bar % 4 !== 3) this.osc(midi(T.lead[(s + (bar % 2) * 2) % 16] || T.lead[s]), t, len * 3, 0.06, T.tone, this.tone, 0.01);
    if (T.bell) {
      const q = T.scale, k = [0, 2, 4, 3, 5, 4, 2, 6][(n * 3 + bar * 2) % 8];
      if (s % 2 === 0 || (n * 7) % 5 < 2) for (const [m, v] of [[1, 0.11], [2.76, 0.035], [5.4, 0.012]]) this.osc(midi(q[k] + (s % 4 === 2 ? 12 : 0)) * m, t, 0.9, v, 'sine', this.tone);
      if (s === 0 && bar % 2 === 0) for (const [m, v] of [[1, 0.3], [1.48, 0.1], [2.1, 0.06]]) this.osc(92 * m, t, 3.5, v, 'sine', this.tone, 0.02);
    }
  }

  // Pentatonic-free: a plain C major run so friends can play tunes.
  note(n, closeness = 1) {
    if (!this.ctx || closeness <= 0.02) return;
    const f = midi([60, 62, 64, 65, 67, 69, 71, 72, 74, 76][n] ?? 60), t = this.ctx.currentTime;
    for (const [m, v, l] of [[1, 0.36, 1.8], [2, 0.12, 1], [3, 0.05, 0.6], [4.02, 0.025, 0.35]]) this.osc(f * m, t, l, v * closeness, m === 1 ? 'triangle' : 'sine', this.fx);
  }

  click(kind = 'tap') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (kind === 'tap') { this.osc(520, t, 0.07, 0.2, 'triangle', this.fx); this.hit(t, 0.03, 0.12, 2200, 'bandpass', this.fx); }
    if (kind === 'pot') { this.osc(150, t, 0.16, 0.35, 'sine', this.fx); this.hit(t, 0.1, 0.2, 500, 'lowpass', this.fx); }
    if (kind === 'win') [72, 76, 79, 84].forEach((n, i) => this.osc(midi(n), t + i * 0.1, 0.5, 0.2, 'triangle', this.fx));
    if (kind === 'splash') { this.hit(t, 0.9, 0.7, 900, 'bandpass', this.fx); this.hit(t + 0.05, 1.5, 0.35, 400, 'lowpass', this.fx); }
    if (kind === 'chat') { this.osc(880, t, 0.08, 0.1, 'sine', this.fx); this.osc(1175, t + 0.06, 0.1, 0.1, 'sine', this.fx); }
  }
}
