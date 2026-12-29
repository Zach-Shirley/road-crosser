import { BRIDGE, COLS, Game, type Item, type Lane } from './engine';

type G = CanvasRenderingContext2D;
const INK = '#2a2436';
export const SEASONS = [
  { name: 'Spring', a: '#86cf63', b: '#7cc559', bush: '#3f8f48', dot: '#fff3a8', water: '#4fb4e6' },
  { name: 'Summer', a: '#b9d65a', b: '#aecb50', bush: '#4b9440', dot: '#ff9ab0', water: '#3fa9dd' },
  { name: 'Autumn', a: '#dcae56', b: '#d3a44c', bush: '#c4622f', dot: '#b5432d', water: '#5aa4c4' },
  { name: 'Winter', a: '#e6eef7', b: '#dae5f1', bush: '#5f8f86', dot: '#ffffff', water: '#8cc9ea' },
];
export const season = (row: number) => SEASONS[Math.floor(Math.max(0, row) / 30) % SEASONS.length];
const noise = (a: number, b: number) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };

/** One row, drawn in cell units with (0,0) at the bottom-left of column 0 and y pointing down (row spans -1..0). */
export function drawLane(g: G, L: Lane, t: number, x0: number, x1: number, below: Lane, train: { warn: boolean; x: number | null }) {
  const c = season(L.row), w = x1 - x0;
  switch (L.kind) {
    case 'grass': {
      g.fillStyle = L.row % 2 ? c.a : c.b; g.fillRect(x0, -1.02, w, 1.04);
      for (let x = Math.floor(x0); x < x1; x++) { const n = noise(x, L.row); if (n < 0.3) { g.fillStyle = c.dot; g.beginPath(); g.arc(x + 0.2 + n * 2, -0.25 - n * 1.6, 0.045, 0, 7); g.fill(); } }
      break;
    }
    case 'road': {
      g.fillStyle = '#565c6b'; g.fillRect(x0, -1.02, w, 1.04);
      g.fillStyle = 'rgba(255,255,255,.65)';
      if (below.kind === 'road') for (let x = Math.floor(x0 / 1.4) * 1.4; x < x1; x += 1.4) g.fillRect(x, -0.03, 0.7, 0.06);
      else { g.fillStyle = '#cfcabd'; g.fillRect(x0, -0.08, w, 0.1); }
      break;
    }
    case 'bike': {
      g.fillStyle = '#b5584c'; g.fillRect(x0, -1.02, w, 1.04); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x0, -0.07, w, 0.06); g.fillRect(x0, -1, w, 0.06);
      for (let x = Math.floor(x0 / 4) * 4; x < x1; x += 4) { g.beginPath(); const q = x + 1.5, d = L.dir * 0.14; g.moveTo(q - d, -0.66); g.lineTo(q + d, -0.5); g.lineTo(q - d, -0.34); g.fill(); }
      break;
    }
    case 'rail': {
      g.fillStyle = '#8c8377'; g.fillRect(x0, -1.02, w, 1.04);
      g.fillStyle = '#5e4637'; for (let x = Math.floor(x0 * 2) / 2; x < x1; x += 0.5) g.fillRect(x, -0.86, 0.22, 0.72);
      g.fillStyle = '#d5dbe3'; g.fillRect(x0, -0.75, w, 0.07); g.fillRect(x0, -0.32, w, 0.07);
      const in0 = x0 < -0.8 ? -0.35 : 0.36;
      for (const x of [in0, COLS - in0]) { // warning lights at both ends
        g.fillStyle = INK; g.fillRect(x - 0.05, -1.1, 0.1, 1); g.beginPath(); g.roundRect(x - 0.32, -1.45, 0.64, 0.4, 0.12); g.fill();
        for (const s of [-1, 1]) { const on = train.warn && Math.floor(t * 5) % 2 === (s > 0 ? 1 : 0); g.fillStyle = on ? '#ff3b3b' : '#5a2a2a'; g.beginPath(); g.arc(x + s * 0.15, -1.25, 0.12, 0, 7); g.fill(); if (on) { g.fillStyle = 'rgba(255,60,60,.35)'; g.beginPath(); g.arc(x + s * 0.15, -1.25, 0.28, 0, 7); g.fill(); } }
      }
      if (train.warn) { g.fillStyle = `rgba(255,60,60,${0.16 + 0.12 * Math.sin(t * 16)})`; g.fillRect(x0, -1, w, 1); }
      break;
    }
    case 'canal': case 'pond': {
      g.fillStyle = L.kind === 'pond' ? '#35c6b4' : c.water; g.fillRect(x0, -1.02, w, 1.04);
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 0.045; g.lineCap = 'round';
      const drift = L.kind === 'canal' ? L.dir * L.flow * t : Math.sin(t * 0.7) * 0.2;
      for (let x = Math.floor(x0 / 1.7) - 1; x * 1.7 < x1 + 2; x++) { const n = noise(x, L.row), q = x * 1.7 + ((drift % 1.7) + 1.7) % 1.7, y = -0.22 - n * 0.6; g.beginPath(); g.moveTo(q, y); g.quadraticCurveTo(q + 0.2, y - 0.1, q + 0.4, y); g.stroke(); }
      if (L.kind === 'pond') for (let x = Math.floor(x0) ; x < x1; x++) { const n = noise(x, L.row + 3); if (n < 0.45) { const px = x + 0.5, py = -0.3 - n * 0.9; g.fillStyle = '#3d9a5b'; g.beginPath(); g.moveTo(px, py); g.ellipse(px, py, 0.3, 0.2, 0, 0.5, 6.1); g.fill(); if (n < 0.2) { g.fillStyle = '#ffd5ec'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(px + Math.cos(i * 1.26) * 0.09, py - 0.05 + Math.sin(i * 1.26) * 0.07, 0.09, 0.06, i * 1.26, 0, 7); g.fill(); } g.fillStyle = '#ffd84d'; g.beginPath(); g.arc(px, py - 0.05, 0.05, 0, 7); g.fill(); } } }
      if (L.kind === 'pond') {   // sandy banks and bulrushes, so a pond never looks like a canal
        g.fillStyle = '#f2dfa4'; g.fillRect(x0, -0.14, w, 0.16); g.fillRect(x0, -1.04, w, 0.14);
        for (let x = Math.floor(x0); x < x1; x++) { const n = noise(x, L.row + 9); if (n < 0.5) continue; for (const q of [0, 0.16]) { const px = x + n * 0.8 + q, h = 0.42 + q; g.strokeStyle = '#2f8a4a'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(px, -0.92); g.lineTo(px, -0.92 - h); g.stroke(); g.strokeStyle = '#7a4a2a'; g.lineWidth = 0.11; g.beginPath(); g.moveTo(px, -0.95 - h); g.lineTo(px, -0.8 - h); g.stroke(); } }
      } else if (below.kind !== 'canal') { g.fillStyle = '#a59a8a'; g.fillRect(x0, -0.1, w, 0.12); }
      break;
    }
  }
}
/** the footbridge over a pond, in the same cell units as drawLane */
export function drawBridge(g: G, x: number) {
  const w = BRIDGE; g.lineWidth = 0.05; g.strokeStyle = INK;
  g.fillStyle = 'rgba(0,30,40,.3)'; g.fillRect(x + 0.06, -0.98, w + 0.06, 1.12);
  g.fillStyle = '#c98d4f'; g.fillRect(x, -1.12, w, 1.24);
  g.strokeStyle = 'rgba(90,50,20,.55)'; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x, -1.12 + i * 0.207); g.lineTo(x + w, -1.12 + i * 0.207); g.stroke(); }
  g.fillStyle = '#8a5526'; g.strokeStyle = INK;
  for (const s of [x - 0.07, x + w - 0.07]) { g.fillRect(s, -1.3, 0.14, 1.4); g.strokeRect(s, -1.3, 0.14, 1.4); for (const y of [-1.36, 0]) { g.beginPath(); g.arc(s + 0.07, y, 0.13, 0, 7); g.fill(); g.stroke(); } }
}
export function drawBush(g: G, x: number, row: number) {
  const c = season(row), k = 0.9 + noise(x, row) * 0.25;
  g.save(); g.translate(x + 0.5, -0.18); g.scale(k, k);
  g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(0.05, 0.06, 0.42, 0.14, 0, 0, 7); g.fill();
  g.fillStyle = c.bush; g.strokeStyle = 'rgba(20,40,30,.55)'; g.lineWidth = 0.05;
  g.beginPath(); g.arc(-0.2, -0.16, 0.24, 2, 6); g.arc(0.02, -0.4, 0.27, 3.6, 6.1); g.arc(0.22, -0.16, 0.24, 4.6, 7.8); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(-0.08, -0.46, 0.12, 0.07, -0.4, 0, 7); g.fill();
  g.fillStyle = c.name === 'Winter' ? '#fff' : c.dot; for (const [a, b] of [[-0.2, -0.22], [0.12, -0.36], [0.22, -0.12]]) { g.beginPath(); g.arc(a, b, 0.05, 0, 7); g.fill(); }
  g.restore();
}

