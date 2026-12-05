// Rule 1, the join: address -> the component it renders -> the story whose meta names that component.
// A title's Default (or first) story is the page; its other stories are its states. Nothing is forced:
// an address with no story stays a page with no story, and every gap gets a reason.
import { reason } from './reasons.mjs';
import { byString, fits, folderOf, isCatchAll, lastPart, paramCount } from './words.mjs';

// folder names that hold whole screens, in a product with no addresses (any language's usual words could be added)
const SCREEN_FOLDER = /^(screens?|pages?|views?)$/i;
const isMain = (s) => s.name === 'Default' || /--default$/.test(s.id);

// Facts two sources must agree on for one story id: a different title or component means two different stories.
const MUST_AGREE = ['title', 'component'];

/** One record per story id: several sources may describe the same story; their facts add up. Disagreements get a reason. */
const mergeStories = (stories, reasons) => {
  const byId = new Map();
  const clash = new Map(); // id -> field -> Set of values
  for (const s of stories) {
    const m = byId.get(s.id);
    if (!m) { byId.set(s.id, { ...s }); continue; }
    for (const k of MUST_AGREE)
      if (m[k] && s[k] && m[k] !== s[k]) {
        const f = clash.get(s.id) ?? new Map();
        f.set(k, (f.get(k) ?? new Set([m[k]])).add(s[k]));
        clash.set(s.id, f);
      }
    for (const k of ['title', 'name', 'component', 'componentFile', 'file', 'error']) if (!m[k] && s[k]) m[k] = s[k];
    if (!m.signature?.length && Array.isArray(s.signature) && s.signature.length) m.signature = s.signature;
    if (s.renders === 'error' || !m.renders) m.renders = s.renders ?? m.renders;
    if (s.missing) m.missing = [...new Set([...(m.missing ?? []), ...s.missing])];
  }
  // the value used does not depend on the order of the sources: the first by name
  for (const [id, fields] of clash) {
    const m = byId.get(id);
    const sorted = [...fields].sort((a, b) => byString(a[0], b[0])).map(([k, v]) => [k, [...v].sort(byString)]);
    for (const [k, v] of sorted) m[k] = v[0];
    reasons.push(reason('story-conflict', {
      at: id,
      fields: sorted.map(([k]) => k),
      values: sorted.map(([k, v]) => `${k} ${v.map((x) => `"${x}"`).join(' / ')}`).join('; '),
      used: sorted.map(([k, v]) => `${k} "${v[0]}"`).join(', ')
    }));
  }
  return [...byId.values()];
};

/** Stories by title, in the order the evidence lists them. */
const groupsOf = (stories) => {
  const groups = new Map();
  for (const s of stories) {
    if (!groups.has(s.title)) groups.set(s.title, { title: s.title, stories: [], component: '', componentFile: '', file: undefined });
    const g = groups.get(s.title);
    g.stories.push(s);
    if (!g.component && s.component) g.component = s.component;
    if (!g.componentFile && s.componentFile) g.componentFile = s.componentFile;
    if (!g.file && s.file) g.file = s.file;
  }
  for (const g of groups.values()) g.main = g.stories.find(isMain) ?? g.stories[0];
  return [...groups.values()];
};

