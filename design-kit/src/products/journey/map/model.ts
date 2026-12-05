// The journey model as the engine writes it , and the cleaning the viewer does
// before drawing: missing lists become empty, columns become 0, 1, 2 ... in their order. What was wrong is listed, never a crash.

export type Reason = { id: string; at?: string | null; words: string; agent: string; who?: string };
export type Mark = { kind: 'timer' | 'outside'; to?: string; ms?: number | null; timeKnown?: boolean; words?: string; newTab?: boolean };
/** `card`: a step that is no screen, drawn as a rectangle with this small title. `tag` and `note`: a quiet word beside its name, and the words behind it. */
export type Extra = { /** the same story again in this journey: 2, 3 ... */ nth?: number;
  card?: string;
  tag?: string;
  note?: string;
  /** What it is or shows (Error, Empty, Outside the app ...), when the journey says it. */
  kind?: string;
  /** It only happens in these situations. */
  situations?: string[];
  /** The story a rectangle opens, such as another map. */
  opens?: string;
};
export type Page = Extra & { id: string; story?: string; col: number; row?: number; states: (Extra & { id: string; story?: string })[]; marks: Mark[] };
export type Link = {
  id: string;
  from: string;
  to: string;
  words?: string;
  /** What is tapped, when it isn't the line's words: a button's words or test id. */
  button?: string;
  level?: string;
  levelWhy?: string;
  kind?: string;
  how?: string;
  sources: string[];
  jump?: string;
};
export type Journey = {
  id: string;
  title: string;
  origin?: 'auto' | 'design';
  /** Written in the project's design/journeys: its steps keep the file's order. */
  written?: boolean;
  /** It starts at a page of the app's main menu or tab bar. */
  menu?: boolean;
  start: string;
  goal?: string | null;
  goalOrigin?: 'auto' | 'design' | null;
  pages: Page[];
  links: Link[];
  jumps: { to: string; via?: string[] }[];
  /** Its stages in order: its own, else from the menu's folders (map/stages.ts). */
  stages?: { title: string; pages: string[]; no?: number }[];
};
export type PageInfo = { id: string; story?: string; title?: string; name?: string; component?: string; patterns?: string[]; states?: string[] };
export type Model = {
  readiness: { level: 'ready' | 'partly' | 'not-ready' | null; items: Reason[] };
  groups: { id?: string; title: string; journeys: string[] }[];
  journeys: Journey[];
  pages: Record<string, PageInfo>;
  links: Link[];
  otherStories: string[];
  notFound: { pattern?: string; story?: string }[];
  notReached: string[];
  reasons: Reason[];
};

type Loose = Record<string, unknown>;
const isObj = (x: unknown): x is Loose => !!x && typeof x === 'object' && !Array.isArray(x);

const extraOf = (x: Loose): Extra => ({
  ...Object.fromEntries(['card', 'tag', 'note', 'kind', 'opens'].flatMap((k) => (x[k] ? [[k, String(x[k])]] : []))),
  ...(Array.isArray(x.situations) && x.situations.length ? { situations: x.situations.map(String) } : {})
});

export const normModel = (raw: unknown): { model: Model | null; problems: string[] } => {
  const problems: string[] = [];
  if (!isObj(raw)) return { model: null, problems: ['there is no model'] };
  const m = { ...raw } as Loose;
  const list = (x: unknown, name: string): unknown[] => {
    if (x == null) return [];
    if (Array.isArray(x)) return x;
    problems.push(`${name} is not a list`);
    return [];
  };
  const journeys = list(m.journeys, 'journeys').filter((j): j is Loose => isObj(j) && j.id != null);
  if (!isObj(m.pages)) {
    if (m.pages != null) problems.push('pages is not a table');
    m.pages = {};
  }
  const out: Model = {
    readiness: { level: null, items: [] },
    groups: list(m.groups, 'groups')
      .filter(isObj)
      .map((g) => ({ ...g, id: g.id == null ? undefined : String(g.id), title: String(g.title ?? g.id ?? ''), journeys: list(g.journeys, "a group's journeys").map(String) })),
    journeys: [],
    pages: m.pages as Record<string, PageInfo>,
    links: list(m.links, 'links') as Link[],
    otherStories: list(m.otherStories, 'otherStories').map(String),
    notFound: list(m.notFound, 'notFound').filter(isObj) as Model['notFound'],
    notReached: list(m.notReached, 'notReached').map(String),
    reasons: list(m.reasons, 'reasons').filter(isObj) as Reason[]
  };
  if (isObj(m.readiness)) {
    const lv = m.readiness.level;
    out.readiness = { level: lv === 'ready' || lv === 'partly' || lv === 'not-ready' ? lv : null, items: list(m.readiness.items, 'readiness items').filter(isObj) as Reason[] };
  }
  for (const j of journeys) {
    const title = String(j.title ?? j.id);
    const pages = list(j.pages, `pages of ${title}`).filter((p): p is Loose => isObj(p) && p.id != null);
    let badCol = false;
    const ps: Page[] = pages.map((p, i) => {
      const col = Number.isFinite(p.col) ? (p.col as number) : ((badCol = true), i);
      return {
        id: String(p.id),
        ...extraOf(p),
        story: p.story == null ? undefined : String(p.story),
        col,
        row: Number.isFinite(p.row) ? (p.row as number) : undefined,
        states: list(p.states, `states of ${p.id}`)
          .filter((x): x is Loose => isObj(x) && x.id != null)
          .map((x) => ({ id: String(x.id), ...extraOf(x), story: x.card ? undefined : String(x.story ?? x.id) })),
        marks: list(p.marks, `marks of ${p.id}`).filter(isObj) as Mark[]
      };
    });
    const shown = new Map<string, number>();
    for (const x of ps.flatMap((p) => [p, ...p.states])) {
      const n = (shown.get(x.story ?? x.id) ?? 0) + 1;
      shown.set(x.story ?? x.id, n);
      if (n > 1) x.nth = n;
    }
    if (badCol) problems.push(`${title}: a page without a column number (placed in walk order)`);
    const cols = [...new Set(ps.map((p) => p.col))].sort((a, b) => a - b);
    for (const p of ps) p.col = cols.indexOf(p.col);
    out.journeys.push({
      ...(j as object),
      id: String(j.id),
      title,
      start: String(j.start ?? ps[0]?.id ?? ''),
      goal: j.goal == null ? null : String(j.goal),
      goalOrigin: (j.goalOrigin as Journey['goalOrigin']) ?? null,
      pages: ps,
      links: list(j.links, `lines of ${title}`)
        .filter((l): l is Loose => isObj(l) && l.from != null && l.to != null)
        .map((l, i) => ({ ...(l as object), id: String(l.id ?? `line-${i}`), from: String(l.from), to: String(l.to), sources: Array.isArray(l.sources) ? l.sources.map(String) : [] }) as Link),
      jumps: list(j.jumps, `other journeys of ${title}`)
        .filter((x): x is Loose => isObj(x) && x.to != null)
        .map((x) => ({ to: String(x.to), via: Array.isArray(x.via) ? x.via.map(String) : [] }))
    });
  }
  return { model: out, problems };
};
