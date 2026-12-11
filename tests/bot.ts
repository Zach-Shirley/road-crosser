import { COLS, type Game } from '../src/engine';
/** A simple player: hops on when the next row is clear for long enough, and steps aside when it is not. */
export function hop(g: Game) {
  const b = g.duck; if (b.h < 1 || g.over) return;
  const clear = (row: number, x: number, from: number, to: number) => { const L = g.lane(row); for (let t = from; t <= to; t += 0.04) { const drift = L.kind === 'canal' ? L.dir * L.flow * t : 0; if (g.hit(row, x + drift, 0.4, g.t + t)) return false; } return true; };
  const can = (row: number, x: number) => x >= 0 && x <= COLS - 1 && !g.lane(row).bush.has(Math.round(x));
  const x = b.x;
  if (can(b.row + 1, x) && clear(b.row + 1, x, 0.05, 0.6)) return g.press('u');
  const stay = clear(b.row, x, 0, 0.5);
  if (!stay || !can(b.row + 1, x)) for (const [d, dx] of (x < 4 ? [['r', 1], ['l', -1]] : [['l', -1], ['r', 1]]) as ['l' | 'r', number][]) if (can(b.row, x + dx) && clear(b.row, x + dx, 0.03, 0.4) && (!stay || can(b.row + 1, x + dx))) return g.press(d);
  if (!stay && can(b.row - 1, x) && clear(b.row - 1, x, 0.05, 0.4)) return g.press('d');
  if (stay && !can(b.row + 1, x)) return g.press(x < 4 ? 'r' : 'l');
}
