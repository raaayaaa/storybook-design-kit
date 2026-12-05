// The way of a line around everything on the map: where the screens are now, moved or not. Shortest, with few turns.
import type { Box, Pt } from './layout';

const NEAR = 8; // a line stays this far from a screen
const TURN = 150; // a turn costs as much as this much line
const FOREIGN = 2; // through a stage the line has nothing to do with: this many times as long
const ROOMS = [44, 24]; // from a screen's side to a line beside it: where there is room, else close

/** The lines a path can run on, and which pieces of them are free. */
export type Grid = { xs: number[]; ys: number[]; solid: Box[]; noRow: Uint8Array; noCol: Uint8Array; rowIn: Int8Array; colIn: Int8Array };

const spread = (v: number[]) => {
  const out: number[] = [];
  for (const n of v.map(Math.round).sort((a, b) => a - b)) if (!out.length || n - out[out.length - 1]! >= 6) out.push(n);
  return out;
};

/** `solid`: what no line may cross. `screens`: the frames. `tiles`: the stages with the space `gap` between them. */
export const gridOf = (solid: Box[], screens: Box[], tiles: Box[], gap: number): Grid => {
  const hit = (x: number, y0: number, y1: number) => solid.some((o) => x > o.x - NEAR && x < o.x + o.w + NEAR && y0 < o.y + o.h && y1 > o.y);
  const beside = (b: Box, dir: 1 | -1) => {
    const at = (room: number) => (dir === 1 ? b.x + b.w + room : b.x - room);
    return at(ROOMS.find((r) => !hit(at(r), b.y, b.y + b.h)) ?? ROOMS[0]!);
  };
  const xs = spread([...screens.flatMap((b) => [beside(b, -1), beside(b, 1)]), ...tiles.flatMap((t) => [t.x - gap / 2, t.x + t.w + gap / 2])]);
  const ys = spread([...screens.flatMap((b) => [b.y - 52, b.y + b.h + 16]), ...tiles.flatMap((t) => [t.y - gap / 2, t.y + t.h + gap / 2])]);
  const W = xs.length, size = W * ys.length;
  const noRow = new Uint8Array(size), noCol = new Uint8Array(size), rowIn = new Int8Array(size).fill(-1), colIn = new Int8Array(size).fill(-1);
  // a piece goes from a point to the next one on its right (row) or under it (col)
  const mark = (b: Box, near: number, row: Uint8Array | Int8Array, col: Uint8Array | Int8Array, v: number) => {
    const x0 = b.x - near, x1 = b.x + b.w + near, y0 = b.y - near, y1 = b.y + b.h + near;
    for (let j = 0; j < ys.length; j++)
      for (let i = 0; i < W; i++) {
        if (ys[j]! > y0 && ys[j]! < y1 && i + 1 < W && xs[i]! < x1 && xs[i + 1]! > x0) row[j * W + i] = v;
        if (xs[i]! > x0 && xs[i]! < x1 && j + 1 < ys.length && ys[j]! < y1 && ys[j + 1]! > y0) col[j * W + i] = v;
      }
  };
  for (const b of solid) mark(b, NEAR, noRow, noCol, 1);
  tiles.forEach((t, i) => mark(t, 0, rowIn, colIn, i));
  return { xs, ys, solid, noRow, noCol, rowIn, colIn };
};

/** A screen's side a line can use: the side's x, the heights to try, and which way is out. */
export type Door = { x: number; ys: number[]; dir: 1 | -1; own: Box };

