// The journey map's geometry, without the DOM: frames in walk order, states stacked under their page, stepped lines in
// the gaps and in bands above, words on lines placed where they cover nothing
// (layout, route, placeLabels, bounds); text is measured by a function the caller passes, so tests can run it in Node.
import type { Extra, Journey, Link, Model, Page } from './model';
import type { Names } from './names';
import { applyLineEdits, STUB, type EditLine, type Pt as EPt, type Seg as ESeg } from './edit.ts';
import type { SavedLayout } from './layout-file';
import { SPACE, TEXT } from '../../../kit-ui/sizes.ts';
import { wayAround, gridOf, type Door, type Grid } from './around.ts';
import { crowded, spread, type Extras } from './crowd.ts';
import { colours, tidy } from './tidy.ts';
import { gapFor, makeRoom, pack, TILE_GAP } from './tiles.ts';

// ---------- Sizes (map units) ----------
export const FW = 180; // a page frame's width (a phone's or another upright screen's)
export const FW_WIDE = 360; // a wide screen's
export const BLANK_H = 300; // a frame with no picture
export const CARD_H = 148; // a step that is no screen, at least: it grows with its words
export const CARD_FOOT = { chip: 32, room: 44, tag: 110 }; // under a card's words: its icon, and its tag beside it
export const CARD_TEXT = { name: TEXT.map, nameLine: 24, kind: TEXT.title, kindLine: 20, pad: SPACE.card, gap: SPACE.small };
export const CAP = 22; // caption row above a frame
export const CAP2 = 40; // two rows: timer mark above the caption
const STATE_GAP = 64; // page bottom to the first state's top (its caption sits in it)
const STATE_SIDE = 48; // between two states next to each other (an issue number sits there)
const STATES_ACROSS = 3; // next to each other
const STAGE_PAD = 88; // a stage's ground around its frames
export const STAGE_CARD = { w: 204, h: 124 }; // its card, top left
const STAGE_TITLE = STAGE_CARD.h + 56; // ... and the room for it above the frames
const PAGE_GAP = 92; // between two pages in one column
const HOLD = 10; // lines start and end this far from a frame
const PORT_T = 28; // no port closer than this to a frame's top (room for the back pill)
const PORT_B = 12; // ... or to its bottom
const PORT_M = 36; // where lines to the bands like to leave
const SLOT = 26; // parallel lines at least this far apart (a pill is 22 high)
const LANE = 16; // lines next to each other this far apart
const BAND = 26; // band levels above and below the map
const KINK = 16; // a step smaller than this is drawn straight
const ROOM = 44; // a line's last turn is this far from a frame, so its arrow has room
const ROUNDS = 3;
const LONG = 1800; // about ten screens
export const LINE_COLOURS = 3;
const GAP_MIN = 190, GAP_MAX = 400, LEFT = 120;
export const TITLE_MAX = 560;
export const PILL_H = 22;
export const OTHER_W = 270; // another journey's card
export const OTHER_H = 104;
export const PILL_MAX = 240;

/** Text width in map units: (text, font size, weight). */
export type Measure = (text: string, px?: number, weight?: number) => number;

export type Pt = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };
export type Level = 'main' | 'branch' | 'everywhere';
export type Mark = { kind: 'timer' | 'outside' | 'note'; text: string; title: string; box?: Box };
export type MapNode = Box & {
  id: string;
  /** its key in the saved layout: the story id (never a position or a code that renumbers), else kind and id */
  key: string;
  kind: 'page' | 'state' | 'jump';
  col: number;
  /** page and state: the caption above the frame */
  cap?: { name: string; marks: Mark[]; rows: 1 | 2 };
  /** page and state: what the blank frame says (no pictures in this level) */
  blank?: { title: string; sub: string };
  /** a step that is no screen: its small title */
  card?: string;
  of?: string;
  page?: Page;
  to?: string;
  text?: string;
};
/** the line styles. m: main path, br: from a state, sy: happens by itself (dotted), ho: to another journey (hover), tb: on every page (hover). */
export type LineStyle = 'm' | 'br' | 'sy' | 'ho' | 'tb';
export type MapLine = Link & {
  target: string;
  style?: LineStyle;
  /** br and sy: its place in the list of line colours */
  colour?: number;
  /** it goes far: its other end is often out of sight */
  long?: boolean;
  level: Level;
  P: Pt[];
  /** P trimmed off the frames (what is drawn) */
  S: Pt[];
  band?: 'top' | 'bottom';
  loop?: Pt;
  /** the pill's place, or undefined when no free spot was found (reachable by keyboard only) */
  pill?: Box;
  pillW: number;
  /** the button that fires it, on its frame's picture (board units); the line leaves at its height */
  src?: Box;
  /** its key in the saved layout: its two ends' keys, "<from>><to>" (a repeat gets ~2) */
  key: string;
  /** Edit layout: the automatic route and its drawn segments (only when a saved layout is given) */
  edit?: EditGeo;
};
export type EditGeo = { auto: EPt[]; mid: number; segs: ESeg[]; endStub: number };
/** Where the buttons that fire lines sit on their screens: line id -> box in screen pixels, and the screen's width. */
export type Anchors = { at: Record<string, Box>; screenW: number };
export type MapLayout = {
  J: Journey;
  nodes: Map<string, MapNode>;
  lines: MapLine[];
  caps: (Box & { kind: 'cap' | 'mark'; id: string })[];
  /** the journey's stages: the ground behind each one's frames */
  stages: (Box & { key: string; no: number; title: string; steps: number; card: Box })[];
  title: Box & { text: string; sub: string };
  colX: number[];
  top: number;
  /** Edit layout: lines whose saved moves were left out (their route changed shape since) */
  stale: number;
};

const NO_NAME = 'no name';
/** A line's label shows two lines: true when its words need more. */
export const isCut = (words: string, measure: Measure) => {
  const room = PILL_MAX - 22; // the label's padding and border
  let rows = 1, row = '';
  for (const word of words.split(/\s+/)) {
    const next = row ? `${row} ${word}` : word;
    if (measure(next, 12, 600) <= room) row = next;
    else if (measure(word, 12, 600) > room) return true;
    else (rows += 1), (row = word);
  }
  return rows > 2;
};
export const wordsOf = (l: { words?: string; kind?: string }) =>
  String(l.words ?? '').trim() || (l.kind === 'redirect' ? 'sends you on' : l.kind === 'next' ? 'leads to' : NO_NAME);
export const isNoName = (l: { words?: string; kind?: string }) => wordsOf(l) === NO_NAME;

// sources that read code or design data; every other source watched the app or its stories run
const READ_ONLY = ['code', 'design', 'hand'];
export const srcMark = (sources: string[] = []) => {
  if (sources.some((x) => !READ_ONLY.includes(x))) return '';
  if (sources.includes('code')) return 'from code';
  if (sources.includes('design')) return 'design';
  return '';
};
const secs = (ms: number) => (ms % 1000 === 0 ? `${ms / 1000} s` : `${(ms / 1000).toFixed(1)} s`);
const timerText = (m: { ms?: number | null }) => (Number.isFinite(m.ms) && (m.ms as number) > 0 ? `moves on after ${secs(m.ms as number)}` : 'moves on by itself');

const noteOf = (x: Extra): Mark[] => (x.tag || x.note ? [{ kind: 'note', text: x.tag ?? '', title: x.note ?? x.tag! }] : []);

