// The stages as tiles: each one keeps its inside and is placed beside or under the ones before it, near the ones it
// shares lines with.
import type { Box, Pt } from './layout';

/** The space between two tiles: more when many lines run in it. */
export const TILE_GAP = 110;
export const gapFor = (lines: number) => TILE_GAP + 4 * Math.min(50, Math.max(0, lines - 10));
const WIDE = 1.7; // the whole map's shape: a screen's
const KEEP = 30; // the best starts that are tried further
type Size = { w: number; h: number };

const apart = (a: Box, b: Box, gap: number) => a.x >= b.x + b.w + gap || b.x >= a.x + a.w + gap || a.y >= b.y + b.h + gap || b.y >= a.y + a.h + gap;

/** Where each tile goes, in reading order. `shared`: how many lines two tiles share. */
export const pack = (sizes: Size[], shared: (a: number, b: number) => number, gap = TILE_GAP): Pt[] => {
  type Try = { put: Box[]; far: number; score: number };
  let best: Try[] = [{ put: [], far: 0, score: 0 }];
  sizes.forEach((s, i) => {
    const next: Try[] = [];
    for (const t of best) {
      const xs = new Set([0, ...t.put.flatMap((p) => [p.x, p.x + p.w + gap])]);
      const ys = new Set([0, ...t.put.flatMap((p) => [p.y, p.y + p.h + gap])]);
      for (const x of xs)
        for (const y of ys) {
          const b = { x, y, ...s };
          // never left of one beside it or right above one before it, and no hole above it
          if (t.put.some((p) => !apart(b, p, gap) || (y + s.h <= p.y && x < p.x + p.w) || (x < p.x && y < p.y + p.h))) continue;
          if (y && !t.put.some((p) => p.y + p.h + gap === y && p.x < x + s.w && x < p.x + p.w)) continue;
          const far = t.put.reduce((sum, p, k) => sum + (shared(i, k) + (k === i - 1 ? 2 : 0)) * (Math.abs(x + s.w / 2 - p.x - p.w / 2) + Math.abs(y + s.h / 2 - p.y - p.h / 2)), t.far);
          const put = [...t.put, b];
          const w = Math.max(...put.map((p) => p.x + p.w)), h = Math.max(...put.map((p) => p.y + p.h));
          const empty = w * h - put.reduce((sum, p) => sum + p.w * p.h, 0);
          next.push({ put, far, score: far * 0.2 + Math.max(w / WIDE, h) * 9 + (w / WIDE + h) + empty / 900 });
        }
    }
    best = next.sort((a, b) => a.score - b.score).slice(0, KEEP);
  });
  return best[0]!.put;
};

/**
 * Tiles that grew push the ones beside them away, so the space between them stays. Returns how far each one moves.
 * `was`: before they grew. Two that were closer than that, or on each other, were put there by hand: they keep what they had.
 */
export const makeRoom = (was: Box[], now: Box[], gap = TILE_GAP): Pt[] => {
  const by: Pt[] = now.map(() => ({ x: 0, y: 0 }));
  const axes = [['x', 'w'], ['y', 'h']] as const;
  for (let round = 0; round < 60; round++) {
    let calm = true;
    for (let i = 0; i < now.length; i++)
      for (let j = 0; j < now.length; j++) {
        if (i === j) continue;
        // how far j must go, on the side where it was beside or under i; the shorter way wins
        const ways = axes.flatMap(([p, size]) => {
          const space = was[j]![p] - was[i]![p] - was[i]![size];
          if (space < 0) return [];
          const left = now[j]![p] + by[j]![p];
          return [{ p, left, short: now[i]![p] + by[i]![p] + now[i]![size] + Math.min(space, gap) - left }];
        });
        if (!ways.length || ways.some((w) => w.short < 0.5)) continue;
        const other = axes.every(([p, size]) => now[i]![p] + by[i]![p] < now[j]![p] + by[j]![p] + now[j]![size] + gap && now[j]![p] + by[j]![p] < now[i]![p] + by[i]![p] + now[i]![size] + gap);
        if (!other) continue;
        const { p, left, short } = ways.reduce((a, b) => (b.short < a.short ? b : a));
        // grown towards i: i gives way; the rest: j does
        const back = Math.min(short, Math.max(0, was[j]![p] - left));
        by[i]![p] -= back;
        by[j]![p] += short - back;
        calm = false;
      }
    if (calm) break;
  }
  return by;
};
