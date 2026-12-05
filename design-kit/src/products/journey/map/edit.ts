// Journeys Edit layout, the maths: no React, no browser (the map draws what this returns,
// the tests read it).
// Frames and cards move by whole map units: on another one's edge or middle when close (6 screen px, a grey guide), else on
// the 8 px grid; Alt: where the pointer is. Every segment of a line moves across itself: the line's route is its automatic
// route (repeated and straight-through points out) with an offset per segment, stored as links["<key>#<segment>"]; an older
// entry under the bare key is the middle segment. A moved first or last segment grows a short stub from its fixed end, so
// the ends never move. A segment moved level with another of the same line takes the jog between them away. Each moved line
// keeps its route's fingerprint (routes["<key>"]): when the code changes the route's shape, its moves are skipped.
import { normaliseLayout, type SavedLayout } from './layout-file.ts';

export type Pt = [number, number];
export type Box = { x: number; y: number; w: number; h: number };
/** One drawn segment: its ends, its direction, the automatic segments it is made of (none: a stub) and whether any moved. */
export type Seg = { a: Pt; b: Pt; h: boolean; srcs: number[]; moved: boolean };
/** A line's offsets by segment: 0 .. n-2 its automatic segments, -1 and n-1 the jogs a moved first or last segment grows. */
export type Offs = Record<number, number>;
/** A guide while dragging: a grey line where edges meet; dash for a segment's snap. In map units. */
export type Guide = { axis: 'x' | 'y'; at: number; from: number; to: number; dash?: boolean };

/** Map units from a fixed end to the jog a moved first or last segment grows. */
export const STUB = 24;
/** Into a frame from above: the jog stays clear of the frame's title (at most half the segment). */
export const STUB_TOP = 160;
/** The grid a dragged frame lands on, in map units. */
export const GRID = 8;
/** How close (screen px) an edge, a middle or a level must be to catch. */
export const SNAP_PX = 6;
/** A segment shorter than this on screen has no room for its handle. */
export const HANDLE_MIN_PX = 30;
/** Undo and redo keep this many steps each way. */
export const HISTORY_STEPS = 50;

const at = (P: Pt[], i: number): Pt => P[i] as Pt;
export const isH = (a: Pt, b: Pt) => Math.abs(a[1] - b[1]) < 0.01;
export const isV = (a: Pt, b: Pt) => Math.abs(a[0] - b[0]) < 0.01;
const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Repeated points out, and the middle point of three on one straight line. */
export const simplifyRoute = (input: Pt[]): Pt[] => {
  const out: Pt[] = [];
  for (const p of input) {
    const l = out[out.length - 1];
    if (!l || Math.abs(l[0] - p[0]) > 0.01 || Math.abs(l[1] - p[1]) > 0.01) out.push([p[0], p[1]]);
  }
  for (let i = 1; i < out.length - 1;) {
    const [a, b, c] = [at(out, i - 1), at(out, i), at(out, i + 1)];
    if ((isV(a, b) && isV(b, c)) || (isH(a, b) && isH(b, c))) out.splice(i, 1);
    else i++;
  }
  return out;
};

/** Is every segment across or up and down (the routes this file can move)? */
export const isStepped = (P: Pt[]): boolean =>
  P.length >= 2 && P.every((p, i) => i === 0 || isH(at(P, i - 1), p) || isV(at(P, i - 1), p));

/**
 * A route's fingerprint (the layout file's routes entry): H (across) or V (up or down) per segment of the simplified route,
 * then the count, for example "HVH:3". Up to 40 segments are spelled out.
 */
export const routePrint = (P: Pt[]): string => {
  const dirs = P.slice(1).map((p, i) => (isH(at(P, i), p) ? 'H' : 'V'));
  return `${dirs.slice(0, 40).join('')}:${Math.min(999, dirs.length)}`;
};

export const segKey = (key: string, i: number) => `${key}#${i}`;

/** The segment an older single nudge moved: the middle one (of two middles the longer), never one that leaves or reaches a screen. */
export const middleSeg = (P: Pt[]): number => {
  const n = P.length;
  const ok = (i: number) => i >= 1 && i <= n - 3;
  const segs = n - 1;
  const middles = segs % 2 ? [(segs - 1) / 2] : [segs / 2 - 1, segs / 2];
  const inner = Array.from({ length: Math.max(0, n - 3) }, (_, i) => i + 1);
  const len = (i: number) => dist(at(P, i), at(P, i + 1));
  const longest = (list: number[]) => list.filter(ok).sort((a, b) => len(b) - len(a))[0] ?? -1;
  const best = longest(middles);
  return best >= 0 ? best : longest(inner);
};