/** The small quiet marks beside a caption: a timer (no line), and presses that leave the app (no page, no line). */
export const marksOf = (p: Page, names: Names): Mark[] => {
  const out: Mark[] = noteOf(p);
  for (const m of p.marks ?? [])
    if (m?.kind === 'timer') {
      const t = timerText(m);
      out.push({ kind: 'timer', text: t, title: `${t.replace(/^m/, 'M')}, to ${m.to ? names.at(m.to) : 'the next page'}${m.timeKnown === false ? ' (how long is not known)' : ''}` });
    }
  const away = (p.marks ?? []).filter((m) => m?.kind === 'outside');
  if (away.length)
    out.push({
      kind: 'outside',
      text: away.length > 1 ? `leaves the app (${away.length})` : 'leaves the app',
      title: away.map((m) => `${String(m.words ?? '').trim() || NO_NAME}${m.to ? ` goes to ${m.to}` : ' goes outside the app'}${m.newTab ? ', in a new tab' : ''}`).join('\n')
    });
  return out;
};

/** A pill's width: its words, the source mark, padding and border. */
export const pillWidth = (l: { words?: string; kind?: string; sources?: string[]; level?: string }, measure: Measure) => {
  const mark = srcMark(l.sources);
  const wt = l.level === 'main' ? 600 : 500;
  return Math.ceil(Math.min(PILL_MAX, measure(wordsOf(l), 12, wt) + 20 + (mark ? measure(mark, 11, 400) + 6 : 0)));
};

// ---------- Layout: columns, frames, captions ----------
const blankOf = (model: Model, id: string, story: string | undefined, names: Names) => {
  if (!story) return { title: 'No story yet', sub: model.pages[id]?.patterns?.join(', ') || id };
  const p = model.pages[id];
  return { title: names.isState(id) ? names.state(id) : names.page(id), sub: p?.patterns?.join(', ') || '' };
};

/** `frameH`: a page frame's height, from the screen size its pictures are taken at (`frameW` wide, the screen's shape). */
/** `saved`: Edit layout's moves (frames by key, line segments by key); given, every line also gets its edit geometry. */
export const layout = (model: Model, J: Journey, names: Names, measure: Measure, frameH = BLANK_H, anchors?: Anchors, saved?: SavedLayout, frameW = FW): MapLayout =>
  draw(model, J, names, measure, frameH, anchors, saved, frameW, extrasOf(model, J, names, measure, frameH, frameW));

// The space its lines need, once per journey and screen size: without moved frames, so nothing jumps while one is dragged.
const known = new WeakMap<Journey, Map<string, Extras>>();
const extrasOf = (model: Model, J: Journey, names: Names, measure: Measure, frameH: number, frameW: number): Extras => {
  const sizes = known.get(J) ?? new Map<string, Extras>(), key = `${frameW}x${frameH}`;
  known.set(J, sizes);
  let extras = sizes.get(key);
  if (!extras) {
    extras = { x: new Map(), y: new Map(), colour: new Map() };
    const stage = new Map((J.stages ?? []).flatMap((s, i) => s.pages.map((id) => [id, i] as const)));
    // wider spaces can draw new lines in: looked at again
    for (let round = 0; round < ROUNDS; round++) {
      const L = draw(model, J, names, measure, frameH, undefined, undefined, frameW, extras);
      if (!crowded(L, (id) => stage.get(L.nodes.get(id)?.of ?? id) ?? -1, LANE, { x: 2 * ROOM, y: STATE_GAP }, extras)) break;
    }
    extras.colour = colours(draw(model, J, names, measure, frameH, undefined, undefined, frameW, extras).lines.filter((l) => l.level !== 'everywhere'), LINE_COLOURS);
    sizes.set(key, extras);
  }
  return extras;
};

