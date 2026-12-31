import './style.css';
import { BRIDGE, COLS, Game, SPAN, bankPoints, setCols, spot, type Bird } from './engine';
import { drawBridge, drawBush, drawDuck, drawFox, drawItem, drawLane, drawTrain, season } from './art';
import { sfx } from './audio';
import { isMusicOn, isMuted, setMusic, setMuted, unlock } from './sound';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const cv = $<HTMLCanvasElement>('scene'), g = cv.getContext('2d')!;
const KEY = 'road-crosser.save';
const save = { best: 0, rows: 0, home: 0, learned: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* a broken save starts fresh */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };

const fit = () => setCols(innerWidth > innerHeight ? 13 : 9);
fit();
let game = new Game(7);
let state: 'menu' | 'play' | 'paused' | 'over' = 'menu';
let W = 0, H = 0, S = 40, left = 0, dpr = 1, clock = 0, shake = 0, deadAt = 0, deadWhy = '', hops = 0;
const pops: { x: number; row: number; text: string; t: number; hue: string }[] = [];
const bits: { x: number; row: number; vx: number; vy: number; t: number; color: string; r: number }[] = [];
const runaways: { x: number; row: number; vx: number; t: number }[] = [];
const coarse = matchMedia('(pointer: coarse)').matches;

