// Rules 6 (main), 7 and 8: journeys. Each journey walks forward from its start over links that are not
// 'everywhere'; a link to another journey's start is a jump, not a page. The main line is the shortest way from the
// start to the goal. Journeys, goals and groups come from design data when it has them, otherwise they are derived.
import { reason } from './reasons.mjs';
import { byString, folderOf, isData, shown, slug, topOf } from './words.mjs';

// a journey id from its title, any script's letters and marks kept (story ids keep the story tool's own form)
const journeySlug = (t) => String(t).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
const MAX_STEPS = 20000; // a cap for the longest-walk search on big products

const shortest = (a, b) => a.split('/').filter(Boolean).length - b.split('/').filter(Boolean).length || a.length - b.length || byString(a, b);

// levels that say a control is the product's main navigation (a tab bar, a side menu, a header that stays)
const NAV_WHY = /^(tab|inside navigation|still on screen after the move|same words to the same page from \d+ pages)$/;

/**
 * Default journeys from the main navigation (rule 11, round 2): when everywhere-level controls that are not back or a
 * redirect lead to the same page from most pages (at least half the pages with lines, counting that page, and at
 * least two), each such destination starts a journey, plainest address first. Else none.
 */
const navStarts = (pages, links, firstAt) => {
  const withLines = new Set(links.filter((l) => l.toPage && l.to !== '(previous)').map((l) => l.fromPage));
  const by = new Map();
  for (const l of links) {
    if (l.level !== 'everywhere' || l.kind === 'back' || l.kind === 'redirect' || !l.toPage || !pages.has(l.toPage) || !NAV_WHY.test(l.levelWhy ?? '')) continue;
    const x = by.get(l.toPage) ?? { from: new Set(), order: firstAt.get(l.toPage) ?? Infinity, words: [] };
    x.from.add(l.fromPage);
    x.words.push(l.words);
    by.set(l.toPage, x);
  }
  const most = (page, x) => x.from.size >= 2 && (x.from.size + Number(withLines.has(page))) * 2 >= withLines.size;
  const addr = (page) => pages.get(page).patterns.slice().sort(shortest)[0];
  // the plainest address first (as for address groups), then where the evidence first shows it, then by id
  const nav = [...by].filter(([page, x]) => most(page, x)).sort((a, b) =>
    (addr(a[0]) && addr(b[0]) ? shortest(addr(a[0]), addr(b[0])) : Number(!addr(a[0])) - Number(!addr(b[0]))) || a[1].order - b[1].order || byString(a[0], b[0]));
  return nav.length >= 2 ? nav.map(([page, x]) => ({ page, words: mostUsed(x.words) })) : [];
};

/** The app's menu when only some pages show it: three or more starts that each link to all the others, by the same words. */
const menuStarts = (starts, links) => {
  const words = new Map(); // "from>to" -> the words of its controls
  for (const l of links) {
    if (l.kind === 'back' || l.kind === 'redirect' || !shown(l.words)) continue;
    const key = `${l.fromPage}>${l.toPage}`;
    words.set(key, (words.get(key) ?? new Set()).add(shown(l.words)));
  }
  let menu = [...new Set(starts)];
  const missing = (p) => menu.filter((q) => q !== p && !(words.has(`${p}>${q}`) && words.has(`${q}>${p}`))).length;
  for (let worst; menu.length >= 3 && (worst = Math.max(...menu.map(missing))); ) {
    const out = menu.findLast((p) => missing(p) === worst);
    menu = menu.filter((p) => p !== out);
  }
  const sameWords = (to) => {
    const [first, ...rest] = menu.filter((p) => p !== to).map((p) => words.get(`${p}>${to}`));
    return [...first].some((w) => rest.every((x) => x.has(w)));
  };
  return new Set(menu.length >= 3 && menu.every(sameWords) ? menu : []);
};