const draw = (model: Model, J: Journey, names: Names, measure: Measure, frameH: number, anchors: Anchors | undefined, saved: SavedLayout | undefined, frameW: number, extras: Extras): MapLayout => {
  const across = frameW > FW ? 2 : STATES_ACROSS;
  const linked = new Set(J.links.flatMap((l) => [l.from, l.to]));
  const nodes = new Map<string, MapNode>();
  const maxCol = Math.max(0, ...J.pages.map((p) => p.col));
  const caps: MapLayout['caps'] = [];
  const markW = (m: Mark) => measure(m.text, 12, 400) + 18;
  const capOf = (p: Page) => {
    const name = names.page(p.id);
    const marks = marksOf(p, names);
    const mw = marks.reduce((a, m) => a + markW(m) + 8, 0);
    const twoRows = marks.length > 0 && Math.min(frameW, measure(name, 13, 600)) + 8 + mw > frameW + 40;
    return { name, marks, rows: (twoRows ? 2 : 1) as 1 | 2 };
  };
  const linesOf = (text: string, px: number, weight: number, room = frameW - 2 * CARD_TEXT.pad) => {
    let lines = 1, at = 0;
    for (const word of text.split(' ')) {
      const w = measure(`${word} `, px, weight);
      if (at && at + w > room) (lines++, (at = 0));
      lines += Math.floor(w / room);
      at += w % room;
    }
    return lines;
  };
  const cardH = (p: Extra, name: string) => {
    const T = CARD_TEXT;
    const foot = Math.max(CARD_FOOT.room, linesOf(p.tag ?? '', T.kind, 400, CARD_FOOT.tag) * T.kindLine + T.gap);
    return Math.max(CARD_H, 2 * T.pad + linesOf(p.card!, T.kind, 400) * T.kindLine + T.gap + linesOf(name, T.name, 600) * T.nameLine + foot);
  };
  // a frame's key in the saved layout: its story; shown twice, the second gets ~2, also while the first is hidden
  const keyOf = (x: Extra & { id: string; story?: string }, kind: string) => `${x.story ?? `${kind}:${x.id}`}${x.nth ? `~${x.nth}` : ''}`;
  // pages that share a column: top to bottom by the model's row, else in walk order
  const colPages: Page[][] = Array.from({ length: maxCol + 1 }, () => []);
  const order = new Map(J.pages.map((p, i) => [p, i]));
  J.pages.forEach((p) => colPages[p.col]!.push(p));
  const rowOf = (p: Page) => (Number.isFinite(p.row) ? (p.row as number) : order.get(p)!);
  for (const c of colPages) c.sort((a, b) => rowOf(a) - rowOf(b) || order.get(a)! - order.get(b)!);
  for (let c = 0; c <= maxCol; c++) {
    let y = 0;
    colPages[c]!.forEach((p, i) => {
      const cp = capOf(p);
      if (i > 0) y += PAGE_GAP + (cp.rows === 2 ? CAP2 - CAP : 0);
      else if (cp.rows === 2) y += CAP2 - CAP;
      const n: MapNode = { id: p.id, key: keyOf(p, 'page'), kind: 'page', col: c, x: 0, y, w: frameW, h: p.card ? cardH(p, names.page(p.id)) : frameH, cap: cp, page: p, card: p.card, blank: p.card ? { title: names.page(p.id), sub: p.card } : blankOf(model, p.id, p.story, names) };
      nodes.set(p.id, n);
      y += n.h;
      // its states, as big as the page: one with a line has a row of its own (lines leave at the sides), the rest sit next to each other
      const states = [...(p.states ?? [])].sort((a, b) => Number(linked.has(b.id)) - Number(linked.has(a.id)));
      const alone = states.filter((x) => linked.has(x.id)).length;
      states.forEach((s, k) => {
        const at = k < alone ? 0 : (k - alone) % across;
        if (at === 0) y += STATE_GAP;
        nodes.set(s.id, { id: s.id, key: keyOf(s, 'state'), kind: 'state', col: c, x: at * (frameW + STATE_SIDE), y, w: frameW, h: s.card ? cardH(s, names.state(s.id)) : frameH, of: p.id, cap: { name: names.state(s.id), marks: noteOf(s), rows: 1 }, card: s.card, blank: s.card ? { title: names.state(s.id), sub: s.card } : blankOf(model, s.id, s.story, names) });
        if (k < alone || at === across - 1 || k === states.length - 1) y += frameH;
      });
    });
  }
  // other journeys: one card each, in a column after the last
  const jumpCol = maxCol + 1;
  (J.jumps ?? [])
    .filter((x) => model.journeys.some((y) => y.id === x.to))
    .forEach((x, i) => {
      // the card for another journey: 270 x 104, 36 apart
      const text = names.journey(x.to);
      nodes.set('jump:' + x.to, { id: 'jump:' + x.to, key: 'journey:' + x.to, kind: 'jump', col: jumpCol, x: 0, y: i * (OTHER_H + 36), w: OTHER_W, h: OTHER_H, to: x.to, text });
    });

  // which line goes where: the drawn target of each link
  const lines: MapLine[] = [];
  for (const l of J.links) {
    if (!nodes.has(l.from)) continue;
    if (l.to === '(previous)') continue; // back: no fixed place to point to
    const to = nodes.has(l.to) ? l.to : l.jump && nodes.has('jump:' + l.jump) ? 'jump:' + l.jump : null;
    if (!to) continue; // a link out of the journey with no card: listed nowhere on the map (engine gap)
    // a redirect (the page sends you on as it opens) is quiet, like the tab bar
    const level: Level = l.kind === 'redirect' ? 'everywhere' : (['main', 'branch', 'everywhere'] as string[]).includes(l.level as string) ? (l.level as Level) : 'branch';
    lines.push({ ...l, target: to, level, P: [], S: [], pillW: l.kind === 'next' ? 0 : pillWidth({ ...l, level }, measure), key: '' });
  }
  const rank = { main: 0, branch: 1, everywhere: 2 };
  lines.sort((a, b) => rank[a.level] - rank[b.level] || nodes.get(a.from)!.col - nodes.get(b.from)!.col || nodes.get(a.from)!.y - nodes.get(b.from)!.y);
  // the line styles; a line from a state or one that happens by itself gets the next colour
  let colourIx = 0;
  for (const l of lines) {
    l.style = l.target.startsWith('jump:') ? 'ho' : l.kind === 'redirect' || l.kind === 'timer' ? 'sy' : l.level === 'main' ? 'm' : l.level === 'branch' ? 'br' : 'tb';
    if (l.style === 'br' || l.style === 'sy') l.colour = colourIx++;
  }

  // gap widths: room for the pills of straight lines between neighbours, and for the lanes
  const gapNeed = new Map<number, number>();
  const need = (g: number, w: number) => gapNeed.set(g, Math.max(gapNeed.get(g) ?? 0, w));
  const lanes = new Map<number, number>();
  const lane = (g: number) => lanes.set(g, (lanes.get(g) ?? 0) + 1);
  for (const l of lines) {
    const fc = nodes.get(l.from)!.col, tc = nodes.get(l.target)!.col;
    if (l.level !== 'everywhere' && Math.abs(tc - fc) === 1) {
      need(Math.min(fc, tc), l.pillW + 64);
      lane(Math.min(fc, tc));
    } else if (l.level !== 'everywhere') {
      lane(tc > fc ? fc : fc - 1);
      lane(tc > fc ? tc - 1 : tc);
    }
  }
  // between two stages: room for the edges of both grounds
  const lastCols = new Set((J.stages ?? []).map((s) => Math.max(...s.pages.map((id) => nodes.get(id)?.col ?? 0))));
  const gapW = (g: number) => (lastCols.has(g) ? 2 * STAGE_PAD + 20 : 0) + Math.max(GAP_MIN, Math.min(GAP_MAX, Math.max(gapNeed.get(g) ?? 0, 2 * ROOM + 30 + (lanes.get(g) ?? 0) * LANE)));
  // a column is as wide as its widest row of states
  const colW = Array.from({ length: jumpCol + 1 }, () => frameW);
  for (const n of nodes.values()) colW[n.col] = Math.max(colW[n.col]!, n.x + n.w);
  const colX = [LEFT];
  for (let c = 1; c <= jumpCol; c++) colX[c] = colX[c - 1]! + colW[c - 1]! + gapW(c - 1);
  for (const n of nodes.values()) n.x += colX[n.col]!;
  // the stages' places: each moves as one block, its inside stays as it is
  const group = new Map<string, number>(); // a frame's stage; the other journeys' cards are one more block
  const tiled = (J.stages?.length ?? 0) > 1;
  const colGroup: number[] = [];
  if (tiled) {
    J.stages!.forEach((s, i) => s.pages.forEach((id) => group.set(id, i)));
    for (const n of nodes.values()) {
      const g = n.kind === 'jump' ? J.stages!.length : group.get(n.of ?? n.id)!;
      group.set(n.id, g);
      colGroup[n.col] = g;
    }
  }
  // full spaces between the screens get wider
  for (const g of new Set([...nodes.values()].map((n) => group.get(n.id)))) {
    const own = [...nodes.values()].filter((n) => group.get(n.id) === g);
    const right = spread(own, extras);
    for (const c of new Set(own.map((n) => n.col))) {
      const end = colX[c]! + colW[c]!;
      colX[c] = colX[c]! + right(colX[c]!);
      colW[c] = end + right(end - 1) - colX[c]!;
    }
  }
  const ground = (own: MapNode[]): Box => {
    const x = Math.min(...own.map((n) => n.x)) - STAGE_PAD, y = Math.min(...own.map((n) => n.y)) - CAP2 - STAGE_TITLE;
    return { x, y, w: Math.max(...own.map((n) => n.x + n.w)) + STAGE_PAD - x, h: Math.max(...own.map((n) => n.y + n.h)) + STAGE_PAD - y };
  };
  const blocks = (): Box[] => {
    const own: MapNode[][] = [];
    for (const n of nodes.values()) (own[group.get(n.id)!] ??= []).push(n);
    return [...own].flatMap((o) => (o ? [ground(o)] : []));
  };
  // lines that skip a column run above their stage: the most that pass one gap
  const above: { base: number; every: number }[] = [];
  const gap = gapFor(tiled ? lines.filter((l) => l.level !== 'everywhere' && group.get(l.from) !== group.get(l.target)).length : 0);
  const roomOf = (a: { base: number; every: number }) => (a.base + a.every ? 34 + (a.base + a.every) * BAND : 0);
  const withRoom = (b: Box, i: number): Box => ({ ...b, y: b.y - roomOf(above[i]!), h: b.h + roomOf(above[i]!) });
  if (tiled) {
    const ids = [...new Set(group.values())].sort((a, b) => a - b);
    for (const [id, g] of group) group.set(id, ids.indexOf(g));
    colGroup.forEach((g, c) => (colGroup[c] = ids.indexOf(g)));
    const passing = new Map<string, number>();
    ids.forEach((_, i) => (above[i] = { base: 0, every: 0 }));
    for (const l of lines) {
      const f = nodes.get(l.from)!, t = nodes.get(l.target)!, g = group.get(f.id)!;
      const every = l.level === 'everywhere';
      if (g !== group.get(t.id) || f === t || (!every && Math.abs(f.col - t.col) < 2)) continue;
      for (let c = Math.min(f.col, t.col) - 1; c <= Math.max(f.col, t.col); c++) {
        const key = `${g}|${every ? f.id : ''}|${c}`, n = (passing.get(key) ?? 0) + 1;
        passing.set(key, n);
        above[g]![every ? 'every' : 'base'] = Math.max(above[g]![every ? 'every' : 'base'], n);
      }
    }
    const boxes = blocks(), room = above.map(roomOf);
    const shared = new Map<string, number>();
    for (const l of lines) {
      if (l.level === 'everywhere') continue;
      const a = group.get(l.from)!, b = group.get(l.target)!, key = `${Math.max(a, b)},${Math.min(a, b)}`;
      shared.set(key, (shared.get(key) ?? 0) + 1);
    }
    const at = pack(boxes.map((b, i) => ({ w: b.w, h: b.h + room[i]! })), (a, b) => shared.get(`${a},${b}`) ?? 0, gap);
    const move = boxes.map((b, i) => ({ x: at[i]!.x + LEFT - STAGE_PAD - b.x, y: at[i]!.y + room[i]! - b.y }));
    for (const n of nodes.values()) {
      n.x += move[group.get(n.id)!]!.x;
      n.y += move[group.get(n.id)!]!.y;
    }
    colGroup.forEach((g, c) => (colX[c] = colX[c]! + move[g]!.x));
  }
  // never the same key twice
  const used = new Map<string, number>();
  for (const n of nodes.values()) {
    const c = (used.get(n.key) ?? 0) + 1;
    used.set(n.key, c);
    if (c > 1) n.key += '~' + c;
  }
  const lineKeys = new Map<string, number>();
  for (const l of lines) {
    const base = `${nodes.get(l.from)!.key}>${nodes.get(l.target)!.key}`;
    const c = (lineKeys.get(base) ?? 0) + 1;
    lineKeys.set(base, c);
    l.key = c > 1 ? `${base}~${c}` : base;
  }
  // a stage's key in the saved layout: its title (a second one with that title gets ~2)
  const stageKeys = (J.stages ?? []).map((s, i, list) => {
    const same = list.slice(0, i).filter((x) => x.title === s.title).length;
    return `stage:${s.title}${same ? `~${same + 1}` : ''}`;
  });
  // Edit layout: moved stages, with all that is in them, then moved frames (a state moves with its page, plus its own move)
  const moves = saved && Object.keys(saved.frames).length ? saved.frames : undefined;
  if (moves)
    J.stages?.forEach((s, i) => {
      const own = moves[stageKeys[i]!];
      if (!own) return;
      const cols = new Set<number>();
      for (const n of nodes.values())
        if (s.pages.includes(n.of ?? n.id)) {
          n.x += own.dx;
          n.y += own.dy;
          cols.add(n.col);
        }
      for (const c of cols) colX[c] = colX[c]! + own.dx;
    });
  const before = moves && tiled ? blocks().map(withRoom) : [];
  if (moves)
    for (const n of nodes.values()) {
      const own = moves[n.key], pg = n.of ? moves[nodes.get(n.of)?.key ?? ''] : undefined;
      n.x += (own?.dx ?? 0) + (pg?.dx ?? 0);
      n.y += (own?.dy ?? 0) + (pg?.dy ?? 0);
    }
  // a stage that grew with its frames moves the ones beside it
  if (before.length) {
    const by = makeRoom(before, blocks().map(withRoom), gap);
    for (const n of nodes.values()) {
      n.x += by[group.get(n.id)!]!.x;
      n.y += by[group.get(n.id)!]!.y;
    }
    colGroup.forEach((g, c) => (colX[c] = colX[c]! + by[g]!.x));
  }

  // the boxes words can't sit on: captions, timer marks
  for (const n of nodes.values()) {
    if (n.kind === 'jump' || !n.cap || n.card) continue;
    if (n.kind === 'state') {
      caps.push({ x: n.x, y: n.y - 20, w: Math.min(n.w, measure(n.cap.name, 12, 500) + 2), h: 16, kind: 'cap', id: n.id });
      continue;
    }
    const cw = Math.min(frameW, measure(n.cap.name, 13, 600) + 2);
    caps.push({ x: n.x, y: n.y - CAP, w: cw, h: 18, kind: 'cap', id: n.id });
    let mx = n.cap.rows === 2 ? n.x : n.x + cw + 8;
    for (const m of n.cap.marks) {
      m.box = { x: mx, y: n.y - (n.cap.rows === 2 ? CAP2 : CAP), w: markW(m), h: 18 };
      caps.push({ ...m.box, kind: 'mark', id: n.id });
      mx += m.box.w + 8;
    }
  }
  const all = [...nodes.values()];
  const stages: MapLayout['stages'] = (J.stages ?? []).flatMap((s, i) => {
    const own = all.filter((n) => s.pages.includes(n.of ?? n.id));
    if (!own.length) return [];
    const b = ground(own);
    const key = stageKeys[i]!, card = moves?.[`title ${key}`];
    return [{ key, no: s.no ?? i + 1, title: s.title, steps: s.pages.length, card: { x: b.x + STAGE_PAD + (card?.dx ?? 0), y: b.y + 32 + (card?.dy ?? 0), ...STAGE_CARD }, ...b }];
  });
  const top = Math.min(...all.map((n) => n.y - (n.cap?.rows === 2 ? CAP2 : CAP)), ...stages.map((s) => s.y));
  // the button that fires a line, from its frame's picture: only when it sits where lines can leave the frame
  for (const l of lines) {
    const r = anchors?.at[l.id], f = nodes.get(l.from);
    if (!r || !f || f.kind === 'jump') continue;
    const k = f.w / anchors!.screenW;
    const b = { x: f.x + r.x * k, y: f.y + r.y * k, w: r.w * k, h: r.h * k };
    if (b.y + b.h / 2 >= f.y + PORT_T && b.y + b.h / 2 <= f.y + f.h - PORT_B && b.x >= f.x - 1 && b.x + b.w <= f.x + f.w + 1) l.src = b;
  }
  const L: MapLayout = { J, nodes, lines, caps, stages, colX, top, title: { x: 0, y: 0, w: 0, h: 0, text: '', sub: '' }, stale: 0 };
  // the gaps the lanes run in: between the columns, or with moved frames between their real edges
  const inCol = (c: number) => all.filter((n) => n.col === c);
  const gapL = moves ? (g: number) => (g < 0 ? Math.min(...all.map((n) => n.x)) - LEFT : Math.max(colX[g]! + colW[g]!, ...inCol(g).map((n) => n.x + n.w))) : (g: number) => (g < 0 ? colX[0]! - LEFT : colX[g]! + colW[g]!);
  const gapR = moves ? (g: number) => (g < 0 ? Math.min(...all.map((n) => n.x)) : Math.min(...inCol(g + 1).map((n) => n.x), colX[g + 1] ?? Infinity)) : (g: number) => (g < 0 ? colX[0]! : colX[g + 1]!);
  const boxes = tiled ? blocks() : [];
  const tops = boxes.map((b, i) => ({ y: b.y, every: b.y - 34 - above[i]!.base * BAND - 8 }));
  const full = boxes.map(withRoom);
  route(L, gapL, gapR, !!moves, tiled ? { of: (id) => group.get(id)!, ofCol: (c) => colGroup[c], tops, full, gap } : undefined);
  // Edit layout: each line's saved segment moves on its automatic route; a changed route shape skips them
  if (saved) {
    const edits: (EditLine & { line: MapLine })[] = lines.map((l) => ({ key: l.key, pts: l.P.map((p) => [p.x, p.y] as EPt), line: l }));
    L.stale = applyLineEdits(edits, saved).length;
    for (const e of edits) {
      if (!e.auto || !e.segs) continue;
      e.line.edit = { auto: e.auto, mid: e.mid ?? -1, segs: e.segs, endStub: e.endStub ?? STUB };
      if (e.segs.some((sg) => sg.moved)) e.line.P = e.pts.map(([x, y]) => ({ x, y }));
    }
  }
  for (const l of lines) {
    l.S = trim(cleanRoute(l.P));
    l.long = l.P.reduce((sum, p, i) => sum + (i ? Math.abs(p.x - l.P[i - 1]!.x) + Math.abs(p.y - l.P[i - 1]!.y) : 0), 0) > LONG;
    l.colour = l.colour === undefined ? undefined : (extras.colour.get(l.id) ?? l.colour);
  }

  // the journey's title, above everything
  const bandTop = Math.min(top, ...lines.filter((l) => l.band === 'top').flatMap((l) => l.P.map((p) => p.y)));
  const goal = J.goal ? names.page(J.goal) : null;
  const sub = [`Starts at ${names.page(J.start)}`, goal ? `ends at ${goal}${J.goalOrigin === 'auto' ? ' (worked out)' : ''}` : 'no end found, so every line is a side path'].join(', ');
  L.title = { x: colX[0]!, y: bandTop - 62, w: Math.min(TITLE_MAX, Math.max(measure(J.title, 15, 600), measure(sub, 12, 400)) + 4), h: 38, text: J.title, sub };

  placeLabels(L);
  return L;
};