/** One line's offsets, from the layout (new keys first, then an older middle entry). */
export const offsetsOf = (key: string, P: Pt[], mid: number, links: SavedLayout['links']): Offs => {
  const out: Offs = {};
  for (let i = -1; i <= P.length - 1; i++) {
    const v = links[segKey(key, i)] ?? (i === mid ? links[key] : undefined);
    if (v) out[i] = v;
  }
  return out;
};

/** Where each segment of the automatic route sits across itself (its level), and where the two jogs sit before they move. */
export const baseLevels = (P: Pt[], o: Offs, endStub: number, stub = STUB) => {
  const n = P.length;
  const last = n - 2;
  const hs = Array.from({ length: n - 1 }, (_, i) => isH(at(P, i), at(P, i + 1)));
  const len = (i: number) => dist(at(P, i), at(P, i + 1));
  const along = (i: number) =>
    (hs[i] ? Math.sign(at(P, i + 1)[0] - at(P, i)[0]) : Math.sign(at(P, i + 1)[1] - at(P, i)[1])) || 1;
  const both = n === 2 && !!o[0];
  const st = (i: number) => Math.min(i === last ? endStub : stub, len(i) / (both ? 3 : 2));
  const level = (i: number): number => {
    if (i === -1) return (hs[0] ? at(P, 0)[0] : at(P, 0)[1]) + along(0) * st(0);
    if (i === n - 1) return (hs[last] ? at(P, n - 1)[0] : at(P, n - 1)[1]) - along(last) * st(last);
    return hs[i] ? at(P, i)[1] : at(P, i)[0];
  };
  return { hs, level };
};

/** The route from the automatic one and the offsets: its points and its drawn segments. */
export const routeWith = (P: Pt[], o: Offs, endStub = STUB, stub = STUB): { pts: Pt[]; segs: Seg[] } => {
  const n = P.length;
  const last = n - 2;
  if (n < 2) return { pts: P, segs: [] };
  type Piece = { h: boolean; c: number; src: number | null; moved: boolean };
  const pieces: Piece[] = [];
  const { hs, level } = baseLevels(P, o, endStub, stub);
  const h = (i: number) => !!hs[i];
  const off = (i: number) => o[i] ?? 0;
  const piece = (i: number, hz: boolean) => pieces.push({ h: hz, c: level(i) + off(i), src: i, moved: !!off(i) });
  if (off(0)) {
    pieces.push({ h: h(0), c: level(0), src: null, moved: false }); // the stub at the fixed start
    piece(-1, !h(0));
  }
  for (let i = 0; i < n - 1; i++) piece(i, h(i));
  if (off(last)) {
    piece(n - 1, !h(last));
    pieces.push({ h: h(last), c: level(last), src: null, moved: false }); // the stub at the fixed end
  }
  // whole-number offsets leave a moved segment a fraction off a level it was snapped to: put it exactly there
  for (const p of pieces) {
    if (!p.moved) continue;
    const near =
      pieces.find((q) => q !== p && q.h === p.h && !q.moved && Math.abs(q.c - p.c) < 1) ??
      pieces.find((q) => q !== p && q.h === p.h && Math.abs(q.c - p.c) < 1);
    if (near) p.c = near.c;
  }
  const pts: Pt[] = [at(P, 0)];
  for (let k = 0; k < pieces.length - 1; k++) {
    const a = pieces[k] as Piece;
    const b = pieces[k + 1] as Piece;
    pts.push(a.h ? [b.c, a.c] : [a.c, b.c]);
  }
  pts.push(at(P, n - 1));
  // drawn segments: zero-length pieces out, then the parallel pieces they joined merge into one
  const raw = pieces
    .map((p, k) => ({ a: at(pts, k), b: at(pts, k + 1), h: p.h, srcs: p.src === null ? [] : [p.src], moved: p.moved }))
    .filter((s) => dist(s.a, s.b) >= 0.5);
  const segs: Seg[] = [];
  for (const s of raw) {
    const prev = segs[segs.length - 1];
    if (prev && prev.h === s.h) {
      prev.b = s.b;
      prev.srcs.push(...s.srcs);
      prev.moved ||= s.moved;
    } else segs.push({ ...s, srcs: [...s.srcs] });
  }
  const first = segs[0];
  if (!first) return { pts: [at(P, 0), at(P, n - 1)], segs: [] };
  return { pts: [first.a, ...segs.map((s) => s.b)], segs };
};