/** From one of `outs` to one of `ins`. `home`: the two stages it may run through. */
export const wayAround = (G: Grid, outs: Door[], ins: Door[], home: number[]): Pt[] | null => {
  const { xs, ys } = G, W = xs.length;
  const clear = (a: Pt, b: Pt, own: Box) =>
    !G.solid.some((o) => !(o.x === own.x && o.y === own.y && o.w === own.w) && Math.min(a.x, b.x) < o.x + o.w + NEAR && Math.max(a.x, b.x) > o.x - NEAR && Math.min(a.y, b.y) < o.y + o.h + NEAR && Math.max(a.y, b.y) > o.y - NEAR);
  // from a side: out to one of the nearest column lines, then up or down to the nearest row line
  const tips = (d: Door) =>
    d.ys.flatMap((y, nth) => {
      const first = d.dir === 1 ? xs.findIndex((x) => x >= d.x + 20) : xs.findLastIndex((x) => x <= d.x - 20);
      const under = ys.findIndex((v) => v >= y);
      return (first < 0 ? [] : [0, 1, 2]).flatMap((k) => {
        const i = first + k * d.dir, x = xs[i];
        if (x == null || !clear({ x: d.x, y }, { x, y }, d.own)) return [];
        return [under, under < 0 ? ys.length - 1 : under - 1].flatMap((j) => {
          if (j < 0 || !clear({ x, y }, { x, y: ys[j]! }, d.own)) return [];
          return [{ at: j * W + i, pts: [{ x: d.x, y }, { x, y }], cost: Math.abs(x - d.x) + Math.abs(ys[j]! - y) + TURN + nth * 20 }];
        });
      });
    });
  const goals = new Map<number, { pts: Pt[]; cost: number }>();
  for (const t of ins.flatMap(tips)) if (t.cost < (goals.get(t.at)?.cost ?? Infinity)) goals.set(t.at, t);
  if (!goals.size) return null;
  const aim = ins[0]!.own;
  const left = (p: number) => {
    const x = xs[p % W]!, y = ys[Math.floor(p / W)]!;
    return Math.max(aim.x - x, 0, x - aim.x - aim.w) + Math.max(aim.y - y, 0, y - aim.y - aim.h);
  };
  // a heap of [estimate, cost, spot * 2 + flat, the way here]
  type Step = { f: number; g: number; s: number; from?: Step; pts?: Pt[] };
  const heap: Step[] = [];
  const push = (x: Step) => {
    let i = heap.push(x) - 1;
    while (i && heap[(i - 1) >> 1]!.f > x.f) (heap[i] = heap[(i - 1) >> 1]!), (i = (i - 1) >> 1);
    heap[i] = x;
  };
  const pop = () => {
    const top = heap[0]!, x = heap.pop()!;
    if (heap.length) {
      let i = 0;
      for (let c = 1; c < heap.length; c = 2 * i + 1) {
        if (c + 1 < heap.length && heap[c + 1]!.f < heap[c]!.f) c++;
        if (heap[c]!.f >= x.f) break;
        heap[i] = heap[c]!;
        i = c;
      }
      heap[i] = x;
    }
    return top;
  };
  for (const t of outs.flatMap(tips)) push({ f: t.cost + left(t.at), g: t.cost, s: t.at * 2, pts: t.pts });
  const done = new Uint8Array(W * ys.length * 2);
  let end: { step: Step; pts: Pt[]; cost: number } | null = null;
  while (heap.length) {
    const c = pop();
    if (end && c.f >= end.cost) break;
    if (done[c.s]) continue;
    done[c.s] = 1;
    const p = c.s >> 1, flat = c.s & 1, goal = goals.get(p);
    if (goal) {
      const cost = c.g + goal.cost + (flat ? TURN : 0);
      if (!end || cost < end.cost) end = { step: c, pts: goal.pts, cost };
    }
    const i = p % W, j = Math.floor(p / W);
    const go = (q: number, piece: number, isFlat: 0 | 1, len: number) => {
      if ((isFlat ? G.noRow : G.noCol)[piece] || done[q * 2 + isFlat]) return;
      const tile = (isFlat ? G.rowIn : G.colIn)[piece]!;
      const g = c.g + len * (tile >= 0 && !home.includes(tile) ? FOREIGN : 1) + (isFlat === flat ? 0 : TURN);
      push({ f: g + left(q), g, s: q * 2 + isFlat, from: c });
    };
    if (i + 1 < W) go(p + 1, p, 1, xs[i + 1]! - xs[i]!);
    if (i) go(p - 1, p - 1, 1, xs[i]! - xs[i - 1]!);
    if (j + 1 < ys.length) go(p + W, p, 0, ys[j + 1]! - ys[j]!);
    if (j) go(p - W, p - W, 0, ys[j]! - ys[j - 1]!);
  }
  if (!end) return null;
  const mid: Pt[] = [];
  let first = end.step;
  for (let s: Step | undefined = end.step; s; s = s.from) {
    mid.unshift({ x: xs[(s.s >> 1) % W]!, y: ys[Math.floor((s.s >> 1) / W)]! });
    first = s;
  }
  return [...first.pts!, ...mid, ...[...end.pts].reverse()].map((p) => ({ ...p }));
};