// ---------- Routing: stepped lines in the gaps and in bands above, never across a frame ----------
type Seg = { cls: string; merge: string | null };
/** The stages as tiles: which one a frame or a column is in, where its own lines run above it, and its whole box with those lines. */
type Tiles = { of: (id: string) => number; ofCol: (c: number) => number | undefined; tops: { y: number; every: number }[]; full: Box[]; gap: number };
const route = (L: MapLayout, gapL: (g: number) => number, gapR: (g: number) => number, moved: boolean, tiles?: Tiles) => {
  // beside a tile's first and last column there is no next column: its own edge
  const edge = (g: number) => !!tiles && tiles.ofCol(g) !== tiles.ofCol(g + 1);
  const EDGE = STAGE_PAD + TILE_GAP / 2;
  const H: { y: number; x0: number; x1: number; cls: string; merge?: string | null }[] = [];
  const V: { x: number; y0: number; y1: number; cls: string; merge?: string | null }[] = [];
  const ports = new Map<string, { y: number; cls: string; merge?: string | null }[]>();
  type Me = { cls: string; merge?: string | null };
  const clash = (me: Me, e: Me) => (e.cls === 'base' || e.cls === me.cls) && !(me.merge && me.merge === e.merge);
  const hFree = (me: Me, y: number, x0: number, x1: number) =>
    !H.some((e) => clash(me, e) && Math.abs(e.y - y) < (e.cls === me.cls ? SLOT : SLOT - 8) && Math.min(x0, x1) < e.x1 && Math.max(x0, x1) > e.x0);
  const vFree = (me: Me, x: number, y0: number, y1: number) =>
    !V.some((e) => clash(me, e) && Math.abs(e.x - x) < LANE && Math.min(y0, y1) < e.y1 + 6 && Math.max(y0, y1) > e.y0 - 6);
  const pFree = (me: Me, n: MapNode, side: string, y: number) => !(ports.get(n.id + side) ?? []).some((e) => clash(me, e) && Math.abs(e.y - y) < SLOT);
  const addH = (me: Me, y: number, x0: number, x1: number) => H.push({ y, x0: Math.min(x0, x1), x1: Math.max(x0, x1), cls: me.cls, merge: me.merge });
  const addV = (me: Me, x: number, y0: number, y1: number) => V.push({ x, y0: Math.min(y0, y1), y1: Math.max(y0, y1), cls: me.cls, merge: me.merge });
  const addP = (me: Me, n: MapNode, side: string, y: number) => {
    const k = n.id + side;
    ports.set(k, [...(ports.get(k) ?? []), { y, cls: me.cls, merge: me.merge }]);
  };
  const range = (n: MapNode): [number, number] => (n.kind === 'jump' ? [n.y + 12, n.y + n.h - 12] : [n.y + PORT_T, n.y + n.h - PORT_B]);
  const around = (lo: number, hi: number, pref: number, step = 6) => {
    const out: number[] = [];
    if (hi < lo) return out;
    pref = Math.max(lo, Math.min(hi, pref));
    for (let d = 0; d <= hi - lo + step; d += step) {
      if (pref + d <= hi) out.push(pref + d);
      if (d && pref - d >= lo) out.push(pref - d);
    }
    out.push(lo, hi);
    return out;
  };
  const sideX = (n: MapNode, side: string) => (side === 'r' ? n.x + n.w : n.x);
  const solid = [...frames(L), ...L.caps, ...L.stages.map((s) => ({ ...s.card, id: s.key }))];
  /** Is a screen, a name or a stage's title on this stretch? The line's own two screens don't count. */
  const inWay = (p: Pt, q: Pt, f: MapNode, t: MapNode, ends = false, away = 7) => {
    const box = segBox(p, q, away);
    return solid.some((o) => (ends || (o.id !== f.id && o.id !== t.id)) && hitR(box, o));
  };
  const blocked = (P: Pt[], f: MapNode, t: MapNode) => P.some((p, i) => i > 0 && inWay(P[i - 1]!, p, f, t));
  let grid: Grid | undefined;
  const trunks = new Map<string, Pt>(); // lines into one other-journey card share their last stretch
  let evTop: number | undefined;

  const portY = (me: Me, n: MapNode, side: string, pref: number, stub: number) => {
    const [lo, hi] = range(n);
    const xa = sideX(n, side);
    for (const y of around(lo, hi, pref)) if (pFree(me, n, side, y) && hFree(me, y, xa, stub)) return y;
    return null;
  };
  const laneX = (me: Me, g: number, fromLeft: boolean, y0: number, y1: number) => {
    const l = (edge(g) && !fromLeft ? gapR(g) - EDGE : gapL(g)) + ROOM, r = (edge(g) && fromLeft ? gapL(g) + EDGE : gapR(g)) - ROOM;
    for (let k = 0; k < 40; k++) {
      const x = fromLeft ? l + k * LANE : r - k * LANE;
      if (x < l - 0.5 || x > r + 0.5) break;
      if (vFree(me, x, y0, y1)) return x;
    }
    return null;
  };

  for (const l of L.lines) {
    const f = L.nodes.get(l.from)!, t = L.nodes.get(l.target)!;
    const me: Seg = { cls: l.level === 'everywhere' ? 'ev:' + l.from : 'base', merge: t.kind === 'jump' ? `${t.id}|${l.level === 'everywhere' ? 'ev' : 'base'}` : null };
    const dc = t.col - f.col;
    let pts: Pt[] | null = null;
    // the height of the button that fires it, when known
    const srcY = l.src ? l.src.y + l.src.h / 2 : undefined;
    const commit = (P: Pt[]) => {
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i]!, b = P[i + 1]!;
        // only the last two stretches (the climb into a card and the stub) may be shared with lines to the same card
        const who = i >= P.length - 3 ? me : { cls: me.cls };
        if (Math.abs(a.y - b.y) < 0.5) addH(who, a.y, a.x, b.x);
        else addV(who, a.x, a.y, b.y);
      }
      return P;
    };
    // 0. a line back to its own page: a small loop on its right side
    if (f === t) {
      const r = f.x + f.w, [lo, hi] = range(f);
      const y0 = portY(me, f, 'r', f.y + PORT_M, r + 30) ?? lo;
      const y1 = y0 + 24 <= hi ? y0 + 24 : Math.max(lo, y0 - 24);
      pts = [{ x: r, y: y0 }, { x: r + 30, y: y0 }, { x: r + 30, y: y1 }, { x: r, y: y1 }];
      addP(me, f, 'r', y0);
      addP(me, f, 'r', y1);
      l.loop = { x: r + 36, y: (y0 + y1) / 2 };
    }
    // 1. neighbours (base lines): straight across the gap if the frames share a height, else one step in the gap
    const same = !tiles || tiles.of(f.id) === tiles.of(t.id);
    if (!pts && same && me.cls === 'base' && Math.abs(dc) === 1) {
      const fs = dc > 0 ? 'r' : 'l', ts = dc > 0 ? 'l' : 'r', g = Math.min(f.col, t.col);
      const xa = sideX(f, fs), xb = sideX(t, ts);
      const [flo, fhi] = range(f), [tlo, thi] = range(t);
      const lo = Math.max(flo, tlo), hi = Math.min(fhi, thi);
      const tr = me.merge ? trunks.get(me.merge + '|n') : undefined;
      const pref = tr ? tr.y : srcY ?? lo + (hi - lo) * (l.level === 'main' ? 0.5 : 0.62);
      for (const y of around(lo, hi, pref)) {
        if ((tr && y !== tr.y) || !pFree(me, f, fs, y) || !pFree(me, t, ts, y) || !hFree(me, y, xa, xb)) continue;
        pts = [{ x: xa, y }, { x: xb, y }];
        addP(me, f, fs, y);
        addP(me, t, ts, y);
        if (me.merge && !tr) trunks.set(me.merge + '|n', { x: xb, y });
        break;
      }
      if (!pts) {
        // a step: out at a free height, down or up a lane near the start, in at a free height
        const nearL = dc > 0;
        for (let k = 0; k < 30 && !pts; k++) {
          const x = nearL ? gapL(g) + ROOM + k * LANE : gapR(g) - ROOM - k * LANE;
          if (x < gapL(g) + ROOM / 2 || x > gapR(g) - ROOM / 2) break;
          const y0 = portY(me, f, fs, srcY ?? f.y + f.h * 0.55, x);
          const y1 = tr ? tr.y : portY(me, t, ts, t.y + t.h * 0.55, x);
          if (y0 == null || y1 == null || !vFree(me, x, y0, y1) || !hFree(me, y1, x, xb)) continue;
          pts = [{ x: xa, y: y0 }, { x, y: y0 }, { x, y: y1 }, { x: xb, y: y1 }];
          addP(me, f, fs, y0);
          addP(me, t, ts, y1);
          if (me.merge && !tr) trunks.set(me.merge + '|n', { x: xb, y: y1 });
        }
      }
    }
    // 2. same column: out of the right side, along a lane next to it, back in on the right side
    if (!pts && same && me.cls === 'base' && dc === 0) {
      const g = f.col;
      const y0 = portY(me, f, 'r', srcY ?? f.y + f.h * 0.5, gapL(g) + ROOM);
      const y1 = portY(me, t, 'r', t.y + t.h * 0.5, gapL(g) + ROOM);
      const x = y0 != null && y1 != null ? laneX(me, g, true, y0, y1) : null;
      if (x != null && y0 != null && y1 != null) {
        pts = [{ x: f.x + f.w, y: y0 }, { x, y: y0 }, { x, y: y1 }, { x: t.x + t.w, y: y1 }];
        addP(me, f, 'r', y0);
        addP(me, t, 'r', y1);
      }
    }
    // a moved screen can be in the way of what was free
    if (pts && f !== t && blocked(pts, f, t)) pts = null;
    // further on: straight, or one step, when nothing is in the way
    const dir = t.x >= f.x + f.w ? 1 : t.x + t.w <= f.x ? -1 : 0;
    const doorYs = (n: MapNode, pref: number) => {
      const [lo, hi] = range(n);
      return [...new Set([pref, n.y + PORT_M, n.y + n.h / 2, hi].map((y) => Math.round(Math.max(lo, Math.min(hi, y)))))];
    };
    const y0 = srcY ?? f.y + f.h / 2;
    if (!pts && me.cls === 'base' && !me.merge && dir) {
      const fs = dir > 0 ? 'r' : 'l', ts = dir > 0 ? 'l' : 'r', xa = sideX(f, fs), xb = sideX(t, ts), near = xa + dir * ROOM, last = xb - dir * ROOM;
      const clear = (P: Pt[]) => !blocked(P, f, t) && P.every((p, i) => !i || (Math.abs(p.y - P[i - 1]!.y) < 0.5 ? hFree(me, p.y, P[i - 1]!.x, p.x) : vFree(me, p.x, P[i - 1]!.y, p.y)));
      const from = portY(me, f, fs, y0, near);
      const xs = (last - near) * dir < 0 ? [] : [0, 1, 2, 3, 4].flatMap((k) => [last - dir * k * LANE, near + dir * k * LANE]).filter((x) => (x - near) * dir >= -0.5 && (last - x) * dir >= -0.5);
      for (const want of from == null ? [] : doorYs(t, from)) {
        const to = portY(me, t, ts, want, last);
        if (to == null) continue;
        pts = (Math.abs(to - from!) < 0.5 ? [[{ x: xa, y: to }, { x: xb, y: to }]] : xs.map((x) => [{ x: xa, y: from! }, { x, y: from! }, { x, y: to }, { x: xb, y: to }])).find(clear) ?? null;
        if (!pts) continue;
        addP(me, f, fs, from!);
        addP(me, t, ts, to);
        break;
      }
    }
    // else around what is in the way
    if (!pts && f !== t && (tiles || moved)) {
      const doors = (n: MapNode, pref: number, first: 'l' | 'r'): Door[] =>
        (first === 'r' ? (['r', 'l'] as const) : (['l', 'r'] as const)).map((side) => ({ x: sideX(n, side), dir: side === 'r' ? 1 : -1, own: n, ys: [...new Set(doorYs(n, pref).map((y) => Math.round(portY(me, n, side, y, sideX(n, side) + (side === 'r' ? 30 : -30)) ?? y)))] }));
      grid ??= gridOf(solid, frames(L), tiles?.full ?? [], tiles?.gap ?? TILE_GAP);
      const way = wayAround(grid, doors(f, y0, dir < 0 ? 'l' : 'r').map((d) => (srcY == null ? d : { ...d, ys: d.ys.slice(0, 1) })), doors(t, y0, dir < 0 ? 'r' : 'l'), tiles ? [tiles.of(f.id), tiles.of(t.id)] : []);
      if (way) {
        const P = simplify(way);
        // each stretch on a lane of its own where there is one
        for (let i = 1; i < P.length - 2; i++) {
          const p = P[i]!, q = P[i + 1]!, flat = Math.abs(p.y - q.y) < 0.5;
          const taken = (d: number, space: number, away: number) =>
            ((d !== 0 || away > 7) && inWay(flat ? { x: p.x, y: p.y + d } : { x: p.x + d, y: p.y }, flat ? { x: q.x, y: q.y + d } : { x: q.x + d, y: q.y }, f, t, true, away)) ||
            (flat
              ? H.some((e) => clash(me, e) && Math.abs(e.y - p.y - d) < space && Math.min(p.x, q.x) < e.x1 && Math.max(p.x, q.x) > e.x0)
              : V.some((e) => clash(me, e) && Math.abs(e.x - p.x - d) < space && Math.min(p.y, q.y) < e.y1 && Math.max(p.y, q.y) > e.y0));
          // away from the screens; full: closer to them, then closer together
          const d = ([[LANE, flat ? 12 : ROOM / 2], [LANE, 7], [LANE / 2, 7]] as const).flatMap(([space, away]) => {
            const most = Math.floor(((tiles?.gap ?? TILE_GAP) / 2 - 6) / space) + (away > 7 ? 4 : 0);
            return Array.from({ length: most + 1 }, (_, k) => k * space).flatMap((x) => (x ? [x, -x] : [0])).filter((x) => !taken(x, space, away)).slice(0, 1);
          })[0] ?? 0;
          if (flat) (p.y += d), (q.y += d);
          else (p.x += d), (q.x += d);
        }
        pts = P;
        addP(me, f, P[0]!.x > f.x ? 'r' : 'l', P[0]!.y);
        addP(me, t, P[P.length - 1]!.x > t.x ? 'r' : 'l', P[P.length - 1]!.y);
      }
    }
    // 3. far away, or a tab bar and similar: up into the band above the map; tab bar lines on their own levels above the others
    if (!pts) {
      const bandStart =
        tiles ? (me.cls === 'base' ? tiles.tops[tiles.of(f.id)]!.y - 34 : tiles.tops[tiles.of(f.id)]!.every) : me.cls === 'base' ? L.top - 34 : (evTop ??= Math.min(L.top - 34, ...H.filter((e) => e.cls === 'base' && e.y < L.top).map((e) => e.y)) - BAND - 8);
      const fwd = dc >= 0;
      const fs = dc >= 0 ? 'r' : 'l', ts = dc > 0 ? 'l' : 'r';
      const gf = dc >= 0 ? f.col : f.col - 1, gt = dc > 0 ? t.col - 1 : t.col;
      const xa = sideX(f, fs), xb = sideX(t, ts);
      const tr = me.merge ? trunks.get(me.merge + '|' + gt + 'u') : undefined;
      const prefF = srcY ?? f.y + PORT_M;
      const prefT = t.y + (t.kind === 'jump' ? t.h / 2 : PORT_M);
      // lanes: near the start in the first gap, near the end in the last one
      const x1guess = fwd ? gapL(gf) + ROOM : gapR(gf) - ROOM;
      const y0 = portY(me, f, fs, prefF, x1guess) ?? prefF;
      const y1 = tr ? tr.y : (portY(me, t, ts, prefT, dc > 0 ? gapR(gt) - ROOM : gapL(gt) + ROOM) ?? prefT);
      let yb: number | null = null;
      for (let k = 0; k < 60; k++) {
        const y = bandStart - k * BAND;
        if (hFree({ cls: me.cls }, y, Math.min(xa, xb) - 40, Math.max(xa, xb) + 40)) {
          yb = y; // a band level is never shared
          break;
        }
      }
      yb ??= bandStart;
      const x1 = laneX(me, gf, dc >= 0, y0, yb) ?? x1guess;
      const x2 = tr ? tr.x : (laneX(me, gt, !(dc > 0), yb, y1) ?? (dc > 0 ? gapR(gt) - ROOM : gapL(gt) + ROOM));
      pts = [{ x: xa, y: y0 }, { x: x1, y: y0 }, { x: x1, y: yb }, { x: x2, y: yb }, { x: x2, y: y1 }, { x: xb, y: y1 }];
      addP(me, f, fs, y0);
      addP(me, t, ts, y1);
      if (me.merge && !tr) trunks.set(me.merge + '|' + gt + 'u', { x: x2, y: y1 });
      l.band = 'top';
    }
    // almost level: no small kink, the start moves to the end's height
    if (pts.length === 4 && f !== t && Math.abs(pts[0]!.y - pts[1]!.y) < 0.5 && Math.abs(pts[0]!.y - pts[3]!.y) < KINK) {
      const y = pts[3]!.y, [lo, hi] = range(f);
      if (y >= lo && y <= hi && !inWay({ x: pts[0]!.x, y }, pts[3]!, f, t)) pts = [{ x: pts[0]!.x, y }, pts[3]!];
    }
    l.P = commit(simplify(pts));
  }
  if (tiles || moved)
    tidy(L, L.lines.filter((l) => l.P.length > 1 && l.level !== 'everywhere' && l.band !== 'top' && l.from !== l.target && !l.target.startsWith('jump:')), solid, range, simplify);
};