/** The words used most often (ties by text), leaving out data parts and empty words. */
const mostUsed = (list) => {
  const n = new Map();
  for (const w of list.map(shown).filter((w) => w && !isData(w) && !/\(and \d+ more\)$/.test(w))) n.set(w, (n.get(w) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || byString(a[0], b[0]))[0]?.[0] ?? '';
};

/**
 * A journey's title from its start page: the page's story title, else the words of the controls that lead to it,
 * else the fixed parts of its address; never "x" or "/".
 */
const titleOf = (page, links, words = '') => {
  if (page.story) return page.name;
  const into = mostUsed(links.filter((l) => l.toPage === page.id && l.kind !== 'back' && l.kind !== 'redirect').map((l) => l.words));
  const fixed = (page.patterns[0] ?? '').split('/').filter((x) => x && !/^[:[*]/.test(x)).join(' ');
  return words || into || fixed || '';
};

/** Default journeys: one per top-level address group, starting at its shortest address; else story folders; else entry pages. */
const autoStarts = (pages, forward) => {
  const routed = [...pages.values()].filter((p) => p.patterns.length);
  if (routed.length) {
    const groups = new Map();
    for (const p of routed) for (const pat of p.patterns) {
      const top = topOf(pat);
      if (!groups.has(top) || shortest(pat, groups.get(top).pat) < 0) groups.set(top, { pat, page: p.id });
    }
    const seen = new Set();
    return [...groups.values()].sort((a, b) => shortest(a.pat, b.pat)).filter((g) => !seen.has(g.page) && seen.add(g.page)).map((g) => g.page);
  }
  const incoming = new Map();
  for (const p of pages.keys()) for (const l of forward(p)) incoming.set(l.toPage, [...(incoming.get(l.toPage) ?? []), p]);
  const folders = new Map();
  for (const p of pages.values()) folders.set(folderOf(p.title), [...(folders.get(folderOf(p.title)) ?? []), p]);
  if (folders.size >= 2)
    return [...folders.values()].map((list) => {
      const inFolder = (id) => (incoming.get(id) ?? []).filter((q) => list.some((x) => x.id === q)).length;
      return [...list].sort((a, b) => inFolder(a.id) - inFolder(b.id) || byString(a.title, b.title))[0].id;
    }).sort(byString);
  const entries = [...pages.keys()].filter((id) => !(incoming.get(id) ?? []).length).sort(byString);
  return entries.length ? entries : [...pages.keys()].sort(byString).slice(0, 1);
};

/**
 * Walk forward from the start; stop only at other journeys' starts (they are jumps). The goal decides the main line,
 * never where the walk ends: pages reached after it are the journey's too (branch). Pages in walk order with depth.
 */
const walk = (start, otherStarts, forward) => {
  const depth = new Map([[start, 0]]);
  const queue = [start];
  while (queue.length) {
    const p = queue.shift();
    for (const l of forward(p)) {
      const q = l.toPage;
      if (otherStarts.has(q) || depth.has(q)) continue;
      depth.set(q, depth.get(p) + 1);
      queue.push(q);
    }
  }
  return depth;
};

// Of several links from one page to the next, the one the main line uses: not a list row, then the most sources, then the id.
const bestOf = (list) => [...list].sort((a, b) => Number(a.kind === 'list') - Number(b.kind === 'list') || b.sources.length - a.sources.length || byString(a.id, b.id))[0];

/**
 * Shortest page path start -> goal, first without list rows (a pick from many is rarely the designed path).
 * Returns the pages and the ids of the links that make it (one link per step, even when two controls go the same way).
 */
const mainPath = (start, goal, inside, forward) => {
  for (const allowRows of [false, true]) {
    const prev = new Map([[start, null]]);
    const queue = [start];
    while (queue.length && !prev.has(goal)) {
      const p = queue.shift();
      const usable = forward(p).filter((l) => (allowRows || l.kind !== 'list') && inside.has(l.toPage));
      for (const l of usable) {
        if (prev.has(l.toPage)) continue;
        prev.set(l.toPage, { from: p, link: bestOf(usable.filter((x) => x.toPage === l.toPage)) });
        queue.push(l.toPage);
      }
    }
    if (prev.has(goal)) {
      const path = [];
      const linkIds = new Set();
      for (let p = goal; p !== start; p = prev.get(p).from) { path.unshift(p); linkIds.add(prev.get(p).link.id); }
      path.unshift(start);
      return { path, linkIds, allowRows };
    }
  }
  return null;
};

/**
 * The automatic goal: the end of the longest simple walk; when several, the one with a timer, else the only real end.
 * A walk ends at a page with no way on to a new page. A real end has no way on inside the journey at all: none, or
 * only to other journeys' starts or back to this journey's own start ("Start over"). A page whose ways on lead back into
 * the middle of the walk (a cycle A -> B -> A) is an end of that walk only, so it never wins a tie against a real end.
 */
const autoGoal = (start, otherStarts, forward, marks) => {
  let best = 0;
  let ends = new Set();
  let steps = 0;
  const onPath = new Set([start]);
  const dfs = (p, len) => {
    if (++steps > MAX_STEPS) return;
    let moved = false;
    for (const q of new Set(forward(p).map((l) => l.toPage))) {
      if (onPath.has(q) || otherStarts.has(q)) continue;
      moved = true;
      onPath.add(q);
      dfs(q, len + 1);
      onPath.delete(q);
    }
    if (!moved && len > 0) {
      if (len > best) { best = len; ends = new Set([p]); }
      else if (len === best) ends.add(p);
    }
  };
  dfs(start, 0);
  const candidates = [...ends].sort(byString);
  if (candidates.length === 1) return { goal: candidates[0], candidates };
  const timed = candidates.filter((p) => (marks.get(p) ?? []).some((m) => m.kind === 'timer'));
  if (timed.length === 1) return { goal: timed[0], candidates };
  const realEnds = candidates.filter((p) => forward(p).every((l) => otherStarts.has(l.toPage) || l.toPage === start));
  if (realEnds.length === 1) return { goal: realEnds[0], candidates };
  return { goal: null, candidates };
};

/**
 * @param {{ pages: Map, links: object[], marks: Map, resolve: Function, design: { journeys: object[], groups: object[] }, firstAt?: Map<string, number> }} input
 */
export const buildJourneys = ({ pages, links, marks, resolve, design, firstAt = new Map() }) => {
  const reasons = [];
  const out = new Map();
  // ways forward: not everywhere, and to another page (a line to one of the page's own states is no step)
  for (const l of links) if (l.toPage && l.level !== 'everywhere' && l.toPage !== l.fromPage) out.set(l.fromPage, [...(out.get(l.fromPage) ?? []), l]);
  const forward = (p) => out.get(p) ?? [];
  const pageId = (x) => { const r = resolve(x); return r.kind === 'page' ? r.page : null; };

  // which journeys: design data first, else derived
  let specs = (design.journeys ?? []).map((j) => {
    const start = pageId(j.start);
    if (!start) reasons.push(reason('start-not-found', { at: j.start, title: j.title, start: j.start }));
    // a goal the design data names but no page matches stays unresolved, with a reason; never another goal instead
    const goal = j.goal ? pageId(j.goal) : undefined;
    if (start && j.goal && !goal) reasons.push(reason('goal-not-found', { at: start, title: j.title, goal: j.goal }));
    return { title: j.title, start, goal, goalAsked: !!j.goal, group: j.group, origin: 'design' };
  }).filter((j) => j.start);
  if (!specs.length) {
    const nav = navStarts(pages, links, firstAt);
    specs = nav.length
      ? nav.map((x) => ({ title: titleOf(pages.get(x.page), links, x.words), start: x.page, origin: 'auto', from: 'navigation' }))
      : autoStarts(pages, forward).map((start) => ({ title: titleOf(pages.get(start), links), start, origin: 'auto' }));
    // screens the main navigation never reaches (signing in, onboarding, a flow opened from outside): their own
    // journeys, from their entry points, so no screen with a story is left out
    if (nav.length) {
      const reached = new Set(specs.flatMap((x) => [...walk(x.start, new Set(), forward).keys()]));
      const rest = new Map([...pages].filter(([id, p]) => !reached.has(id) && p.story));
      if (rest.size) for (const start of autoStarts(rest, forward)) specs.push({ title: titleOf(pages.get(start), links), start, origin: 'auto', from: 'entry' });
    }
  }

  const starts = new Map();
  const ids = new Set();
  for (const s of specs) {
    // never "x": a title with no letters or digits gets a numbered id (and that number as its title)
    // letters and digits of any script count (a title in Arabic or Chinese stays as it is)
    const named = /[\p{L}\p{N}]/u.test(s.title ?? '');
    const base = named ? journeySlug(s.title) : `journey-${specs.indexOf(s) + 1}`;
    if (!named) s.title = `Journey ${specs.indexOf(s) + 1}`;
    let id = base;
    for (let n = 2; ids.has(id); n++) id = `${base}-${n}`;
    ids.add(id);
    s.id = id;
    if (!starts.has(s.start)) starts.set(s.start, id);
  }

  const fromMenu = specs.filter((s) => s.from === 'navigation').map((s) => s.start);
  const menu = fromMenu.length ? new Set(fromMenu) : menuStarts(starts.keys(), links);

  // phase 1, per journey: its goal and its main line (the walk here stops only at other journeys' starts)
  const planned = specs.map((s) => {
    const otherStarts = new Set([...starts.keys()].filter((p) => p !== s.start));
    let goal = s.goal ?? null;
    let goalOrigin = goal ? 'design' : null;
    if (!goal && !s.goalAsked) {
      const auto = autoGoal(s.start, otherStarts, forward, marks);
      if (auto.goal) { goal = auto.goal; goalOrigin = 'auto'; }
      else reasons.push(reason('goal-unclear', { at: s.start, title: s.title, start: s.start, candidates: auto.candidates.length ? auto.candidates : 'none' }));
    }
    const inside = new Set(walk(s.start, otherStarts, forward).keys());
    const main = goal && inside.has(goal) ? mainPath(s.start, goal, inside, forward) : null;
    if (goal && !main) reasons.push(reason('goal-unclear', { at: s.start, title: s.title, start: s.start, candidates: `${goal} (not reached)` }));
    return { s, otherStarts, goal, goalOrigin, main };
  });
  // a page on a journey's main line belongs to that journey: another journey that reaches it (past its own goal, or
  // by a side path) jumps there, the way it jumps to another journey's start. The first journey in order claims it.
  const claimedBy = new Map();
  for (const x of planned) for (const p of x.main?.path ?? []) if (!claimedBy.has(p)) claimedBy.set(p, x.s.id);
  // every journey's goal, even one its own walk could not reach (a broken path): the goal page is that journey's
  const goalOf = new Map();
  for (const x of planned) if (x.goal && x.goal !== x.s.start && !goalOf.has(x.goal)) goalOf.set(x.goal, x.s.id);

  // phase 2, per journey: the walk (rule 7, past the goal: rule 8 round 2), pages, links and jumps
  const walked = planned.map(({ s, otherStarts, goal, goalOrigin, main }) => {
    const ownMain = new Set(main?.path ?? []);
    const jumpTo = new Map([...otherStarts].map((p) => [p, starts.get(p)]));
    for (const [p, j] of claimedBy) if (j !== s.id && !ownMain.has(p) && p !== s.start && !jumpTo.has(p)) jumpTo.set(p, j);
    for (const [p, j] of goalOf) if (j !== s.id && !ownMain.has(p) && p !== s.start && !jumpTo.has(p)) jumpTo.set(p, j);
    // past the goal (pages the walk reaches only through it): a page that leads on to another journey's goal is on
    // that journey's way, so this one jumps there (its own start and main line are not walked through)
    if (goal && goal !== s.start) {
      const before = new Set(walk(s.start, new Set([...jumpTo.keys(), goal]), forward).keys());
      const past = [...walk(s.start, new Set(jumpTo.keys()), forward).keys()].filter((p) => p !== goal && !before.has(p));
      for (const p of past) {
        const seen = new Set([p]);
        const queue = [p];
        let to;
        while (queue.length && !to) {
          for (const l of forward(queue.shift())) {
            const q = l.toPage;
            if (seen.has(q) || q === s.start || ownMain.has(q)) continue;
            seen.add(q);
            if (goalOf.has(q) && goalOf.get(q) !== s.id) { to = goalOf.get(q); break; }
            queue.push(q);
          }
        }
        if (to) jumpTo.set(p, to);
      }
    }
    const depth = walk(s.start, new Set(jumpTo.keys()), forward);
    return { s, goal, goalOrigin, main, jumpTo, depth, inside: new Set(depth.keys()) };
  });
  // a page's home journey: the first whose walk has it (its start, else the first in order). An everywhere line (a tab,
  // a header link) to a page inside another journey is a jump there (rule 9 round 2), never dropped
  const homeOf = new Map();
  for (const w of walked) if (!homeOf.has(w.s.start)) homeOf.set(w.s.start, w.s.id); // the same as starts: the first
  for (const w of walked) for (const p of w.inside) if (!homeOf.has(p)) homeOf.set(p, w.s.id);

  const journeys = walked.map(({ s, goal, goalOrigin, main, jumpTo, depth, inside }) => {
    const col = new Map(depth);
    main?.path.forEach((p, i) => col.set(p, i));
    const onMain = main?.linkIds ?? new Set();
    const onMainPage = new Set(main?.path ?? []);
    const walkPos = new Map([...depth.keys()].map((p, i) => [p, i]));
    const pagesOut = [...depth.keys()]
      .sort((a, b) => col.get(a) - col.get(b) || Number(!onMainPage.has(a)) - Number(!onMainPage.has(b)) || walkPos.get(a) - walkPos.get(b))
      .map((id) => {
        const p = pages.get(id);
        return { id, story: p.story, col: col.get(id), states: p.states.map((x) => ({ id: x, story: x })), marks: marks.get(id) ?? [] };
      });
    // item 20: pages that share a column get an explicit row, top to bottom (main line first, then walk order)
    const rows = new Map();
    for (const p of pagesOut) { p.row = rows.get(p.col) ?? 0; rows.set(p.col, p.row + 1); }
    // a layout's links are on every page inside it: one line each, from the first page of the map that has them
    const shellFrom = new Map();
    const shellKey = (l) => (l.moves?.every((m) => m.shell) ? `${l.kind === 'redirect' ? 'redirect' : l.keys.join()}>${l.to}` : null);
    for (const p of depth.keys()) for (const l of links) if (l.fromPage === p && shellKey(l) && !shellFrom.has(shellKey(l))) shellFrom.set(shellKey(l), p);
    const own = links
      .filter((l) => !shellKey(l) || shellFrom.get(shellKey(l)) === l.fromPage)
      .filter((l) => inside.has(l.fromPage) && (l.to === '(previous)' || inside.has(l.toPage) || jumpTo.has(l.toPage) || (homeOf.has(l.toPage) && homeOf.get(l.toPage) !== s.id)))
      .map((l) => {
        const isMain = onMain.has(l.id);
        const jump = !inside.has(l.toPage) ? jumpTo.get(l.toPage) ?? homeOf.get(l.toPage) : undefined;
        return strip({ ...l, level: isMain ? 'main' : l.level, ...(jump ? { jump } : {}) });
      });
    const jumps = new Map();
    for (const l of own) if (l.jump) jumps.set(l.jump, [...(jumps.get(l.jump) ?? []), l.id]);
    return {
      id: s.id, title: s.title, origin: s.origin, ...(menu.has(s.start) ? { menu: true } : {}), start: s.start, goal, goalOrigin, group: s.group,
      pages: pagesOut, links: own,
      jumps: [...jumps].sort((a, b) => byString(a[0], b[0])).map(([to, via]) => ({ to, via: via.sort(byString) }))
    };
  });

  // rule 8: groups. Design data regroups; else the group a design journey names; else the start page's story folder
  const groups = new Map();
  const put = (title, id, journeyId) => {
    const key = id ?? slug(title);
    if (!groups.has(key)) groups.set(key, { id: key, title, journeys: [] });
    if (!groups.get(key).journeys.includes(journeyId)) groups.get(key).journeys.push(journeyId);
  };
  const placed = new Set();
  for (const g of design.groups ?? []) for (const name of g.journeys ?? []) {
    const j = journeys.find((x) => x.id === name || x.title === name);
    if (j && !placed.has(j.id)) { put(g.title, g.id, j.id); placed.add(j.id); }
  }
  for (const j of journeys) if (!placed.has(j.id)) put(j.group ?? (folderOf(pages.get(j.start).title) || 'Journeys'), undefined, j.id);
  for (const j of journeys) delete j.group;

  const reached = new Set(journeys.flatMap((j) => j.pages.map((p) => p.id)));
  const notReached = [...pages.keys()].filter((id) => !reached.has(id)).sort(byString);
  for (const id of notReached) reasons.push(reason('not-reached', { at: id }));
  return { journeys, groups: [...groups.values()].sort((a, b) => byString(a.title, b.title)), notReached, reasons };
};

// The model keeps links small: the raw moves and the inner keys stay inside the engine.
const strip = ({ moves, keys, fromPage, toPage, ...l }) => l;
export const publicLink = strip;