/** The stub a moved last segment grows: longer when the line comes down into a frame's top, so its jog never crosses the title. */
export const endStubOf = (P: Pt[], targetTop?: number, stub = STUB, stubTop = STUB_TOP): number => {
  const a = P[P.length - 2];
  const b = P[P.length - 1];
  return a && b && targetTop !== undefined && isV(a, b) && b[1] > a[1] && Math.abs(b[1] - targetTop) < 1
    ? stubTop
    : stub;
};

/** A line the map can edit: its stable key and its points; applyLineEdits fills in the rest. */
export type EditLine = {
  key?: string;
  pts: Pt[];
  /** The automatic route (simplified): segment offsets are counted on it. */
  auto?: Pt[];
  /** The segment an older single nudge (stored under the bare key) moved. */
  mid?: number;
  /** The drawn segments, each with the automatic segments it is made of. */
  segs?: Seg[];
  /** The stub a moved last segment grows from the fixed end. */
  endStub?: number;
  /** Its moves were skipped: the code changed the route's shape since they were made. */
  stale?: boolean;
};

/**
 * Every line's route with its saved segment offsets. Lines that are not all across or up and down are left as they are. A
 * line whose route no longer has the shape its moves were made on keeps its automatic route; its key is in the list back.
 * targetTop: the y of the top of the frame the line arrives at (for the longer stub into a frame from above).
 */
export type StubSizes = { stub?: number; stubTop?: number };
export const applyLineEdits = (
  lines: EditLine[],
  layout: SavedLayout,
  targetTop: (l: EditLine) => number | undefined = () => undefined,
  sizes: StubSizes = {}
): string[] => {
  const stub = sizes.stub ?? STUB;
  const stale: string[] = [];
  for (const l of lines) {
    if (!l.key) continue;
    const P = simplifyRoute(l.pts);
    if (!isStepped(P)) continue;
    l.auto = P;
    l.mid = middleSeg(P);
    l.endStub = endStubOf(P, targetTop(l), stub, sizes.stubTop ?? STUB_TOP);
    let o = offsetsOf(l.key, P, l.mid, layout.links);
    const was = layout.routes?.[l.key];
    if (was && was !== routePrint(P) && Object.keys(o).length) {
      stale.push(l.key);
      l.stale = true;
      o = {};
    }
    const r = routeWith(P, o, l.endStub, stub);
    l.pts = r.pts;
    l.segs = r.segs;
  }
  return stale;
};

/**
 * The layout with one line's segment offsets written as "<key>#<segment>" (its older bare entry goes; a jog goes with its
 * end segment) and its route's fingerprint, so a later change of the route is noticed.
 */
export const withLineOffsets = (l: SavedLayout, key: string, o: Offs, P: Pt[]): SavedLayout => {
  const n = P.length;
  const links = { ...l.links };
  delete links[key];
  for (let i = -1; i <= n - 1; i++) {
    delete links[segKey(key, i)];
    const v = Math.round(o[i] ?? 0);
    const jogless = (i === -1 && !Math.round(o[0] ?? 0)) || (i === n - 1 && !Math.round(o[n - 2] ?? 0));
    if (v && !jogless) links[segKey(key, i)] = v;
  }
  const routes = { ...(l.routes ?? {}), [key]: routePrint(P) };
  return normaliseLayout({ ...l, links, routes });
};

/** The layout with one frame or card moved to (dx, dy) from its default place. */
export const withMove = (l: SavedLayout, id: string, dx: number, dy: number): SavedLayout => ({
  ...l,
  frames: { ...l.frames, [id]: { dx: Math.round(dx), dy: Math.round(dy) } }
});

/** A segment's new level while dragging: on one of the levels when within SNAP_PX on screen (the nearest), else where it is. Alt: none. */
export const snapLevel = (
  c: number,
  levels: number[],
  k: number,
  free: boolean
): { c: number; snap: number | null } => {
  let snap: number | null = null;
  if (!free)
    for (const v of levels)
      if (Math.abs(v - c) * k <= SNAP_PX && (snap === null || Math.abs(v - c) < Math.abs(snap - c))) snap = v;
  return { c: snap ?? c, snap };
};