export const simplify = (P: Pt[]) => {
  const out: Pt[] = [];
  for (const p of P) {
    const a = out[out.length - 1];
    if (a && Math.abs(a.x - p.x) < 0.5 && Math.abs(a.y - p.y) < 0.5) continue;
    out.push(p);
    // drop a middle point on a straight run
    while (out.length >= 3) {
      const [x, y, z] = out.slice(-3) as [Pt, Pt, Pt];
      if ((Math.abs(x.x - y.x) < 0.5 && Math.abs(y.x - z.x) < 0.5) || (Math.abs(x.y - y.y) < 0.5 && Math.abs(y.y - z.y) < 0.5)) out.splice(out.length - 2, 1);
      else break;
    }
  }
  return out;
};

// ---------- Geometry for drawing ----------
export const trim = (P: Pt[]) => {
  const Q = P.map((p) => ({ ...p })), n = Q.length;
  if (n < 2) return Q;
  const u = (a: Pt, b: Pt) => {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  };
  const a = u(Q[0]!, Q[1]!);
  Q[0] = { x: Q[0]!.x + a.x * HOLD, y: Q[0]!.y + a.y * HOLD };
  const b = u(Q[n - 2]!, Q[n - 1]!);
  Q[n - 1] = { x: Q[n - 1]!.x - b.x * HOLD, y: Q[n - 1]!.y - b.y * HOLD };
  return Q;
};
/**
 * A moved screen can put two corners of a line on the same spot (a zero-length piece). Drop those, and a corner left on a
 * straight run, or the rounded-corner maths divides by zero and the browser drops the whole line (and the arrowhead has no
 * direction). The ends always stay.
 */
