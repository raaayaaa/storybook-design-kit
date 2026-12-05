// More lines, more space: which spaces between the screens are too full, and by how much.
import type { Box, MapLayout, MapNode } from './layout';

/** Extra space before a frame (its id): `x` at its left, `y` above it. And each line's colour. */
export type Extras = { x: Map<string, number>; y: Map<string, number>; colour: Map<string, number> };

type Stretch = { line: string; at: number; lo: number; hi: number };

/** The most lines next to each other at one spot. */
const busiest = (all: Stretch[]) => {
  let most = 0;
  for (const s of all) most = Math.max(most, new Set(all.filter((o) => o.lo <= s.lo && o.hi > s.lo).map((o) => o.line)).size);
  return most;
};

/** `lane`: the space a line needs beside another. `edge`: the space one line needs, left and right of it, and above and under it. */
export const crowded = (L: MapLayout, stageOf: (id: string) => number, lane: number, edge: { x: number; y: number }, into: Extras): boolean => {
  const up: Stretch[] = [], flat: Stretch[] = [];
  for (const l of L.lines)
    if (l.level !== 'everywhere')
      l.P.forEach((p, i) => {
        const q = l.P[i - 1];
        if (!q) return;
        if (Math.abs(p.x - q.x) < 0.5) up.push({ line: l.id, at: p.x, lo: Math.min(p.y, q.y), hi: Math.max(p.y, q.y) });
        else flat.push({ line: l.id, at: p.y, lo: Math.min(p.x, q.x), hi: Math.max(p.x, q.x) });
      });
  const nodes = [...L.nodes.values()];
  let more = false;
  const look = (n: MapNode, p: 'x' | 'y', lines: Stretch[], need: number, to: Map<string, number>) => {
    const size = p === 'x' ? 'w' : 'h', o = p === 'x' ? 'y' : 'x', across = p === 'x' ? 'h' : 'w';
    const beside = (m: Box) => m[p] + m[size] <= n[p] && m[o] < n[o] + n[across] && m[o] + m[across] > n[o];
    const ends = nodes.filter((m) => stageOf(m.id) === stageOf(n.id) && beside(m)).map((m) => m[p] + m[size]);
    if (!ends.length) return;
    const from = Math.max(...ends);
    const count = busiest(lines.filter((s) => s.at > from && s.at < n[p] && s.lo < n[o] + n[across] && s.hi > n[o]));
    const short = count ? need + (count - 1) * lane - (n[p] - from) : 0;
    if (short < 1) return;
    to.set(n.id, (to.get(n.id) ?? 0) + Math.ceil(short));
    more = true;
  };
  for (const n of nodes) {
    look(n, 'x', up, edge.x, into.x);
    look(n, 'y', flat, edge.y, into.y);
  }
  return more;
};

/** Opens the spaces: all that comes after one in its stage moves along, so rows and columns stay in line. */
export const spread = (frames: MapNode[], extras: Extras): ((x: number) => number) => {
  const cuts = (p: 'x' | 'y') => {
    const at = new Map<number, number>();
    for (const n of frames) if (extras[p].has(n.id)) at.set(Math.round(n[p]), Math.max(at.get(Math.round(n[p])) ?? 0, extras[p].get(n.id)!));
    return (v: number) => [...at].reduce((sum, [from, extra]) => sum + (Math.round(v) >= from ? extra : 0), 0);
  };
  const right = cuts('x'), down = cuts('y');
  for (const n of frames) {
    const x = right(n.x), y = down(n.y);
    n.x += x;
    n.y += y;
  }
  return right;
};
