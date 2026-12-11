import { fx, isMuted, mtof, music, noise, now, setup, tone } from './sound';

// Music: an original sunny strum in F major, plucked like a small ukulele.
const CHORD = [[65, 69, 72], [62, 65, 69], [67, 70, 74], [60, 64, 70], [65, 69, 72], [70, 74, 77], [60, 64, 67], [65, 69, 72]];
const BASS = [41, 38, 43, 36, 41, 46, 36, 41];
const TUNE = [
  [81, -1, 79, 77, -1, 72, -1, -1], [74, -1, 77, -1, 81, -1, 77, -1], [82, -1, 81, 79, -1, 74, -1, -1], [76, -1, 79, -1, 82, -1, 79, 76],
  [77, -1, -1, 81, -1, 84, -1, 81], [82, -1, 86, -1, 82, -1, 77, -1], [79, -1, 76, -1, 72, -1, 76, 79], [77, -1, -1, -1, -1, -1, -1, -1],
];
setup('road-crosser', 0.3, (t, s) => {
  const bar = Math.floor(s / 8) % 8, pos = s % 8, round = Math.floor(s / 64) % 3;
  if (pos === 0 || pos === 4) tone(music, t, mtof(BASS[bar] + (pos ? 7 : 0)), 0.2, 0.25, 'triangle');
  if (pos === 2 || pos === 3 || pos === 6) CHORD[bar].forEach((m, i) => tone(music, t + i * 0.014, mtof(m), 0.055, 0.14, 'triangle'));
  if (pos % 4 === 2) noise(music, t, 0.04, 0.06, 4200);
  const n = TUNE[bar][pos];
  if (n > 0 && round > 0) { tone(music, t, mtof(n), 0.085, 0.2, 'sine'); tone(music, t, mtof(n) * 2, 0.02, 0.1, 'triangle'); }
  return pos % 2 ? 0.2 : 0.26;
});

export type Sfx = 'hop' | 'bump' | 'chick' | 'lost' | 'bank' | 'pond' | 'bell' | 'hit' | 'fox' | 'click' | 'best';
const quack = (t: number, f: number, v: number) => { tone(fx, t, f, v, 0.13, 'sawtooth', f * 0.7, 0.01); tone(fx, t, f * 2.02, v * 0.4, 0.1, 'square', f * 1.5); };
export function sfx(k: Sfx, n = 0) {
  const t = now(); if (t === null || isMuted()) return;
  const seq = (ms: number[], gap: number, vol: number, dur: number, type: OscillatorType = 'triangle') => ms.forEach((m, i) => tone(fx, t + i * gap, mtof(m), vol, dur, type));
  switch (k) {
    case 'hop': tone(fx, t, 330, 0.1, 0.08, 'sine', 560); noise(fx, t, 0.04, 0.05, 2600); break;
    case 'bump': tone(fx, t, 150, 0.12, 0.08, 'triangle', 100); break;
    case 'chick': { const f = mtof(88 + Math.min(n, 8) * 2); for (const i of [0, 0.09]) tone(fx, t + i, f, 0.09, 0.07, 'sine', f * 1.35); break; }
    case 'lost': for (let i = 0; i < Math.min(5, n); i++) tone(fx, t + i * 0.07, 2000 - i * 180, 0.08, 0.1, 'sine', 1300); noise(fx, t, 0.12, 0.2, 2200); break;
    case 'bank': seq([77, 81, 84, 89, 93].slice(0, 2 + Math.min(3, n)), 0.08, 0.13, 0.22); noise(fx, t, 0.1, 0.3, 1200); break;
    case 'pond': noise(fx, t, 0.12, 0.3, 1000); tone(fx, t, 500, 0.06, 0.2, 'sine', 800); break;
    case 'bell': for (let i = 0; i < 4; i++) tone(fx, t + i * 0.22, i % 2 ? 880 : 1046, 0.05, 0.16, 'square'); break;
    case 'hit': quack(t, 420, 0.16); quack(t + 0.16, 340, 0.14); noise(fx, t, 0.3, 0.3, 700); break;
    case 'fox': seq([62, 61, 60], 0.12, 0.12, 0.14, 'sawtooth'); quack(t + 0.4, 440, 0.16); break;
    case 'best': seq([77, 81, 84, 89], 0.1, 0.12, 0.3); break;
    case 'click': tone(fx, t, 700, 0.07, 0.05, 'triangle'); break;
  }
}