function resize() {
  dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`;
  S = Math.min(W / COLS, Math.max(H / (W > H ? 14 : 12.5), 34)); game.view = H / S; left = (W - COLS * S) / 2;
}
addEventListener('resize', resize); resize();

/** put the origin at the bottom-left of column 0 in a row, in cell units */
function at(row: number, fn: () => void) { g.save(); g.translate(left, H - (row - game.cam) * S); g.scale(S, S); fn(); g.restore(); }
function bird(q: Bird, baby: boolean) {
  const p = spot(q), k = game.lane(q.row).kind, swim = q.h >= 1 && (k === 'canal' || (k === 'pond' && !game.onBridge(game.lane(q.row), q.x)));
  at(p.row, () => {
    g.translate(p.x + 0.5, -0.16);
    const up = Math.sin(Math.min(1, q.h) * Math.PI) * 0.38;
    if (!swim) { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, 0.02, (baby ? 0.2 : 0.32) * (1 - up * 0.5), 0.09, 0, 0, 7); g.fill(); }
    g.translate(0, -up + (swim ? 0.08 + Math.sin(clock * 4 + p.x) * 0.02 : 0)); drawDuck(g, baby ? 0.62 : 0.92, q.face, baby, clock + q.x, swim);
  });
}
function draw() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#6fbf5a'; g.fillRect(0, 0, W, H);
  g.save(); g.translate((Math.random() - 0.5) * shake * 12, (Math.random() - 0.5) * shake * 12);
  const lo = Math.floor(game.cam) - 1, hi = Math.ceil(game.cam + H / S) + 1, x0 = -left / S - 0.2, x1 = (W - left) / S + 0.2;
  for (let r = hi; r >= lo; r--) { const L = game.lane(r); at(r, () => drawLane(g, L, game.t, x0, x1, game.lane(r - 1), L.kind === 'rail' ? game.train(L) : { warn: false, x: null })); if (L.bridge >= 0) at(r, () => drawBridge(g, L.bridge)); }
  for (let r = hi; r >= lo; r--) {
    const L = game.lane(r);
    at(r, () => {
      if (L.chick >= 0) { g.save(); g.translate(L.chick + 0.5, -0.16 - Math.abs(Math.sin(clock * 5 + r)) * 0.12); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(0, -0.28, 0.42, 0, 7); g.fill(); drawDuck(g, 0.62, L.chick > 4 ? -1 : 1, true, clock + r, false); g.restore(); }
      for (const c of L.bush) if (c > x0 - 1 && c < x1) drawBush(g, c, r);
      for (const it of L.items) { const x = game.itemX(L, it); for (const q of [x, x + SPAN, x - SPAN]) if (q + it.len > x0 && q < x1) drawItem(g, L, it, q, game.t); }
      if (L.kind === 'rail') { const q = game.train(L); if (q.x !== null) drawTrain(g, L.dir, q.x); }
    });
    const here = (b: Bird) => Math.round(spot(b).row) === r;
    for (let i = game.line.length - 1; i >= 0; i--) if (here(game.line[i])) bird(game.line[i], true);
    if (here(game.duck) && state !== 'menu' && !(game.over && deadWhy === 'fox')) {
      if (!game.over) bird(game.duck, false);
      else { const p = spot(game.duck), q = clock - deadAt; at(p.row, () => { g.translate(p.x + 0.5 + q * 0.5, -0.4 - Math.sin(Math.min(1, q * 1.3) * Math.PI) * 1.6); g.rotate(q * 7 * Math.max(0, 1 - q * 0.7)); g.translate(0, 0.4); drawDuck(g, 0.92, game.duck.face, false, clock, false, true); }); }
    }
  }
  // outside the nine columns: shaded, so it's clear where you can stand
  if (left > 4) { g.fillStyle = 'rgba(16,40,50,.34)'; g.fillRect(0, -20, left, H + 40); g.fillRect(W - left, -20, left, H + 40); }
  const far = left - 7.5 * S; if (far > 0) { g.fillStyle = '#12323c'; g.fillRect(0, -20, far, H + 40); g.fillRect(W - far, -20, far, H + 40); }
  for (const q of runaways) at(q.row, () => { g.translate(q.x + 0.5, -0.16 - Math.abs(Math.sin(q.t * 12)) * 0.5); drawDuck(g, 0.62, Math.sign(q.vx), true, clock, false, true); });
  const gap = game.duck.row - game.cam, p = spot(game.duck);
  if (state !== 'menu' && game.started && (gap < 1.9 || (game.over && deadWhy === 'fox'))) { const rise = game.over ? Math.min(1, (clock - deadAt) * 3) : Math.min(0.75, (1.9 - gap) / 2); g.save(); g.translate(left + (p.x + 0.5) * S, H + S * (0.9 - rise * 1.1)); drawFox(g, S * 1.15, clock); g.restore(); }
  const below = state === 'play' ? game.line.filter(c => spot(c).row < game.cam - 0.3) : [];
  if (below.length) { // ducklings still following, out of sight
    const x = Math.max(60, Math.min(W - 60, left + (below[0].x + 0.5) * S)), y = H - 24; g.font = '900 15px ui-rounded, system-ui, sans-serif'; g.textAlign = 'center';
    g.fillStyle = 'rgba(20,24,40,.85)'; g.beginPath(); g.roundRect(x - 44, y - 16, 88, 32, 16); g.fill(); g.fillStyle = '#ffe36b'; g.fillText(`🐥 +${below.length} ▼`, x, y + 5);
  }
  signs();
  for (const b of bits) { g.globalAlpha = Math.max(0, 1 - b.t / 0.8); g.fillStyle = b.color; g.beginPath(); g.ellipse(left + (b.x + 0.5) * S, H - (b.row - game.cam + 0.5) * S, b.r * S, b.r * S * 0.6, b.t * 6, 0, 7); g.fill(); }
  g.textAlign = 'center'; g.lineJoin = 'round';
  for (const q of pops) { g.globalAlpha = Math.max(0, Math.min(1, 2.2 - q.t * 2)); g.font = `900 ${Math.max(17, S * 0.42)}px ui-rounded, system-ui, sans-serif`; const x = Math.max(70, Math.min(W - 70, left + (q.x + 0.5) * S)), y = H - (q.row - game.cam + 1.2) * S - q.t * S; g.lineWidth = 5; g.strokeStyle = 'rgba(30,24,40,.85)'; g.strokeText(q.text, x, y); g.fillStyle = q.hue; g.fillText(q.text, x, y); }
  g.globalAlpha = 1; g.restore();
}
/** as you near a pond with ducklings: what the water pays now, and what the bridge is for */
function signs() {
  if (state !== 'play' || !game.line.length) return;
  const row = (Math.floor(game.duck.row / 15) + (game.duck.row % 15 ? 1 : 0)) * 15; if (row < 15 || row === game.duck.row || row - game.duck.row > 8) return;
  const L = game.lane(row); if (L.kind !== 'pond' || L.bridge < 0) return;
  const right = L.bridge < (COLS - BRIDGE) / 2, water = right ? (L.bridge + BRIDGE + COLS) / 2 : L.bridge / 2, y = H - (row - game.cam + 1.75) * S; if (y < 58) return;
  g.font = `900 ${Math.max(14, Math.min(20, S * 0.36))}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center';
  const sign = (cx: number, text: string, back: string, ink: string) => { const w = g.measureText(text).width + 22, x = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, left + cx * S)); g.fillStyle = back; g.beginPath(); g.roundRect(x - w / 2, y - 16, w, 32, 12); g.fill(); g.fillStyle = ink; g.fillText(text, x, y + 6); };
  sign(water, `Home +${bankPoints(game.line.length)}`, '#0f7f74', '#fff'); sign(L.bridge + BRIDGE / 2, 'Keep going', '#7a4a20', '#ffe9c4');
}
function burst(x: number, row: number, color: string, n: number) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = 1 + Math.random() * 2.5; bits.push({ x, row, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1, t: 0, color, r: 0.05 + Math.random() * 0.07 }); } }
const say = (x: number, row: number, text: string, hue = '#fff') => pops.push({ x, row, text, t: 0, hue });