// When several titles show the same component: the one named like the component, then the one with a Default story,
// then the one with more stories, then by title.
const flat = (s) => (s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const namedLike = (g) => Number(!!g.component && flat(lastPart(g.title)) === flat(g.component));
const best = (groups) =>
  [...groups].sort((a, b) => namedLike(b) - namedLike(a) || Number(isMain(b.main)) - Number(isMain(a.main)) || b.stories.length - a.stories.length || byString(a.title, b.title))[0];

/**
 * @param {{ stories: object[], routes: object[], moves?: { from: string, to: string }[], seeds?: string[], seenAt?: Set<string> }} input
 *   moves: every move's ends; seeds: story ids design data names as journey starts or goals; seenAt: address
 *   patterns the running app was seen on (a crawl's moves and presses)
 * @returns {{ pages: Map<string, object>, pageOf: Map<string, string>, resolve: (x: string) => object, other: string[], reasons: object[] }}
 */
export const join = ({ stories: records, routes, moves = [], seeds = [], seenAt = new Set() }) => {
  const reasons = [];
  const stories = mergeStories(records, reasons);
  const groups = groupsOf(stories);
  const groupOfStory = new Map(groups.flatMap((g) => g.stories.map((s) => [s.id, g])));
  const pages = new Map();
  const pageOfGroup = new Map();
  const patternPage = new Map();

  const pageFor = (g) => {
    if (!pageOfGroup.has(g)) {
      const page = { id: g.main.id, story: g.main.id, title: g.title, name: lastPart(g.title), component: g.component, patterns: [], states: g.stories.filter((s) => s !== g.main).map((s) => s.id) };
      pages.set(page.id, page);
      pageOfGroup.set(g, page);
    }
    return pageOfGroup.get(g);
  };

  // 1. addresses to pages. Several records for one pattern (two sources, or one source twice) add up: the title each
  // joins to is found per record; when they point to different titles, one is picked the same way whatever the
  // order of the evidence (best() below, then by title), and that is a gap
  const groupOfRoute = (r) => {
    const g = r.story ? groupOfStory.get(r.story) : undefined;
    if (g) return g;
    if (!r.component && !r.componentFile) return undefined;
    const hits = groups.filter((x) => (r.component && x.component === r.component) || (r.componentFile && x.componentFile === r.componentFile));
    return hits.length ? best(hits) : undefined;
  };
  const byPattern = new Map();
  // rule 19 (round 2): a catch-all address is a "not found" note, never a page (its story, if any, is no page either)
  const notFound = new Map();
  for (const r of routes) {
    if (isCatchAll(r.pattern)) { const g = groupOfRoute(r); if (!notFound.has(r.pattern) || g) notFound.set(r.pattern, { pattern: r.pattern, ...(g ? { story: g.main.id } : {}) }); continue; }
    byPattern.set(r.pattern, [...(byPattern.get(r.pattern) ?? []), r]);
  }
  for (const [pattern, list] of [...byPattern].sort((a, b) => byString(a[0], b[0]))) {
    const found = [...new Set(list.map(groupOfRoute).filter(Boolean))];
    const g = found.length > 1 ? best(found) : found[0];
    if (found.length > 1)
      reasons.push(reason('route-conflict', { at: pattern, pattern, pages: found.map((x) => x.main.id).sort(byString), page: g.main.id }));
    // the address's other facts (name, component, file): each record adds what the others lack, in a fixed order
    const r = {};
    for (const x of [...list].sort((a, b) => byString(JSON.stringify(a), JSON.stringify(b))))
      for (const [k, v] of Object.entries(x)) if (r[k] === undefined && v !== undefined) r[k] = v;
    if (g) {
      const page = pageFor(g);
      page.patterns.push(r.pattern);
      patternPage.set(r.pattern, page.id);
    } else {
      pages.set(r.pattern, { id: r.pattern, story: null, title: r.pattern, name: r.name ?? r.pattern, component: r.component ?? '', patterns: [r.pattern], states: [] });
      patternPage.set(r.pattern, r.pattern);
      reasons.push(reason('address-no-story', { at: r.pattern, pattern: r.pattern, component: r.component, file: r.file }));
    }
  }

  // 1b. an address the running app was seen on that no route lists is a page too: a frame with no story yet
  const listed = [...patternPage.keys()];
  for (const a of [...seenAt].sort(byString)) {
    if (isCatchAll(a)) { if (!notFound.has(a)) notFound.set(a, { pattern: a }); continue; }
    if (patternPage.has(a) || listed.some((p) => fits(p, a))) continue;
    pages.set(a, { id: a, story: null, title: a, name: a, component: '', patterns: [a], states: [] });
    patternPage.set(a, a);
    reasons.push(reason('seen-no-story', { at: a, pattern: a }));
  }

  // 2. other titles that show a page's component: their stories are that page's states (and that is a gap)
  for (const [g, page] of [...pageOfGroup]) {
    if (!g.component && !g.componentFile) continue;
    const same = (x) => (g.component && x.component === g.component) || (g.componentFile && x.componentFile === g.componentFile);
    const split = groups.filter((x) => x !== g && !pageOfGroup.has(x) && same(x));
    if (!split.length) continue;
    for (const x of split) {
      for (const s of x.stories) page.states.push(s.id);
      pageOfGroup.set(x, page);
    }
    reasons.push(reason('states-split', { at: page.id, titles: [g.title, ...split.map((x) => x.title)], component: g.component || g.componentFile, title: g.title }));
  }

  // 3. rule 10: other titles are pages only when a move from a page reaches them (a sheet, a screen reached by name),
  // or design data names them. A story that only sends moves (a tab bar, a button, a kit page) is never a page.
  // In a product with no addresses at all, the screen stories by folder are the pages to start from (a folder
  // named screens, pages or views), else the stories other stories move to.
  const noAddresses = !pages.size;
  if (noAddresses) {
    const screens = groups.filter((g) => folderOf(g.title).split('/').some((f) => SCREEN_FOLDER.test(f.trim())));
    if (screens.length) for (const g of screens) pageFor(g);
    else for (const m of moves) if (groupOfStory.has(m.from) && groupOfStory.has(m.to) && groupOfStory.get(m.from) !== groupOfStory.get(m.to)) pageFor(groupOfStory.get(m.to));
  }
  for (const x of seeds) if (groupOfStory.has(x)) pageFor(groupOfStory.get(x));
  const listedPatterns = [...patternPage.keys()];
  const pageOfEnd = (x) => {
    if (groupOfStory.has(x)) return pageOfGroup.get(groupOfStory.get(x))?.id;
    if (pages.has(x)) return x;
    if (typeof x === 'string' && x.startsWith('/')) return patternPage.get(patternPage.has(x) ? x : listedPatterns.find((p) => fits(p, x)));
    return undefined;
  };
  for (let grew = true; grew;) {
    grew = false;
    for (const m of moves) {
      const g = groupOfStory.get(m.to);
      if (g && !pageOfGroup.has(g) && pageOfEnd(m.from)) { pageFor(g); grew = true; }
    }
  }

  // 4. a routed page outside the folder where most routed pages sit
  const routed = [...pages.values()].filter((p) => p.story && p.patterns.length);
  const folders = new Map();
  for (const p of routed) folders.set(folderOf(p.title), (folders.get(folderOf(p.title)) ?? 0) + 1);
  const [folder, count] = [...folders].sort((a, b) => b[1] - a[1] || byString(a[0], b[0]))[0] ?? [];
  if (routed.length >= 3 && count * 2 > routed.length)
    for (const p of routed)
      if (folderOf(p.title) !== folder) reasons.push(reason('page-only-component', { at: p.id, pattern: p.patterns[0], title: p.title, folder }));

  // 5. stories that cannot be joined, stories that error
  // no component: no source names one. A pass that only knows the component's file still counts as a component.
  for (const g of groups) if (!g.component && !g.componentFile) reasons.push(reason('story-no-component', { at: g.main.id, file: g.file }));
  for (const s of stories) if (s.renders === 'error') reasons.push(reason('story-error', { at: s.id, error: s.error }));

  const pageOf = new Map();
  for (const p of pages.values()) {
    if (p.story) pageOf.set(p.story, p.id);
    for (const s of p.states) pageOf.set(s, p.id);
  }
  const other = stories.filter((s) => !pageOf.has(s.id)).map((s) => s.id).sort(byString);
  const storyIds = new Set(stories.map((s) => s.id));

  // An address pattern for a concrete address: the plainer pattern wins ('/plants/new' over '/plants/:id').
  const patterns = [...patternPage.keys()];
  const patternOf = (address) =>
    patternPage.has(address)
      ? address
      : patterns.filter((p) => fits(p, address)).sort((a, b) => paramCount(a) - paramCount(b) || byString(a, b))[0];

  /** Any endpoint -> { kind: 'page', page, state? } | { kind: 'previous' } | { kind: 'not-a-page', story } | { kind: 'unknown', address }. */
  const resolve = (x) => {
    if (x === '(previous)') return { kind: 'previous' };
    if (pageOf.has(x)) {
      const page = pageOf.get(x);
      return { kind: 'page', page, state: pages.get(page).story === x ? undefined : x };
    }
    if (pages.has(x)) return { kind: 'page', page: x };
    if (notFound.has(x)) return { kind: 'not-a-page', story: x }; // a catch-all address: a note, its lines are none
    if (typeof x === 'string' && x.startsWith('/')) {
      const p = patternOf(x);
      return p ? { kind: 'page', page: patternPage.get(p), pattern: p } : { kind: 'unknown', address: x };
    }
    const byName = [...pages.values()].filter((p) => p.name.toLowerCase() === String(x).toLowerCase());
    if (byName.length === 1) return { kind: 'page', page: byName[0].id };
    // a story that is no page (a component, a kit page): its moves belong to the pages that show it
    return storyIds.has(x) ? { kind: 'not-a-page', story: x } : { kind: 'unknown', address: x };
  };

  return { pages, pageOf, resolve, other, reasons, notFound: [...notFound.values()].sort((a, b) => byString(a.pattern, b.pattern)) };
};
