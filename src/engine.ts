// Road Crosser rules: a mother duck hops up an endless run of roads, cycle paths, railways and canals.
// Ducklings she finds follow in a line behind her. Anything that hits the line scares off that duckling
// and every one behind it. Reaching a pond banks the line, and a longer line is worth far more.

export const SPAN = 24;   // traffic loops over this many cells, centred on the ones you can stand on
export let COLS = 9, EDGE = (SPAN - COLS) / 2;
/** 9 columns on an upright screen, 13 on a wide one. Set it before making a Game. */
export function setCols(n: 9 | 13) { COLS = n; EDGE = (SPAN - n) / 2; }
export type LaneKind = 'grass' | 'road' | 'bike' | 'rail' | 'canal' | 'pond';
export interface Item { off: number; len: number; tint: number }
export interface Lane { row: number; kind: LaneKind; dir: 1 | -1; speed: number; flow: number; items: Item[]; bush: Set<number>; chick: number; period: number; phase: number; seen: boolean; bridge: number }   // bridge: first column of the footbridge over a pond, or -1
export interface Bird { row: number; x: number; fr: number; fx: number; h: number; face: -1 | 1 }
export type Event =
  | { type: 'hop' } | { type: 'bump' } | { type: 'chick'; x: number; row: number; n: number } | { type: 'lost'; birds: Bird[] }
  | { type: 'bank'; n: number; points: number; row: number } | { type: 'pond' } | { type: 'keep'; n: number } | { type: 'train'; row: number } | { type: 'over'; why: 'hit' | 'fox'; kind: LaneKind };
export const POND_EVERY = 15;
export const BRIDGE = 3;   // columns wide
export const HOP = 0.13;
export const bankPoints = (n: number) => 5 * n * (n + 1) / 2;

export function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const mod = (a: number, n: number) => ((a % n) + n) % n;
export const spot = (b: Bird) => ({ x: b.fx + (b.x - b.fx) * b.h, row: b.fr + (b.row - b.fr) * b.h });

export class Game {
  t = 0; duck: Bird = { row: 0, x: (COLS - 1) / 2, fr: 0, fx: (COLS - 1) / 2, h: 1, face: 1 }; line: Bird[] = [];
  best = 0; bonus = 0; banked = 0; cam = -4.5; view = 19; started = false; over = false;
  events: Event[] = [];
  private lanes = new Map<number, Lane>(); private made = -12; private r: () => number; private open = (COLS - 1) / 2; private left = 3; private kind: LaneKind = 'grass'; private was: LaneKind = 'grass';
  private want: 'u' | 'd' | 'l' | 'r' | null = null;

  constructor(seed = (Math.random() * 1e9) | 0) { this.r = rng(seed); this.lane(30); }
  get score() { return this.best + this.bonus; }
  get pondsSeen() { return Math.floor(Math.max(0, this.duck.row) / POND_EVERY); }
  drain() { const e = this.events; this.events = []; return e; }