export const cleanRoute = (P0: Pt[]): Pt[] => {
  const P = P0.filter((p, i) => i === 0 || i === P0.length - 1 || Math.hypot(p.x - P0[i - 1]!.x, p.y - P0[i - 1]!.y) >= 0.5);
  for (let i = P.length - 2; i >= 1; i--) {
    const a = P[i - 1]!, b = P[i]!, c = P[i + 1]!;
    const flat = Math.abs((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)) < 0.01;
    if (flat || Math.hypot(c.x - b.x, c.y - b.y) < 0.5) P.splice(i, 1);
  }
  return P;
};
export const stepped = (P0: Pt[], r0 = 10) => {
  const P = cleanRoute(P0);
  if (P.length < 2) return P.length ? `M${P[0]!.x},${P[0]!.y}` : '';
  let d = `M${P[0]!.x},${P[0]!.y}`;
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1]!, b = P[i]!, c = P[i + 1]!;
    const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y);
    const r = Math.min(r0, l1 / 2, l2 / 2);
    const u1 = { x: (b.x - a.x) / l1, y: (b.y - a.y) / l1 }, u2 = { x: (c.x - b.x) / l2, y: (c.y - b.y) / l2 };
    d += ` L${b.x - u1.x * r},${b.y - u1.y * r} Q${b.x},${b.y} ${b.x + u2.x * r},${b.y + u2.y * r}`;
  }
  const e = P[P.length - 1]!;
  return d + ` L${e.x},${e.y}`;
};
export const chevron = (P: Pt[]) => {
  const n = P.length, a = P[n - 2]!, e = P[n - 1]!, l = Math.hypot(e.x - a.x, e.y - a.y) || 1;
  const u = { x: (e.x - a.x) / l, y: (e.y - a.y) / l }, p = { x: -u.y, y: u.x };
  return `M${e.x - u.x * 7 + p.x * 4.5},${e.y - u.y * 7 + p.y * 4.5} L${e.x},${e.y} L${e.x - u.x * 7 - p.x * 4.5},${e.y - u.y * 7 - p.y * 4.5}`;
};
export const hitR = (a: Box, b: Box, m = 0) => a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y;
const segBox = (a: Pt, b: Pt, pad = 1): Box => ({ x: Math.min(a.x, b.x) - pad, y: Math.min(a.y, b.y) - pad, w: Math.abs(a.x - b.x) + 2 * pad, h: Math.abs(a.y - b.y) + 2 * pad });

