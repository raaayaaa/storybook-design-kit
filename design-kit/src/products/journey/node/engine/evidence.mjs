// Evidence: the one record shape every source writes (ENGINE.md §1). Typedefs, tiny constructors and a validator.
// The engine never cares which source wrote a record; adapters (from-scan, from-crawl) only produce these.

/**
 * A control: the thing that was pressed. Any field may be missing.
 * `name` is the accessible name (an icon-only button has a name and no words); `list` a crawl's sibling-list key.
 * @typedef {{ role?: string, name?: string, words?: string, file?: string, line?: number, persists?: boolean, inNav?: boolean, list?: string, newTab?: boolean }} Control
 */

/**
 * A page or a state of a page.
 * Several sources may write the same story id; the model merges them (component: a name or a file, null = none).
 * @typedef {{ type: 'story', id: string, title: string, name: string, component?: string | null, file?: string,
 *   renders?: 'ok' | 'error', error?: string, missing?: string[] }} StoryRecord
 */

/**
 * An address. `story` is an optional join hint: a source that already joined the address to a story says so.
 * @typedef {{ type: 'route', pattern: string, name?: string, component?: string, file?: string, story?: string,
 *   via: 'route-file' | 'route-table' | 'linking' | 'runtime' }} RouteRecord
 */

/**
 * A move. `from` / `to` are story ids, or addresses ('/plants/fern', '/plants/:id') that the model joins itself.
 * `toAddress` is the concrete address the move went to, when a source knows it (it tells list rows apart).
 * `action` is the handler a control fires ('onWater'). A move with `to: null` only reported its handler; the model
 * finds where it leads from a code move that wires the same handler on the same page.
 * `how: 'redirect'`: the page sent the visitor on while it opened, nothing pressed (a sign-in guard, an old address).
 * @typedef {{ type: 'move', from: string, to: string, control: Control, how: 'push' | 'replace' | 'pop' | 'timer' | 'link' | 'redirect',
 *   source: 'seen' | 'code' | 'storybook' | 'design' | 'hand', file?: string, line?: number, ms?: number,
 *   toAddress?: string, action?: string }} MoveRecord
 */

/**
 * A press that changed the look, not the page. `signature`: sorted [role, accessible name] of the controls and
 * headings it showed; `pageSignature`: the page's own before the press; `fromState`: the hash of the state it was
 * pressed in (a state inside a state). A move may carry `fromState` too: it was pressed inside that state.
 * @typedef {{ type: 'state-seen', at: string, control: Control, change: 'dialog' | 'alert' | 'tree', hash: string,
 *   signature?: [string, string][], pageSignature?: [string, string][], fromState?: string }} StateSeenRecord
 */
/** @typedef {{ type: 'dead', at: string, control: Control }} DeadRecord */
/**
 * A press that left the product: an outside link, or a new tab or window outside it. `to` is only the other site's
 * origin (never a full address). Drawn as a small outside mark on the page, never as a page.
 * @typedef {{ type: 'outside', at: string, control: Control, to?: string, newTab?: boolean }} OutsideRecord
 */
/** A press skipped on purpose: `word` is the harmful word, or null with `why` (press not possible, over the cap). */
/** @typedef {{ type: 'skipped', at: string, control: Control, word: string | null, why?: string }} SkippedRecord */

/**
 * Design data a designer prepared (never app code). Every part is optional: the engine works without any.
 * Journey start / goal: a story id, an address, or a page name ("Watered").
 * @typedef {{ type: 'design', journeys?: { title: string, start: string, goal?: string, group?: string }[],
 *   links?: { from: string, control: string | Control, to: string }[],
 *   groups?: { id?: string, title: string, journeys: string[] }[] }} DesignRecord
 */

/**
 * A gap a source noticed but could not turn into a record above (for example a file type it cannot read).
 * Added to ENGINE.md §1's list: it carries a reason id from reasons.mjs straight into the model.
 * @typedef {{ type: 'gap', reason: string, at?: string, file?: string, line?: number, details?: Record<string, unknown> }} GapRecord
 */

/**
 * A readiness problem a source saw directly (rule 10), for example a clickable box with no role.
 * @typedef {{ type: 'readiness', problem: 'clickable-box-no-role' | 'clickable-box-no-role-or-name' | 'control-no-name' | string,
 *   at: string, words?: string, where?: string, signals?: string[], detail?: string }} ReadinessRecord
 */

/** @typedef {StoryRecord | RouteRecord | MoveRecord | StateSeenRecord | DeadRecord | OutsideRecord | SkippedRecord | DesignRecord | GapRecord | ReadinessRecord} Evidence */