  lane(row: number): Lane { while (this.made <= row) this.make(this.made++); return this.lanes.get(row) ?? this.lanes.get(-12)!; }
  private make(row: number) {
    const r = this.r, hard = Math.min(1, Math.max(0, row) / 130);
    let kind: LaneKind = 'grass';
    if (row >= 2) {
      const toPond = POND_EVERY - (row % POND_EVERY);
      if (row % POND_EVERY === 0) { kind = 'pond'; this.left = 1; this.kind = 'grass'; }
      else if (toPond === 1 || row % POND_EVERY === 1) { kind = 'grass'; this.left = 0; this.kind = 'grass'; }
      else {
        if (this.left <= 0) {
          if (this.kind !== 'grass') { this.kind = 'grass'; this.left = r() < 0.3 ? 2 : 1; }
          else {
            const pool: LaneKind[] = row < 9 ? ['road'] : row < 18 ? ['road', 'road', 'canal'] : ['road', 'road', 'canal', 'bike', 'rail'];
            let k = pool[Math.floor(r() * pool.length)]; if (k === this.was && k !== 'road') k = 'road';
            this.kind = this.was = k;
            this.left = k === 'road' ? 1 + Math.floor(r() * (2 + 3 * hard)) : k === 'canal' ? 1 + Math.floor(r() * (1.6 + hard)) : 1 + Math.floor(r() * (1 + hard));
          }
        }
        kind = this.kind; this.left--;
      }
    }
    const L: Lane = { row, kind, dir: r() < 0.5 ? 1 : -1, speed: 0, flow: 0, items: [], bush: new Set(), chick: -1, period: 0, phase: r() * 10, seen: false, bridge: -1 };
    const fill = (n: number, len: () => number, gap: number) => {   // n things around the loop, at least `gap` apart
      const ls = Array.from({ length: n }, len); let spare = SPAN - ls.reduce((a, b) => a + b, 0) - n * gap, x = r() * SPAN;
      for (let i = 0; i < n; i++) { const extra = i === n - 1 ? 0 : r() * spare * 0.6; spare -= extra; L.items.push({ off: x, len: ls[i], tint: Math.floor(r() * 6) }); x += ls[i] + gap + extra; }
    };
    if (kind === 'road') { L.speed = 1.5 + 1.3 * hard + r() * (1.1 + hard); const fast = L.speed > 3; fill(fast ? 3 : 3 + Math.floor(r() * 1.6 + hard), () => (r() < 0.22 ? 2.6 : 1.5), 2.4 + L.speed * 0.25); }
    else if (kind === 'bike') { L.speed = 3 + 1.4 * hard + r(); fill(4, () => 0.8, 3); }
    else if (kind === 'canal') { L.flow = 0.5 + 0.5 * hard + r() * 0.4; L.speed = L.flow + 1 + r(); fill(3, () => 2, 4); }
    else if (kind === 'rail') { L.period = 6.5 - 1.5 * hard + r() * 2; }
    else if (kind === 'grass') {
      // an open column wanders up the screen; bushes never stand on it or where it came from
      const prev = this.open; this.open = Math.max(0, Math.min(COLS - 1, prev + Math.floor(r() * 3) - 1));
      if (row < -1) for (let c = -8; c < COLS + 8; c++) { if (r() < 0.45) L.bush.add(c); }
      else { const n = row < 2 ? 1 : Math.floor(r() * 3.4 * COLS / 9); for (let i = 0; i < n; i++) { const c = Math.floor(r() * COLS); if (c !== prev && c !== this.open && !(row < 2 && Math.abs(c - (COLS - 1) / 2) < 2)) L.bush.add(c); } }
      for (let c = 1; c < 9; c++) for (const q of [-c, COLS - 1 + c]) if (r() < 0.4) L.bush.add(q);
      if (row > 1 && r() < (row < 8 ? 0.95 : 0.7)) { const c = Math.floor(r() * COLS); if (!L.bush.has(c)) L.chick = c; }
    }
    // every pond has a footbridge beside the water, and nothing blocks the way to either
    if (kind === 'pond') L.bridge = Math.floor(((row * 7919) % 97) / 97 * (COLS - BRIDGE + 1));
    if (row > 0 && row % POND_EVERY === POND_EVERY - 1) for (let c = 0; c < COLS; c++) L.bush.delete(c);
    this.lanes.set(row, L);
  }
  onBridge(L: Lane, x: number) { return L.bridge >= 0 && x > L.bridge - 0.6 && x < L.bridge + BRIDGE - 0.4; }
  /** where the left end of a vehicle is right now */
  itemX(L: Lane, it: Item) { return mod(it.off + L.dir * L.speed * this.t, SPAN) - EDGE - it.len / 2; }
  /** trains: -1 nothing, 0..1 lights flashing, or the x of the train's centre */
  train(L: Lane, t = this.t): { warn: boolean; x: number | null } {
    const c = mod(t + L.phase, L.period), pass = 1.5;
    if (c < pass) return { warn: true, x: L.dir * (-26 + c * (60 / pass)) + (COLS - 1) / 2 };
    return { warn: c > L.period - 1.5, x: null };
  }
  static TRAIN = 13;
  /** would something standing at (row, x) be hit at time t? */
  hit(row: number, x: number, half: number, t = this.t) {
    const L = this.lane(row);
    if (L.kind === 'rail') { const q = this.train(L, t); return q.x !== null && Math.abs(q.x - x) < Game.TRAIN / 2 + half; }
    for (const it of L.items) {
      const left = mod(it.off + L.dir * L.speed * t, SPAN) - EDGE - it.len / 2;
      if (x + half > left + 0.1 && x - half < left + it.len - 0.1) return true;
    }
    return false;
  }

