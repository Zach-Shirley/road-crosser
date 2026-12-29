import { describe, expect, it } from 'vitest';
import { BRIDGE, COLS, Game, POND_EVERY, SPAN, bankPoints } from '../src/engine';
import { hop } from './bot';

const DT = 1 / 60;
const settle = (g: Game, n = 12) => { for (let i = 0; i < n; i++) g.step(DT); };
/** an empty, safe version of a game: every row is plain grass */
function meadow() { const g = new Game(5); for (let r = -4; r < 60; r++) { const L = g.lane(r); if (r % POND_EVERY || r <= 0) L.kind = 'grass'; L.items = []; L.bush.clear(); L.chick = -1; if (L.bridge >= 0) L.bridge = 0; } return g; }

describe('the way up', () => {
  it('bushes never close off the path', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const g = new Game(seed); let reach = new Set([4]);
      for (let row = 0; row < 300; row++) {
        const L = g.lane(row);
        const next = new Set([...reach].filter(c => !L.bush.has(c)));
        for (let k = 0; k < COLS; k++) for (const c of [...next]) for (const d of [-1, 1]) { const q = c + d; if (q >= 0 && q < COLS && !L.bush.has(q)) next.add(q); }
        if (!next.size) throw new Error(`seed ${seed} row ${row}`);
        reach = next;
      }
    }
  }, 30000);
  it('traffic never overlaps and always leaves gaps a duck can use', () => {
    const g = new Game(9);
    for (let row = 2; row < 400; row++) {
      const L = g.lane(row); if (!L.items.length) continue;
      const s = [...L.items].sort((a, b) => a.off % SPAN - b.off % SPAN);
      for (let i = 0; i < s.length; i++) { const a = s[i], b = s[(i + 1) % s.length]; let gap = (b.off - b.len / 2) - (a.off + a.len / 2); while (gap < -0.001) gap += SPAN; if (gap < 2) throw new Error(`row ${row} ${L.kind} gap ${gap}`); }
    }
  });
  it('a pond comes every 15 rows', () => { const g = new Game(2); for (let k = 1; k < 12; k++) expect(g.lane(k * POND_EVERY).kind).toBe('pond'); });
});
describe('ducklings', () => {
  it('follow in a line, one hop behind each other', () => {
    const g = meadow(); g.lane(1).chick = 4; g.lane(2).chick = 4;
    for (const d of ['u', 'u', 'u', 'r', 'u'] as const) { g.press(d); settle(g); }
    expect(g.line.length).toBe(2); expect([g.duck.row, g.duck.x]).toEqual([4, 5]);
    expect([g.line[0].row, g.line[0].x]).toEqual([3, 5]); expect([g.line[1].row, g.line[1].x]).toEqual([3, 4]);
  });
  it('a vehicle that hits the line takes that duckling and the ones behind it', () => {
    const g = meadow(); for (const r of [1, 2, 3]) g.lane(r).chick = 4;
    for (let i = 0; i < 6; i++) { g.press('u'); settle(g); }
    expect(g.line.length).toBe(3);
    const L = g.lane(g.line[1].row); L.kind = 'road'; L.speed = 0; L.items = [{ off: 4 + (SPAN - COLS) / 2, len: 1.5, tint: 0 }];
    g.drain(); settle(g, 2); expect(g.line.length).toBe(1); expect(g.over).toBe(false);
    expect(g.drain().find(e => e.type === 'lost')).toMatchObject({ birds: { length: 2 } });
  });
  it('a pond banks the line, and longer lines pay more', () => {
    const g = meadow(); for (const r of [1, 2, 3]) g.lane(r).chick = 4;
    for (let i = 0; i < POND_EVERY; i++) { g.press('u'); settle(g); }
    expect(g.line.length).toBe(0); expect(g.banked).toBe(3); expect(g.score).toBe(POND_EVERY + bankPoints(3));
    expect(bankPoints(4)).toBeGreaterThan(2 * bankPoints(2));
  });
});
describe('the bridge', () => {
  it('is part of every pond, leaves water beside it, and the row before is clear', () => {
    const g = new Game(3), at = new Set<number>();
    for (let k = 1; k < 30; k++) { const L = g.lane(k * POND_EVERY); expect(L.bridge).toBeGreaterThanOrEqual(0); expect(L.bridge + BRIDGE).toBeLessThanOrEqual(COLS); at.add(L.bridge); const b = g.lane(k * POND_EVERY - 1).bush; for (let c = 0; c < COLS; c++) expect(b.has(c)).toBe(false); }
    expect(at.size).toBeGreaterThan(3); expect(g.lane(POND_EVERY + 1).bridge).toBe(-1);
  });
  it('keeps the line, which then pays more at the next pond', () => {
    const g = meadow(); for (const r of [1, 2, 17]) g.lane(r).chick = r === 17 ? 1 : 4;
    for (let i = 0; i < POND_EVERY - 1; i++) { g.press('u'); settle(g); }
    for (let i = 0; i < 3; i++) { g.press('l'); settle(g); }
    g.drain(); g.press('u'); settle(g); expect(g.line.length).toBe(2); expect(g.bonus).toBe(0); expect(g.drain().find(e => e.type === 'keep')).toMatchObject({ n: 2 });
    g.press('u'); settle(g); g.press('u'); settle(g); expect(g.line.length).toBe(3);
    for (let i = 0; i < 4; i++) { g.press('r'); settle(g); } for (let i = 0; i < 13; i++) { g.press('u'); settle(g); }
    expect(g.duck.row).toBe(30); expect(g.bonus).toBe(bankPoints(3));
  });
  it('stepping off the bridge into the water banks the line', () => {
    const g = meadow(); g.lane(1).chick = 4; for (let i = 0; i < POND_EVERY - 1; i++) { g.press('u'); settle(g); }
    g.press('l'); settle(g); g.press('l'); settle(g); g.press('u'); settle(g); expect(g.line.length).toBe(1); g.press('r'); settle(g); expect(g.banked).toBe(1);
  });
});
describe('danger', () => {
  it('a car hits the duck, and waiting too long brings the fox', () => {
    const g = meadow(); const L = g.lane(1); L.kind = 'road'; L.items = [{ off: 4 + (SPAN - COLS) / 2, len: 2, tint: 0 }]; L.speed = 0;
    g.press('u'); settle(g); expect(g.over).toBe(true);
    const f = meadow(); f.press('u'); for (let i = 0; i < 60 * 40 && !f.over; i++) f.step(DT);
    expect(f.drain().find(e => e.type === 'over')).toMatchObject({ why: 'fox' });
  });
  it('lights flash for a good second before every train', () => {
    const g = new Game(4); let row = 20; while (g.lane(row).kind !== 'rail') row++;
    const L = g.lane(row); let warned = 0;
    for (let t = 0; t < 40; t += 0.02) { const q = g.train(L, t); if (q.x !== null) { if (t > 8 && warned) expect(warned).toBeGreaterThan(1); warned = 0; } else if (q.warn) warned += 0.02; }
  });
  it('a careful bot gets a good way up', () => {
    let sum = 0; for (let s = 1; s <= 10; s++) { const g = new Game(s); for (let t = 0; t < 240 && !g.over; t += DT) { hop(g); g.step(DT); } sum += g.best; }
    expect(sum / 10).toBeGreaterThan(25);
  }, 60000);
});
