// After all lines have their way: each one once more, with the others in place. Few turns, never on another line, and room around
// every start and arrow. A change stays only when it makes the line better.
import type { Box, MapLine, MapLayout, MapNode, Pt } from './layout';

const NEAR = 7; // never this close to a screen
const SIDE = 22; // better this far from one
const APART = 14; // lines next to each other at least this far apart
const END = 34; // no other line crosses this close to a screen's side, where starts and arrows are
const COST = { turn: 45, on: 160, close: 50, end: 120, side: 15, cross: 4, length: 0.03 };
const ROUNDS = 2;

type Stretch = { up: boolean; at: number; lo: number; hi: number };
const stretches = (P: Pt[]): Stretch[] =>
  P.slice(1).map((q, i) => {
    const p = P[i]!, up = Math.abs(p.x - q.x) < 0.5;
    return up ? { up, at: p.x, lo: Math.min(p.y, q.y), hi: Math.max(p.y, q.y) } : { up, at: p.y, lo: Math.min(p.x, q.x), hi: Math.max(p.x, q.x) };
  });
type End = Pt & { out: number };
const endsOf = (P: Pt[]): End[] => [[P[0]!, P[1]!], [P[P.length - 1]!, P[P.length - 2]!]].map(([p, q]) => ({ ...p!, out: Math.sign(q!.x - p!.x) }));
const inEnd = (at: number, x: number, out: number) => (at - x) * out > -12 && (at - x) * out < END;
const STEPS = [1, 2, 3, 4, 6, 8, 10].flatMap((k) => [k * 8, -k * 8]);