  /** rows kept below the duck: more behind a long line, so you can see the ducklings at the back */
  get lead() { return Math.max(4.5, Math.min(this.line.length + 0.8, this.view * 0.5, 9)); }
  press(d: 'u' | 'd' | 'l' | 'r') { if (!this.over) this.want = d; }
  private tryHop() {
    const d = this.want; if (!d || this.duck.h < 0.75) return;
    this.want = null;
    const b = this.duck, row = b.row + (d === 'u' ? 1 : d === 'd' ? -1 : 0);
    const wet = (k: LaneKind) => k === 'canal';
    let x = b.x + (d === 'l' ? -1 : d === 'r' ? 1 : 0);
    if (!wet(this.lane(row).kind)) x = Math.round(x);
    x = Math.max(0, Math.min(COLS - 1, x));
    if (d === 'l') b.face = -1; else if (d === 'r') b.face = 1;
    if ((row === b.row && Math.abs(x - b.x) < 0.2) || row < -4 || this.lane(row).bush.has(Math.round(x))) { this.events.push({ type: 'bump' }); return; }
    this.started = true;
    let pr = b.row, px = b.x;
    this.go(b, row, x);
    for (const c of this.line) { const or = c.row, ox = c.x; if (px !== c.x) c.face = px < c.x ? -1 : 1; this.go(c, pr, px); pr = or; px = ox; }
    this.events.push({ type: 'hop' });
  }
  private go(b: Bird, row: number, x: number) { const s = spot(b); b.fr = s.row; b.fx = s.x; b.row = row; b.x = x; b.h = 0; }

  step(dt: number) {
    this.t += dt;
    if (this.over) return;
    this.tryHop();
    const b = this.duck;
    for (const q of [b, ...this.line]) {
      const landing = q.h < 1; q.h = Math.min(1, q.h + dt / HOP);
      const L = this.lane(q.row);
      if (q.h >= 1 && L.kind === 'canal') { q.x = Math.max(0, Math.min(COLS - 1, q.x + L.dir * L.flow * dt)); q.fx = q.x; q.fr = q.row; }
      if (q === b && landing && q.h >= 1) this.land(L);
    }
    // the view creeps up after the first hop, and the fox is never far below it
    const creep = this.started ? 0.22 + 0.38 * Math.min(1, Math.max(0, b.row) / 120) : 0;
    this.cam = Math.max(this.cam + creep * dt, this.cam + (spot(b).row - this.lead - this.cam) * Math.min(1, dt * 4));
    if (b.row < this.cam - 0.4) { this.over = true; this.events.push({ type: 'over', why: 'fox', kind: 'grass' }); return; }
    const on = (q: Bird) => (q.h >= 0.5 ? q.row : Math.round(q.fr));
    // a duckling below the bottom of the screen can't be hit, since you couldn't see it coming
    const i = this.line.findIndex(c => spot(c).row > this.cam - 0.3 && this.hit(on(c), spot(c).x, 0.2));
    if (i >= 0) this.events.push({ type: 'lost', birds: this.line.splice(i) });
    if (this.hit(on(b), spot(b).x, 0.28)) { this.over = true; this.events.push({ type: 'over', why: 'hit', kind: this.lane(on(b)).kind }); }
    for (let r = b.row; r < b.row + 9; r++) { const L = this.lane(r); if (L.kind === 'rail') { const w = this.train(L).warn; if (w && !L.seen) this.events.push({ type: 'train', row: r }); L.seen = w; } }
  }
  private land(L: Lane) {
    const b = this.duck; this.best = Math.max(this.best, b.row);
    if (L.chick >= 0 && L.chick === Math.round(b.x)) {
      const tail = this.line[this.line.length - 1] ?? b;
      this.line.push({ row: tail.row, x: tail.x, fr: L.row, fx: L.chick, h: 0, face: 1 });
      L.chick = -1; this.events.push({ type: 'chick', x: b.x, row: b.row, n: this.line.length });
    }
    if (L.kind === 'pond' && this.onBridge(L, b.x)) {      // over the bridge: the line stays with you
      if (this.line.length) this.events.push({ type: 'keep', n: this.line.length });
    } else if (L.kind === 'pond') {
      if (this.line.length) {
        const n = this.line.length, points = bankPoints(n); this.bonus += points; this.banked += n; this.line = [];
        this.events.push({ type: 'bank', n, points, row: b.row });
      } else if (!L.seen) this.events.push({ type: 'pond' });
      L.seen = true;
    }
  }
}