export const story = (id, title, name, more = {}) => ({ type: 'story', id, title, name, ...more });
export const route = (pattern, more = {}) => ({ type: 'route', pattern, via: 'route-file', ...more });
export const move = (from, to, control = {}, more = {}) => ({
  type: 'move',
  from,
  to,
  control: typeof control === 'string' ? { words: control } : control,
  how: 'push',
  source: 'code',
  ...more
});
export const dead = (at, control) => ({ type: 'dead', at, control: typeof control === 'string' ? { words: control } : control });
export const outside = (at, control, more = {}) => ({ type: 'outside', at, control: typeof control === 'string' ? { words: control } : control, ...more });
export const skipped = (at, control, word, why) => ({ type: 'skipped', at, control: typeof control === 'string' ? { words: control } : control, word: word ?? null, ...(why ? { why } : {}) });
export const stateSeen = (at, control, change, hash) => ({ type: 'state-seen', at, control, change, hash });
export const design = (parts = {}) => ({ type: 'design', ...parts });
export const gap = (reason, more = {}) => ({ type: 'gap', reason, ...more });

const NEEDS = {
  story: ['id', 'title'],
  route: ['pattern'],
  move: ['from', 'how', 'source'],
  'state-seen': ['at'],
  dead: ['at'],
  outside: ['at'],
  skipped: ['at'],
  design: [],
  gap: ['reason'],
  readiness: ['at', 'problem']
};

/** The problems with one record (empty = fine). Unknown fields are allowed; unknown types are not. */
export const problemsOf = (r) => {
  if (!r || typeof r !== 'object') return ['not an object'];
  const needs = NEEDS[r.type];
  if (!needs) return [`unknown type "${r?.type}"`];
  const missing = needs.filter((k) => r[k] === undefined || r[k] === '').map((k) => `${r.type} without ${k}`);
  // a move needs somewhere to go, unless it names the handler it fires (the model looks that up)
  if (r.type === 'move' && (r.to === undefined || r.to === null || r.to === '') && !r.action) missing.push('move without to or action');
  return missing;
};

const text = (x) => typeof x === 'string' && x.trim() !== '';
const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/**
 * Design data is hand-made, so it is read part by part: a part that cannot be used is left out (or given its default)
 * and named, the rest is kept. Returns the usable record and the problems, each with the part it came from.
 */
export const cleanDesign = (r) => {
  const problems = [];
  const listOf = (key) => {
    if (r[key] === undefined) return undefined;
    if (Array.isArray(r[key])) return r[key];
    problems.push({ part: r[key], problem: `design ${key} is not a list` });
    return [];
  };
  const keep = (list, check) => list?.filter((x) => { const p = check(x); if (p) problems.push({ part: x, problem: p }); return !p; });
  // a part of a part that cannot be used is dropped (the rest kept) and named
  const drop = (x, key, problem) => { problems.push({ part: x, problem }); const { [key]: _, ...rest } = x; return rest; };
  const empty = (v) => v === undefined || v === null || v === '';
  const journeys = keep(listOf('journeys'), (j) => (!isObject(j) ? 'design journey is not an object' : !text(j.start) ? 'design journey without start' : ''))
    ?.map((j) => {
      let x = { ...j, title: text(j.title) ? j.title : j.start };
      // no goal (null, '') is the same as none given: worked out automatically. A goal that is not a name is left out
      if (empty(x.goal)) { const { goal: _, ...rest } = x; x = rest; }
      else if (!text(x.goal)) x = drop(x, 'goal', 'design journey goal is not a name (left out, worked out automatically)');
      if (!empty(x.group) && !text(x.group)) x = drop(x, 'group', 'design journey group is not a name (left out)');
      return x;
    });
  const links = keep(listOf('links'), (l) =>
    !isObject(l) ? 'design link is not an object'
      : !text(l.from) || !text(l.to) ? 'design link without from or to'
      : l.control !== undefined && typeof l.control !== 'string' && !isObject(l.control) ? 'design link control is not words or a control'
      : isObject(l.control) && ['words', 'role', 'name'].some((k) => l.control[k] !== undefined && typeof l.control[k] !== 'string') ? 'design link control words, role or name is not text'
      : '');
  const groups = keep(listOf('groups'), (g) => (!isObject(g) || !text(g.title) ? 'design group without title' : !empty(g.id) && !text(g.id) ? 'design group id is not a name' : ''))
    ?.map((g) => {
      if (!Array.isArray(g.journeys)) {
        problems.push({ part: g, problem: 'design group without a list of journeys (kept, with none placed in it)' });
        return { ...g, journeys: [] };
      }
      const names = g.journeys.filter(text);
      if (names.length < g.journeys.length) problems.push({ part: g, problem: 'design group journeys that are not names (left out)' });
      return { ...g, journeys: names };
    });
  const clean = { ...r, ...(journeys ? { journeys } : {}), ...(links ? { links } : {}), ...(groups ? { groups } : {}) };
  return { clean, problems };
};

/** Keep the records that are fine; return the others with their problems so a caller can show them. */
export const validate = (records) => {
  const ok = [];
  const bad = [];
  for (const r of records) {
    const p = problemsOf(r);
    if (p.length) { bad.push({ record: r, problems: p }); continue; }
    if (r.type !== 'design') { ok.push(r); continue; }
    const { clean, problems } = cleanDesign(r);
    ok.push(clean);
    for (const x of problems) bad.push({ record: x.part, problems: [x.problem] });
  }
  return { ok, bad };
};