const PAINT = ['#e8483f', '#f5b731', '#3d8fe0', '#8a5fd0', '#35a873', '#f07fb0'];
function wheel(g: G, x: number, y: number, r: number) { g.fillStyle = INK; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#cfd5de'; g.beginPath(); g.arc(x, y, r * 0.45, 0, 7); g.fill(); }
/** left edge of the vehicle at x; it drives towards +x unless flipped */
export function drawItem(g: G, L: Lane, it: Item, x: number, t: number) {
  g.save(); g.translate(x + it.len / 2, -0.14); g.scale(L.dir, 1); const l = it.len / 2, col = PAINT[it.tint];
  g.lineWidth = 0.05; g.strokeStyle = INK; g.lineJoin = 'round';
  if (L.kind === 'road') {
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, 0.04, l * 1.02, 0.12, 0, 0, 7); g.fill();
    if (it.len > 2) {  // lorry or ice-cream van
      const ice = it.tint % 2 === 0;
      g.fillStyle = ice ? '#fff4e6' : '#dfe5ee'; g.beginPath(); g.roundRect(-l, -0.92, it.len * 0.7, 0.86, 0.1); g.fill(); g.stroke();
      g.fillStyle = col; g.fillRect(-l + 0.03, -0.4, it.len * 0.7 - 0.06, 0.16);
      if (ice) { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#fff' : col; g.fillRect(-l + 0.25 + i * 0.25, -0.78, 0.25, 0.16); } g.fillStyle = '#d99a4e'; g.beginPath(); g.moveTo(-0.6, -0.94); g.lineTo(-0.36, -0.94); g.lineTo(-0.48, -0.7); g.fill(); g.fillStyle = '#ffb3d1'; g.beginPath(); g.arc(-0.48, -1.0, 0.15, 0, 7); g.fill(); g.stroke(); }
      g.fillStyle = col; g.beginPath(); g.moveTo(l * 0.4, -0.06); g.lineTo(l * 0.4, -0.72); g.lineTo(l * 0.76, -0.72); g.quadraticCurveTo(l * 0.94, -0.4, l, -0.36); g.lineTo(l, -0.06); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#cfeaff'; g.beginPath(); g.moveTo(l * 0.5, -0.62); g.lineTo(l * 0.73, -0.62); g.lineTo(l * 0.87, -0.38); g.lineTo(l * 0.5, -0.38); g.closePath(); g.fill(); g.stroke();
      for (const q of [-l + 0.35, -l + 1.1, l - 0.4]) wheel(g, q, -0.02, 0.15);
    } else {
      g.fillStyle = col; g.beginPath(); g.moveTo(-l, -0.1); g.lineTo(-l, -0.36); g.quadraticCurveTo(-l, -0.46, -l + 0.14, -0.46); g.quadraticCurveTo(-l + 0.3, -0.82, -0.1, -0.82); g.quadraticCurveTo(l * 0.34, -0.82, l * 0.55, -0.46); g.quadraticCurveTo(l, -0.42, l, -0.26); g.lineTo(l, -0.1); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#cfeaff'; g.beginPath(); g.moveTo(-l + 0.34, -0.46); g.quadraticCurveTo(-l + 0.42, -0.72, -0.14, -0.72); g.lineTo(-0.14, -0.46); g.closePath(); g.fill(); g.beginPath(); g.moveTo(-0.04, -0.46); g.lineTo(-0.04, -0.72); g.quadraticCurveTo(l * 0.28, -0.72, l * 0.42, -0.46); g.closePath(); g.fill();
      wheel(g, -l + 0.32, -0.06, 0.16); wheel(g, l - 0.32, -0.06, 0.16);
    }
    g.fillStyle = '#fff6b0'; g.beginPath(); g.arc(l - 0.05, -0.3, 0.07, 0, 7); g.fill();
  } else if (L.kind === 'bike') {
    for (const s of [-1, 1]) { g.strokeStyle = INK; g.lineWidth = 0.06; g.beginPath(); g.arc(s * 0.27, -0.08, 0.19, 0, 7); g.stroke(); }
    g.strokeStyle = col; g.lineWidth = 0.07; g.beginPath(); g.moveTo(-0.27, -0.08); g.lineTo(-0.08, -0.36); g.lineTo(0.2, -0.36); g.lineTo(0.27, -0.08); g.moveTo(-0.08, -0.36); g.lineTo(0.02, -0.08); g.lineTo(0.2, -0.36); g.stroke();
    const p = t * 12 + it.off; g.strokeStyle = '#34405e'; g.lineWidth = 0.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(-0.1, -0.5); g.lineTo(0.08 + Math.cos(p) * 0.05, -0.28); g.lineTo(0.02 + Math.cos(p) * 0.1, -0.08 + Math.sin(p) * 0.08); g.stroke();
    g.strokeStyle = col; g.lineWidth = 0.18; g.beginPath(); g.moveTo(-0.1, -0.52); g.lineTo(0.06, -0.78); g.stroke();
    g.strokeStyle = '#f0c8a0'; g.lineWidth = 0.07; g.beginPath(); g.moveTo(0.06, -0.72); g.lineTo(0.22, -0.46); g.stroke();
    g.fillStyle = '#f0c8a0'; g.beginPath(); g.arc(0.12, -0.96, 0.14, 0, 7); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 0.04; g.beginPath(); g.arc(0.11, -0.99, 0.16, Math.PI * 0.95, Math.PI * 2.05); g.closePath(); g.fill(); g.stroke();
  } else {  // canal boat
    const bob = Math.sin(t * 2 + it.off) * 0.03; g.translate(0, bob);
    g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(-0.1, 0, l * 1.08, 0.12, 0, 0, 7); g.fill();
    g.fillStyle = '#fff1d6'; g.beginPath(); g.roundRect(-l + 0.3, -0.72, it.len - 0.95, 0.5, 0.08); g.fill(); g.stroke();
    g.fillStyle = '#5c8bb8'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-l + 0.55 + i * 0.34, -0.48, 0.1, 0, 7); g.fill(); g.stroke(); }
    g.fillStyle = col; g.beginPath(); g.moveTo(-l, -0.34); g.lineTo(l, -0.4); g.quadraticCurveTo(l - 0.12, -0.04, l - 0.35, 0); g.lineTo(-l + 0.15, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ff7fa0'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-l + 0.5 + i * 0.28, -0.78, 0.07, 0, 7); g.fill(); }
  }
  g.restore();
}
export function drawTrain(g: G, dir: number, x: number) {
  g.save(); g.translate(x, -0.12); g.scale(dir, 1); const T = Game.TRAIN / 2; g.lineWidth = 0.06; g.strokeStyle = INK; g.lineJoin = 'round';
  g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(-T, -0.05, T * 2, 0.15);
  const car = T * 2 / 4;
  for (let i = 0; i < 4; i++) {
    const a = -T + i * car, engine = i === 3;
    g.fillStyle = engine ? '#e8483f' : '#2f9e93'; g.beginPath(); if (engine) { g.moveTo(a + 0.06, 0); g.lineTo(a + 0.06, -1.05); g.lineTo(a + car - 1, -1.05); g.quadraticCurveTo(a + car, -0.95, a + car, -0.1); g.lineTo(a + car, 0); g.closePath(); } else g.roundRect(a + 0.06, -1.05, car - 0.12, 1.05, 0.12); g.fill(); g.stroke();
    g.fillStyle = '#fff3cf'; g.fillRect(a + 0.1, -0.4, car - (engine ? 0.3 : 0.2), 0.12);
    g.fillStyle = '#cfeaff'; for (let k = 0; k < 3; k++) { g.beginPath(); g.roundRect(a + 0.35 + k * 0.95, -0.9, 0.65, 0.38, 0.08); g.fill(); g.stroke(); }
    for (const q of [0.6, car - 0.7]) wheel(g, a + q, 0, 0.14);
  }
  g.restore();
}