// ---------- loop ----------
let last = performance.now(), acc = 0, shownSeason = '';
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
  if (state !== 'paused') {
    clock += dt; shake = Math.max(0, shake - dt * 2.5);
    for (const p of pops) p.t += dt;
    while (pops.length && pops[0].t > 1.1) pops.shift();
    for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.row += b.vy * dt; b.vy -= 4 * dt; }
    while (bits.length && bits[0].t > 0.8) bits.shift();
    for (const q of runaways) { q.t += dt; q.x += q.vx * dt; }
    while (runaways.length && runaways[0].t > 2.2) runaways.shift();
  }
  if (state === 'menu') { game.t += dt; game.cam += dt * 0.5; }
  else if (state === 'play') { acc += dt; while (acc >= 1 / 120) { acc -= 1 / 120; game.step(1 / 120); } events(); hud(); if (!game.over) hints(); }   // a finished run leaves no hint behind
  else if (state === 'over') game.t += dt;
  draw();
}
function events() {
  for (const e of game.drain()) switch (e.type) {
    case 'hop': sfx('hop'); hops++; break;
    case 'bump': sfx('bump'); break;
    case 'chick': sfx('chick', e.n); burst(e.x, e.row, '#ffe98a', 8); say(e.x, e.row, e.n === 1 ? '+1 duckling' : `${e.n} ducklings!`, '#ffe36b'); break;
    case 'lost': sfx('lost', e.birds.length); for (const b of e.birds) { const p = spot(b); burst(p.x, p.row, '#ffe98a', 6); runaways.push({ x: p.x, row: p.row, vx: (p.x < (COLS - 1) / 2 ? -1 : 1) * (5 + Math.random() * 2), t: 0 }); } say(spot(e.birds[0]).x, spot(e.birds[0]).row, e.birds.length > 1 ? `${e.birds.length} ran off!` : 'It ran off!', '#ffb3a0'); break;
    case 'bank': sfx('bank', e.n); burst(game.duck.x, e.row, '#bfe9ff', 18); banner(`+${e.points}`, e.n === 1 ? 'One duckling home safe' : `${e.n} ducklings home safe!`); save.home += e.n; save.learned |= 2; store(); break;
    case 'keep': sfx('pond'); pops.length = 0; say(game.duck.x, game.duck.row, `${e.n} still with you`, '#ffe36b'); break;
    case 'pond': sfx('pond'); say(game.duck.x, game.duck.row, 'A pond!'); break;
    case 'train': sfx('bell'); break;
    case 'over': deadWhy = e.why; deadAt = clock; state = 'over'; shake = e.why === 'hit' ? 1 : 0; sfx(e.why === 'hit' ? 'hit' : 'fox'); if (e.why === 'hit') burst(spot(game.duck).x, spot(game.duck).row, '#fff8ec', 26); finish(e.why, e.kind); break;
  }
  const name = season(game.duck.row).name; if (game.duck.row > 5 && name !== shownSeason) { if (shownSeason) banner(name); shownSeason = name; }
}
function finish(why: 'hit' | 'fox', kind: string) {
  const score = game.score, was = bestAtPause ?? save.best, best = score > was;
  save.best = Math.max(was, score); save.rows = Math.max(save.rows, game.best); store();
  $('hint').hidden = true;
  const run = game;
  setTimeout(() => {
    if (game !== run || state !== 'over') return;
    $('end-title').textContent = why === 'fox' ? 'The fox caught up!' : kind === 'rail' ? 'Quack! A train!' : kind === 'canal' ? 'Quack! A boat!' : kind === 'bike' ? 'Quack! A bike!' : 'Quack! Traffic!';
    $('end-score').textContent = String(score);
    $('end-text').textContent = `${game.best} row${game.best === 1 ? '' : 's'}, ${game.banked} duckling${game.banked === 1 ? '' : 's'} home. ${best ? (was ? `New best! It was ${was}.` : '') : `Your best is ${was}.`}`;
    if (best && was) sfx('best');
    show('end');
  }, 1000);
}
let bestAtPause: number | null = null;
let hudTag = '';
function hud() {
  const n = game.line.length, tag = [game.score, n].join(); if (tag === hudTag) return; hudTag = tag;
  $('score').textContent = String(game.score); $('chicks').textContent = String(n); $('worth').textContent = n ? `worth ${bankPoints(n)}` : '';
}
function hints() {
  let text = '';
  if (!(save.learned & 1)) { text = coarse ? 'Tap to hop. Swipe to turn.' : 'Arrow keys to hop'; if (hops >= 4) { save.learned |= 1; store(); } }
  else if (!(save.learned & 2) && game.line.length) text = game.duck.row % 15 > 8 ? 'Swim to bank them, or take the bridge to build a longer line' : game.duck.row % 15 === 0 ? '' : 'Lead your ducklings to a pond!';
  // newcomers who stand still hear about the fox before it pounces
  if (save.rows < 40 && game.started && !game.over && game.duck.row - game.cam < 2.6) text = 'Keep hopping! A fox is behind you.';
  const h = $('hint'); if (h.textContent !== text) h.textContent = text; h.hidden = !text; h.classList.toggle('up', text.startsWith('Keep'));   // at the top, clear of the duck and the next lanes
}
function banner(text: string, small = '') { const b = $('banner'); b.textContent = text; if (small) { const s = document.createElement('small'); s.textContent = small; b.append(s); } b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }

function start() {
  fit(); game = new Game(); resize(); bestAtPause = null; hudTag = ''; shownSeason = ''; acc = hops = 0; pops.length = bits.length = runaways.length = 0;
  state = 'play'; show(null); $('hud').hidden = false; hud();
}
/** quitting or restarting mid-run still counts towards the best score */
function keep() { save.best = Math.max(save.best, game.score); save.rows = Math.max(save.rows, game.best); store(); }
function pause() { if (state !== 'play') return; state = 'paused'; bestAtPause ??= save.best; keep(); show('paused'); }
function resume() { if (state !== 'paused') return; state = 'play'; show(null); last = performance.now(); }
const OVER = ['menu', 'how', 'paused', 'end'];
function show(id: string | null) { for (const o of OVER) $(o).hidden = o !== id; (document.activeElement as HTMLElement | null)?.blur(); sync(); }
function menu() { state = 'menu'; $('hud').hidden = true; $('hint').hidden = true; fit(); game = new Game(11); resize(); game.cam = 1; show('menu'); }
function sync() {
  $('records').textContent = save.best ? `Best score ${save.best}. ${save.home} duckling${save.home === 1 ? '' : 's'} brought home.` : '';
  for (const id of ['mute', 'mute2', 'mute3']) { $(id).textContent = id === 'mute' ? (isMuted() ? '🔇' : '🔊') : isMuted() ? '🔇 Sound off' : '🔊 Sound on'; $(id).setAttribute('aria-pressed', String(!isMuted())); }
  for (const id of ['music', 'music3']) { $(id).textContent = isMusicOn() ? '♪ Music on' : '♪ Music off'; $(id).setAttribute('aria-pressed', String(isMusicOn())); }
}
const click = (id: string, fn: () => void) => $(id).addEventListener('click', () => { unlock(); sfx('click'); fn(); });
click('play', start); click('how-btn', () => show('how')); click('how-close', menu);
click('pause', pause); click('resume', resume); click('restart', start); click('quit', menu);
click('again', start); click('end-menu', menu);
for (const id of ['mute', 'mute2', 'mute3']) click(id, () => { setMuted(!isMuted()); sync(); if (id === 'mute') $(id).blur(); });
for (const id of ['music', 'music3']) click(id, () => { setMusic(!isMusicOn()); sync(); });

const KEYS: Record<string, 'u' | 'd' | 'l' | 'r'> = { arrowup: 'u', w: 'u', ' ': 'u', arrowdown: 'd', s: 'd', arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r' };
addEventListener('keydown', e => {
  unlock(); const k = e.key.toLowerCase();
  if (state === 'play' && k in KEYS) { e.preventDefault(); if (!e.repeat) game.press(KEYS[k]); return; }
  if (e.repeat) return;
  if (k === 'enter' && document.activeElement === document.body) { if (!$('end').hidden) { e.preventDefault(); $('again').click(); } else if (!$('menu').hidden) { e.preventDefault(); $('play').click(); } }
  if (k === 'm') { setMuted(!isMuted()); sync(); }
  if (k === 'p' || k === 'escape') { if (state === 'play') pause(); else if (state === 'paused') resume(); else if (k === 'escape' && (state === 'menu' || !$('end').hidden)) menu(); }
});
// tap to hop up; swipe to hop any way
let from: { id: number; x: number; y: number; used: boolean } | null = null;
cv.addEventListener('pointerdown', e => { unlock(); from = { id: e.pointerId, x: e.clientX, y: e.clientY, used: false }; });
addEventListener('pointermove', e => {
  if (!from || from.used || e.pointerId !== from.id || state !== 'play') return;
  const dx = e.clientX - from.x, dy = e.clientY - from.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
  from.used = true; game.press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u');
});
addEventListener('pointerup', e => { if (from && e.pointerId === from.id) { if (!from.used && state === 'play') game.press('u'); from = null; } });
addEventListener('pointercancel', () => { from = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('blur', () => pause());   // clicking into another window pauses too
addEventListener('contextmenu', e => e.preventDefault());

menu(); requestAnimationFrame(frame);
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
(window as unknown as Record<string, unknown>).__cross = { get game() { return game; }, get state() { return state; }, start, save };