/** The levels a dragged segment snaps to: the line's other parallel segments and the levels of its two ends. */
export const levelsFor = (segs: Seg[], s: Seg, P: Pt[]): number[] => {
  const ax = s.h ? 1 : 0;
  const first = P[0];
  const last = P[P.length - 1];
  return [
    ...new Set([
      ...segs.filter((q) => q !== s && q.h === s.h).map((q) => q.a[ax]),
      ...(first ? [first[ax]] : []),
      ...(last ? [last[ax]] : [])
    ])
  ];
};

/** A dragged segment's offsets: every automatic segment it is made of moves to level c. */
export const dragOffsets = (P: Pt[], o0: Offs, s: Seg, c: number, endStub: number, stub = STUB): Offs => {
  const base = baseLevels(P, o0, endStub, stub);
  const o: Offs = { ...o0 };
  for (const i of s.srcs) o[i] = Math.round(c - base.level(i));
  return o;
};

/**
 * Where a dragged frame or card lands: on another one's edge or middle when it is close (SNAP_PX on screen), else on the
 * GRID; Alt (free): where it is. With a guide for every edge or middle that lines up.
 */
export const snapBox = (
  raw: { x: number; y: number },
  size: { w: number; h: number },
  others: Box[],
  k: number,
  free: boolean
): { x: number; y: number; guides: Guide[] } => {
  const thr = free ? 0.5 : SNAP_PX / k;
  const xs = (q: Box) => [q.x, q.x + q.w / 2, q.x + q.w];
  const ys = (q: Box) => [q.y, q.y + q.h / 2, q.y + q.h];
  const near = (v0: number, len: number, edges: (q: Box) => number[]) => {
    let best: number | null = null;
    for (const q of others)
      for (const m of [0, len / 2, len])
        for (const v of edges(q)) {
          const d = v - (v0 + m);
          if (Math.abs(d) < thr && (best === null || Math.abs(d) < Math.abs(best))) best = d;
        }
    return best;
  };
  const sx = near(raw.x, size.w, xs);
  const sy = near(raw.y, size.h, ys);
  const x = sx !== null ? raw.x + sx : free ? raw.x : Math.round(raw.x / GRID) * GRID;
  const y = sy !== null ? raw.y + sy : free ? raw.y : Math.round(raw.y / GRID) * GRID;
  const guides: Guide[] = [];
  const pad = 24;
  for (const q of others) {
    for (const m of [0, size.w / 2, size.w])
      for (const v of xs(q))
        if (Math.abs(v - (x + m)) < 0.5)
          guides.push({ axis: 'x', at: v, from: Math.min(y, q.y) - pad, to: Math.max(y + size.h, q.y + q.h) + pad });
    for (const m of [0, size.h / 2, size.h])
      for (const v of ys(q))
        if (Math.abs(v - (y + m)) < 0.5)
          guides.push({ axis: 'y', at: v, from: Math.min(x, q.x) - pad, to: Math.max(x + size.w, q.x + q.w) + pad });
  }
  return { x, y, guides };
};

/** An arrow key's nudge: 1 map unit, 10 with Shift. null for any other key. */
export const nudgeOf = (key: string, shift: boolean): [number, number] | null => {
  const d = (
    { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>
  )[key];
  const step = shift ? 10 : 1;
  return d ? [d[0] * step, d[1] * step] : null;
};

/** Undo and redo over layouts: a change is one step; a new change clears what could be redone. */
export const createHistory = () => {
  const past: SavedLayout[] = [];
  const future: SavedLayout[] = [];
  const cap = (list: SavedLayout[]) => list.length > HISTORY_STEPS && list.shift();
  return {
    push(before: SavedLayout) {
      past.push(before);
      cap(past);
      future.length = 0;
    },
    undo(now: SavedLayout): SavedLayout | null {
      const prev = past.pop();
      if (!prev) return null;
      future.push(now);
      cap(future);
      return prev;
    },
    redo(now: SavedLayout): SavedLayout | null {
      const next = future.pop();
      if (!next) return null;
      past.push(now);
      cap(past);
      return next;
    },
    clear() {
      past.length = 0;
      future.length = 0;
    },
    get canUndo() {
      return past.length > 0;
    },
    get canRedo() {
      return future.length > 0;
    }
  };
};