// ---------- Words on lines: in the gaps, never on a frame, never on each other ----------
export const frames = (L: MapLayout): (Box & { id: string; kind: string })[] => [...L.nodes.values()].map((n) => ({ x: n.x, y: n.y, w: n.w, h: n.h, kind: n.kind === 'jump' ? 'card' : 'frame', id: n.id }));
const placeLabels = (L: MapLayout) => {
  const fixed: Box[] = [...frames(L), ...L.caps, ...L.stages.map((s) => s.card), L.title];
  const base = L.lines.filter((l) => l.level !== 'everywhere' && l.kind !== 'next');
  type LineSeg = Box & { line: MapLine };
  const segsOf = (l: MapLine): LineSeg[] => l.S.slice(0, -1).map((a, i) => ({ ...segBox(a, l.S[i + 1]!, 2), line: l }));
  const try1 = (l: MapLine, blockers: Box[], lines: LineSeg[], avoids: (o: MapLine) => boolean): Box | undefined => {
    const w = l.pillW, h = PILL_H, P = l.S;
    // horizontal stretches first (longest first): a pill on a vertical lane spills over the column beside it
    const isH = (i: number) => Math.abs(P[i]!.y - P[i + 1]!.y) < 0.5;
    const len = (i: number) => Math.hypot(P[i + 1]!.x - P[i]!.x, P[i + 1]!.y - P[i]!.y);
    const order = [...Array(Math.max(0, P.length - 1)).keys()].sort((a, b) => Number(isH(b)) - Number(isH(a)) || len(b) - len(a));
    for (const i of order) {
      const a = P[i]!, b = P[i + 1]!, ln = len(i), horiz = isH(i);
      const needLen = (horiz ? w : h) + 16;
      if (ln < needLen) continue;
      const room = (ln - needLen) / 2;
      // only what is near this piece of the line can be in the way
      const strip = { x: Math.min(a.x, b.x) - w / 2, y: Math.min(a.y, b.y) - h / 2, w: Math.abs(a.x - b.x) + w, h: Math.abs(a.y - b.y) + h };
      const near = blockers.filter((q) => hitR(strip, q, 4));
      const nearLines = lines.filter((q) => hitR(strip, q, 1) && avoids(q.line));
      for (let s = 0; s <= room; s += 8)
        for (const sg of s ? [1, -1] : [1]) {
          const t = 0.5 + (sg * s) / ln;
          const c = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
          const bx = { x: c.x - w / 2, y: c.y - h / 2, w, h };
          if (near.some((q) => hitR(bx, q, 4))) continue;
          if (nearLines.some((q) => hitR(bx, q, 1))) continue;
          return bx;
        }
    }
    if (l.loop) {
      const bx = { x: l.loop.x, y: l.loop.y - h / 2, w, h };
      if (!blockers.some((q) => hitR(bx, q, 4))) return bx;
    }
    return undefined;
  };
  // main first, then side paths; each avoids other lines where it can
  const taken: Box[] = [];
  const baseSegs = base.flatMap(segsOf);
  for (const l of base) {
    const avoids = (o: MapLine) => o !== l && !(o.target === l.target && L.nodes.get(o.target)!.kind === 'jump');
    l.pill = try1(l, [...fixed, ...taken], baseSegs, avoids) ?? try1(l, [...fixed, ...taken], [], avoids);
    if (l.pill) taken.push(l.pill);
  }
  // tab bar lines show one page at a time: they avoid the fixed words, the base words and their own page's words
  const bySrc = new Map<string, MapLine[]>();
  for (const l of L.lines.filter((x) => x.level === 'everywhere')) bySrc.set(l.from, [...(bySrc.get(l.from) ?? []), l]);
  for (const list of bySrc.values()) {
    const mine: Box[] = [];
    const segs = [...baseSegs, ...list.flatMap(segsOf)];
    for (const l of list) {
      const avoids = (o: MapLine) => o.level !== 'everywhere' || (o !== l && o.target !== l.target);
      l.pill = try1(l, [...fixed, ...taken, ...mine], segs, avoids) ?? try1(l, [...fixed, ...taken, ...mine], [], avoids);
      if (l.pill) mine.push(l.pill);
    }
  }
};

