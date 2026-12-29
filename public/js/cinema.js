// Little looping cartoons for the big screen, drawn on a canvas.
import * as THREE from 'three';
export const FILMS = ['Reef', 'Night drive', 'Rocket', 'Villa Tebing screensaver'];
const W = 480, H = 204;

const draw = [
  (g, t) => {
    const k = g.createLinearGradient(0, 0, 0, H); k.addColorStop(0, '#1fa3b8'); k.addColorStop(1, '#07364f'); g.fillStyle = k; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff14'; for (let i = 0; i < 5; i++) { const x = (i * 120 + t * 12) % (W + 120) - 60; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 40, 0); g.lineTo(x - 40, H); g.lineTo(x - 110, H); g.fill(); }
    ['#ff8264', '#ffc34d', '#f2a0a8', '#7b52c7'].forEach((c, i) => { g.fillStyle = c; for (let j = 0; j < 4; j++) { const x = i * 130 + j * 22 + 10, h = 26 + ((i * 7 + j * 13) % 30); g.beginPath(); g.moveTo(x, H); g.lineTo(x + 9 + Math.sin(t + j) * 4, H - h); g.lineTo(x + 18, H); g.fill(); } });
    for (let i = 0; i < 12; i++) { const d = i % 2 ? 1 : -1, s = 9 + (i % 4) * 4, x = ((i * 97 + t * (22 + i * 4)) % (W + 80)) - 40, X = d > 0 ? x : W - x, y = 26 + ((i * 53) % 130) + Math.sin(t * 1.4 + i) * 7; g.fillStyle = ['#ffc34d', '#ff8264', '#f7ecd9', '#6fe3f0'][i % 4]; g.beginPath(); g.moveTo(X + d * s, y); g.lineTo(X, y - s * 0.55); g.lineTo(X - d * s, y); g.lineTo(X - d * s * 1.6, y - s * 0.5); g.lineTo(X - d * s * 1.6, y + s * 0.5); g.lineTo(X - d * s, y); g.lineTo(X, y + s * 0.55); g.fill(); }
  },
  (g, t) => {
    const k = g.createLinearGradient(0, 0, 0, 120); k.addColorStop(0, '#1c1140'); k.addColorStop(1, '#ff5f8a'); g.fillStyle = k; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffd76a'; g.beginPath(); g.arc(W / 2, 104, 42, Math.PI, 0); g.fill();
    g.fillStyle = '#1a1030'; g.fillRect(0, 104, W, 100); g.fillStyle = '#2b1c4c'; g.beginPath(); g.moveTo(W / 2 - 8, 104); g.lineTo(W / 2 + 8, 104); g.lineTo(W - 40, H); g.lineTo(40, H); g.fill();
    g.fillStyle = '#ffd76a'; for (let i = 0; i < 9; i++) { const z = ((i + t * 1.6) % 9) / 9, q = z * z, y = 104 + q * 100; g.fillRect(W / 2 - 1 - q * 4, y, 2 + q * 8, 1 + q * 16); }
    for (let i = 0; i < 10; i++) { const z = ((i + t * 0.8) % 10) / 10, q = z * z, s = 6 + q * 130; for (const d of [-1, 1]) { const x = W / 2 + d * (16 + q * 290), y = 104 + q * 70; g.fillStyle = '#0d0820'; g.fillRect(x - s * 0.03, y - s, s * 0.06, s); g.beginPath(); for (let p = 0; p < 6; p++) { const a = p * 1.05; g.moveTo(x, y - s); g.lineTo(x + Math.cos(a) * s * 0.4, y - s + Math.sin(a) * s * 0.2 + s * 0.1); g.lineTo(x + Math.cos(a + 0.3) * s * 0.15, y - s); } g.fill(); } }
  },
  (g, t) => {
    g.fillStyle = '#0a1030'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff';
    for (let i = 0; i < 90; i++) { const s = 1 + (i % 3); g.fillRect((i * 83 + 9999 - ((t * 30 * s) % 9999)) % W, (i * 47) % H, s, s); }
    g.fillStyle = '#ff8264'; g.beginPath(); g.arc(390, 60, 34, 0, 7); g.fill(); g.strokeStyle = '#ffc34d'; g.lineWidth = 5; g.beginPath(); g.ellipse(390, 60, 58, 13, -0.3, 0, 7); g.stroke();
    g.save(); g.translate(190 + Math.sin(t * 0.7) * 40, 112 + Math.sin(t * 1.3) * 22); g.rotate(Math.sin(t * 1.3 + 1) * 0.15);
    g.fillStyle = '#ffc34d'; g.beginPath(); g.moveTo(-34, -9); g.lineTo(-62 - Math.random() * 18, 0); g.lineTo(-34, 9); g.fill();
    g.fillStyle = '#f7ecd9'; g.beginPath(); g.moveTo(-34, -15); g.lineTo(18, -15); g.lineTo(48, 0); g.lineTo(18, 15); g.lineTo(-34, 15); g.fill();
    g.fillStyle = '#c8372f'; g.beginPath(); g.moveTo(-34, -15); g.lineTo(-46, -30); g.lineTo(-14, -15); g.moveTo(-34, 15); g.lineTo(-46, 30); g.lineTo(-14, 15); g.fill(); g.fillStyle = '#45b8ae'; g.beginPath(); g.arc(10, 0, 8, 0, 7); g.fill(); g.restore();
  },
  (g, t) => {
    g.fillStyle = '#10211f'; g.fillRect(0, 0, W, H);
    const bounce = (v, m) => { const k = v % (2 * m); return k > m ? 2 * m - k : k; }, x = bounce(t * 46, W - 170), y = bounce(t * 33, H - 46);
    g.fillStyle = ['#ffc34d', '#ff8264', '#45b8ae', '#f2a0a8'][(Math.floor(t * 46 / (W - 170)) + Math.floor(t * 33 / (H - 46))) % 4];
    g.font = '800 34px Gabarito, sans-serif'; g.textBaseline = 'top'; g.fillText('Villa Tebing', x, y + 6, 170);
  },
];

export class Cinema {
  constructor(scene, a) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    this.g = c.getContext('2d'); this.film = 0; this.last = 0;
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(a.w, a.h), new THREE.MeshBasicMaterial({ map: this.tex }));
    m.position.set(a.x, a.y, a.z); scene.add(m);
  }
  update(t) { if (t - this.last < 1 / 20) return; this.last = t; draw[this.film % draw.length](this.g, t); this.tex.needsUpdate = true; }
}