/** A duck standing with its feet at (0,0), about `k` cells tall. */
export function drawDuck(g: G, k: number, face: number, baby: boolean, t: number, swim: boolean, wow = false) {
  g.save(); g.scale(k * face, k); g.lineWidth = baby ? 0.07 : 0.055; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round';
  const body = baby ? '#ffd84d' : '#fff8ec', wing = baby ? '#f5bd2e' : '#e2d4bd';
  if (!swim) { g.strokeStyle = '#f08a24'; g.lineWidth = 0.07; for (const s of [-0.1, 0.1]) { g.beginPath(); g.moveTo(s, -0.14); g.lineTo(s, -0.01); g.lineTo(s + 0.1, -0.01); g.stroke(); } g.strokeStyle = INK; g.lineWidth = baby ? 0.07 : 0.055; }
  const wag = Math.sin(t * 8) * 0.03;
  g.fillStyle = body; g.beginPath(); g.moveTo(-0.5, -0.5 + wag); g.quadraticCurveTo(-0.36, -0.34, -0.2, -0.42); g.quadraticCurveTo(0.02, -0.5, 0.06, -0.62); g.lineTo(0.36, -0.6); g.quadraticCurveTo(0.44, -0.12, 0.02, -0.1); g.quadraticCurveTo(-0.42, -0.1, -0.5, -0.5 + wag); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = wing; g.beginPath(); if (wow) g.ellipse(-0.16, -0.5, 0.24, 0.13, -0.9, 0, 7); else g.ellipse(-0.08, -0.29, 0.21, 0.13, 0.15, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#f7962d'; g.beginPath(); g.moveTo(0.4, -0.84); g.quadraticCurveTo(0.66, -0.86, 0.68, -0.76); g.quadraticCurveTo(0.6, -0.66, 0.4, -0.68); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = body; g.beginPath(); g.arc(0.22, -0.78, 0.24, 0, 7); g.fill(); g.stroke();
  if (baby) { g.beginPath(); g.moveTo(0.2, -1.01); g.quadraticCurveTo(0.14, -1.14, 0.24, -1.16); g.stroke(); }
  else { // headscarf
    g.fillStyle = '#e24b5b'; g.beginPath(); g.moveTo(0.36, -1.0); g.quadraticCurveTo(0.14, -1.12, -0.02, -0.9); g.quadraticCurveTo(-0.08, -0.66, 0.1, -0.56); g.quadraticCurveTo(0.1, -0.84, 0.36, -1.0); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0.1, -0.58); g.lineTo(-0.02, -0.44); g.lineTo(0.16, -0.46); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff'; for (const [a, b] of [[0.05, -0.92], [0.2, -1.0], [0.02, -0.74]]) { g.beginPath(); g.arc(a, b, 0.035, 0, 7); g.fill(); }
  }
  g.fillStyle = INK; g.beginPath(); g.arc(0.3, -0.82, wow ? 0.07 : 0.05, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0.315, -0.84, 0.018, 0, 7); g.fill();
  if (swim) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 0.05; g.beginPath(); g.ellipse(0, -0.1, 0.5 + Math.sin(t * 5) * 0.04, 0.12, 0, 0.1, Math.PI - 0.1); g.stroke(); }
  g.restore();
}
export function drawFox(g: G, k: number, t: number) {
  g.save(); g.scale(k, k); g.lineWidth = 0.06; g.strokeStyle = INK; g.lineJoin = 'round';
  g.fillStyle = '#ef7a35'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.5, -0.5); g.lineTo(s * 0.52, -1.15); g.lineTo(s * 0.1, -0.8); g.closePath(); g.fill(); g.stroke(); }
  g.beginPath(); g.moveTo(-0.6, -0.5); g.quadraticCurveTo(0, -1.15, 0.6, -0.5); g.quadraticCurveTo(0.4, 0, 0, 0.2); g.quadraticCurveTo(-0.4, 0, -0.6, -0.5); g.fill(); g.stroke();
  g.fillStyle = '#fff5e8'; g.beginPath(); g.moveTo(-0.55, -0.42); g.quadraticCurveTo(-0.2, -0.4, 0, 0.18); g.quadraticCurveTo(0.2, -0.4, 0.55, -0.42); g.quadraticCurveTo(0.35, 0, 0, 0.2); g.quadraticCurveTo(-0.35, 0, -0.55, -0.42); g.fill();
  g.fillStyle = INK; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.23, -0.48 + Math.sin(t * 3) * 0.01, 0.06, 0.08, 0, 0, 7); g.fill(); } g.beginPath(); g.ellipse(0, 0.08, 0.1, 0.08, 0, 0, 7); g.fill();
  g.restore();
}