/** The box to fit: the whole journey, or (topRow) the first page of each column, the cards and the title. */
export const bounds = (L: MapLayout, topRow: boolean): Box => {
  const first = new Set<string>();
  if (topRow)
    for (const n of [...L.nodes.values()].sort((a, b) => a.y - b.y))
      if (n.kind !== 'state' && ![...first].some((id) => L.nodes.get(id)!.col === n.col)) first.add(n.id);
  const inRow = (id: string) => !topRow || first.has(id);
  const r: Box[] = [...frames(L).filter((o) => inRow(o.id)), ...L.caps.filter((c) => inRow(c.id)), L.title];
  if (!topRow)
    for (const l of L.lines) {
      if (l.pill) r.push(l.pill);
      for (const p of l.P) r.push({ x: p.x, y: p.y, w: 1, h: 1 });
    }
  else {
    const bottom = Math.max(...[...first].map((id) => L.nodes.get(id)!.y + L.nodes.get(id)!.h));
    for (const l of L.lines) if (l.level !== 'everywhere' && l.pill && l.pill.y < bottom) r.push(l.pill);
  }
  if (!topRow) r.push(...L.stages);
  r.push({ x: L.colX[0]! - 80, y: L.title.y, w: 1, h: 1 });
  const x0 = Math.min(...r.map((b) => b.x)), y0 = Math.min(...r.map((b) => b.y));
  const x1 = Math.max(...r.map((b) => b.x + b.w)), y1 = Math.max(...r.map((b) => b.y + b.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};

/** The viewer's own check: lines over frames, words over words. Empty lists mean a clean map. */
export const checkLayout = (L: MapLayout) => {
  const out = { lineOverFrame: [] as string[], labelOverlap: [] as string[], labelOverFrame: [] as string[], unplaced: [] as string[] };
  const obs = frames(L);
  const words: (Box & { id: string })[] = [...L.caps.map((c) => ({ ...c, id: `${c.kind}:${c.id}` })), { ...L.title, id: 'title' }];
  for (const l of L.lines) if (l.level !== 'everywhere' && l.pill) words.push({ ...l.pill, id: 'label:' + l.id });
  for (const l of L.lines) {
    if (l.level !== 'everywhere' && !l.pill) out.unplaced.push(`${l.words} (${l.from})`);
    for (let i = 0; i < l.S.length - 1; i++) {
      const a = l.S[i]!, b = l.S[i + 1]!;
      const seg = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
      for (const o of obs)
        if (seg.x < o.x + o.w - 1 && seg.x + seg.w > o.x + 1 && seg.y < o.y + o.h - 1 && seg.y + seg.h > o.y + 1) out.lineOverFrame.push(`${l.words} x ${o.id}`);
    }
  }
  for (let i = 0; i < words.length; i++) {
    for (let j = i + 1; j < words.length; j++) if (hitR(words[i]!, words[j]!)) out.labelOverlap.push(`${words[i]!.id} x ${words[j]!.id}`);
    for (const o of obs) if (hitR(words[i]!, o)) out.labelOverFrame.push(`${words[i]!.id} x ${o.id}`);
  }
  return out;
};