export const tidy = (L: MapLayout, lines: MapLine[], solid: (Box & { id?: string })[], range: (n: MapNode) => [number, number], simplify: (P: Pt[]) => Pt[]) => {
  // all stretches and ends, by direction: [at, lo, hi, line] and [x, y, out, line]
  const ups: number[][] = [], flats: number[][] = [], ends: number[][] = [];
  const add = (P: Pt[], n: number) => {
    for (const s of stretches(P)) (s.up ? ups : flats).push([s.at, s.lo, s.hi, n]);
    for (const e of endsOf(P)) ends.push([e.x, e.y, e.out, n]);
  };
  const drop = (n: number) => [ups, flats, ends].forEach((list) => list.splice(0, list.length, ...list.filter((x) => x[3] !== n)));
  lines.forEach((l, n) => add(l.P, n));
  const stretchCost = (s: Stretch, own: string, last: string, n: number): number => {
    let sum = 0;
    for (const o of solid) {
      const a = s.up ? o.x : o.y, b = a + (s.up ? o.w : o.h), c = s.up ? o.y : o.x, d = c + (s.up ? o.h : o.w);
      if (s.at <= a - SIDE || s.at >= b + SIDE || s.lo >= d + NEAR || s.hi <= c - NEAR || (!s.up && (o.id === own || o.id === last))) continue;
      if (s.at > a - NEAR && s.at < b + NEAR) return Infinity;
      if (s.up) sum += COST.side;
    }
    // also end to end: they would look like one line
    for (const t of s.up ? ups : flats) {
      const gap = Math.abs(s.at - t[0]!);
      if (gap < APART && s.lo < t[2]! + 12 && s.hi > t[1]! - 12 && t[3] !== n) sum += gap < 8 ? COST.on : COST.close;
    }
    for (const t of s.up ? flats : ups) if (t[0]! > s.lo && t[0]! < s.hi && s.at > t[1]! && s.at < t[2]! && t[3] !== n) sum += COST.cross;
    if (s.up) for (const e of ends) if (e[1]! > s.lo && e[1]! < s.hi && e[3] !== n && inEnd(s.at, e[0]!, e[2]!)) sum += COST.end;
    return sum;
  };
  const wrong = new Array<boolean>(lines.length).fill(true);
  for (let round = 0; round < ROUNDS; round++)
    lines.forEach((l, n) => {
      if (!wrong[n]) return;
      const known = new Map<string, number>();
      const cost = (P: Pt[], best: number): number => {
        const S = stretches(P), base = (P.length - 2) * COST.turn + S.reduce((sum, s) => sum + s.hi - s.lo, 0) * COST.length;
        let sum = base;
        for (let i = 0; i < S.length && sum < best; i++) {
          const s = S[i]!, own = i === 0 ? l.from : '', last = i === S.length - 1 ? l.target : '';
          const key = `${s.up}|${s.at}|${s.lo}|${s.hi}|${own}|${last}`;
          let c = known.get(key);
          if (c === undefined) known.set(key, (c = stretchCost(s, own, last, n)));
          sum += c;
        }
        if (sum < best) for (const e of endsOf(P)) for (const t of ups) if (e.y > t[1]! && e.y < t[2]! && t[3] !== n && inEnd(t[0]!, e.x, e.out)) sum += COST.end;
        return sum;
      };
      let P = l.P, now = cost(P, Infinity);
      // nothing wrong with it
      const plain = (P.length - 2) * COST.turn + stretches(P).reduce((sum, s) => sum + s.hi - s.lo, 0) * COST.length;
      if (P.length <= 4 && now - plain < COST.side) return void (wrong[n] = false);
      const [lo0, hi0] = range(L.nodes.get(l.from)!), [lo1, hi1] = range(L.nodes.get(l.target)!);
      const A0 = P[0]!, B0 = P[P.length - 1]!, [outA, outB] = endsOf(P).map((e) => e.out);
      const turn = (Q: Pt[]) => {
        const R = simplify(Q.map((p) => ({ ...p })));
        if (R.length < 2) return;
        const a = R[0]!, b = R[R.length - 1]!;
        if (Math.abs(a.y - A0.y) > 0.5 && (l.src || a.y < lo0 || a.y > hi0)) return;
        if (Math.abs(b.y - B0.y) > 0.5 && (b.y < lo1 || b.y > hi1)) return;
        const [x, y] = endsOf(R);
        if (x!.out !== outA || y!.out !== outB || R.some((p, i) => i && Math.abs(p.x - R[i - 1]!.x) > 0.5 && Math.abs(p.y - R[i - 1]!.y) > 0.5)) return;
        const c = cost(R, now);
        if (c < now - 1) (P = R), (now = c);
      };
      if (P.length > 4) for (const x of new Set(P.slice(1, -1).map((p) => p.x))) turn([A0, { x, y: A0.y }, { x, y: B0.y }, B0]);
      for (let i = 0; i < P.length - 1; i++) {
        const was = P, p = was[i]!, c = Math.abs(p.x - was[i + 1]!.x) < 0.5 ? 'x' : 'y';
        for (const o of [was[i - 2], was[i + 3]]) if (o) turn(was.map((q, j) => (j === i || j === i + 1 ? { ...q, [c]: o[c] } : q)));
        for (const d of STEPS) turn(was.map((q, j) => (j === i || j === i + 1 ? { ...q, [c]: q[c] + d } : q)));
      }
      if (P === l.P) return;
      l.P = P;
      drop(n);
      add(P, n);
    });
};

/** The line colours: never the one of a line beside it, as far as there are enough. */
export const colours = (lines: MapLine[], count: number): Map<string, number> => {
  const out = new Map<string, number>(), done: { S: Stretch[]; c: number }[] = [];
  for (const l of lines) {
    if (l.colour === undefined) continue;
    const S = stretches(l.P), near = Array.from({ length: count }, () => 0);
    for (const o of done)
      for (const s of S) for (const t of o.S) if (s.up === t.up && Math.abs(s.at - t.at) < 45) near[o.c]! += Math.max(0, Math.min(s.hi, t.hi) - Math.max(s.lo, t.lo) + 12) / (10 + Math.abs(s.at - t.at));
    const c = near.map((n, i) => [n, (i - l.colour! % count + count) % count, i] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0]![2];
    out.set(l.id, c);
    done.push({ S, c });
  }
  return out;
};
