// buildModel(evidence[]) -> the journey model (ENGINE.md §2), by the rules of §3 in order.
// Pure and deterministic: no I/O, same evidence in, same model out. Design data is optional; without it every
// journey, goal and group is derived and marked origin 'auto'.
import { validate } from './evidence.mjs';
import { join } from './join.mjs';
import { buildLinks, controlKey } from './links.mjs';
import { buildJourneys, publicLink } from './journeys.mjs';
import { readiness } from './readiness.mjs';
import { isReadiness, reason } from './reasons.mjs';
import { byString } from './words.mjs';
import { storyOfState } from './states.mjs';

const of = (records, type) => records.filter((r) => r.type === type);
const words = (c) => (typeof c === 'string' ? c : c?.words ?? '');
// A control as a reason names it: its words, else its accessible name, else its role (an icon-only button)
const label = (c) => words(c) || (typeof c === 'object' && c?.name) || (typeof c === 'object' && c?.role ? `a ${c.role} with no name` : '');

/** @param {import('./evidence.mjs').Evidence[]} evidence */
export const buildModel = (evidence) => {
  const { ok, bad } = validate(evidence);
  const designs = of(ok, 'design');
  const design = {
    journeys: designs.flatMap((d) => d.journeys ?? []),
    groups: designs.flatMap((d) => d.groups ?? []),
    links: designs.flatMap((d) => d.links ?? [])
  };
  // design links are moves like any other, from the source 'design'
  const handlerOnly = of(ok, 'move').filter((m) => !m.to);
  const moves = [
    ...of(ok, 'move').filter((m) => m.to),
    ...design.links.map((l) => ({ type: 'move', from: l.from, to: l.to, control: typeof l.control === 'string' ? { words: l.control } : l.control ?? {}, how: 'link', source: 'design' }))
  ];

  // rule 1. Addresses the running app was seen on (a crawl's moves and presses; never real values) are pages even
  // when no route lists them
  const isAddress = (x) => typeof x === 'string' && x.startsWith('/');
  const seenAt = new Set([
    ...moves.filter((m) => m.source === 'seen' && !m.realAddresses).flatMap((m) => [m.from, m.how === 'pop' ? null : m.to]),
    ...ok.filter((r) => ['dead', 'state-seen', 'skipped', 'outside'].includes(r.type) && !r.realAddresses).map((r) => r.at)
  ].filter(isAddress));
  const seeds = design.journeys.flatMap((j) => [j.start, j.goal]).filter(Boolean);
  const joined = join({ stories: of(ok, 'story'), routes: of(ok, 'route'), moves, seeds, seenAt });
  const { pages, resolve } = joined;
  const pageAt = (x) => { const r = resolve(x); return r.kind === 'page' ? r.page : x; };
  // rule 10: presses inside a story that is no page (a button, a card in a component library) are no journey gap;
  // readiness problems found there (no name, an error) still count
  const notPage = (x) => typeof x === 'string' && resolve(x).kind === 'not-a-page';


  // item 7 (round 2): a state the running app showed is tied to the story with the same signature. The press becomes
  // a line to that state; a press inside a tied state is a line out of it (rule 5: seen lines from a state)
  const sigOf = new Map();
  for (const s of of(ok, 'story')) if (Array.isArray(s.signature) && s.signature.length && !sigOf.has(s.id)) sigOf.set(s.id, s.signature);
  const tiedState = new Map(); // "page|state hash" -> story id
  // states inside states (any depth): tie in rounds until nothing new ties, so the order of the evidence never matters
  let open = of(ok, 'state-seen').filter((s) => s.signature);
  for (let progress = true; progress && open.length;) {
    progress = false;
    const later = [];
    for (const s of open) {
      const page = pages.get(pageAt(s.at));
      if (!page?.story) continue;
      if (s.fromState && !tiedState.has(`${page.id}|${s.fromState}`)) { later.push(s); continue; }
      progress = true;
      const story = storyOfState(s, [page.story, ...page.states].map((sid) => ({ id: sid, signature: sigOf.get(sid) })));
      if (!story) continue;
      if (s.hash && !tiedState.has(`${page.id}|${s.hash}`)) tiedState.set(`${page.id}|${s.hash}`, story);
      const from = s.fromState ? tiedState.get(`${page.id}|${s.fromState}`) : page.story;
      if (from && from !== story) moves.push({ type: 'move', from, to: story, control: s.control ?? {}, how: 'push', source: 'seen' });
    }
    open = later;
  }
  for (const [i, m] of moves.entries()) {
    const state = m.fromState && tiedState.get(`${pageAt(m.from)}|${m.fromState}`);
    if (state) moves[i] = { ...m, from: state };
  }

  // a move that only reported its handler ('onWater') leads where code wires that handler on the same page;
  // the code move then carries the pressed control's words, so both stack on one link
  const reasons = [...joined.reasons];
  const wiredBy = (m) => moves.find((c) => c.source === 'code' && (c.action ?? c.control?.action) === m.action && pageAt(c.from) === pageAt(m.from));
  const unresolvedHandlers = [];
  for (const m of handlerOnly) {
    const c = m.action && wiredBy(m);
    if (!c) { unresolvedHandlers.push(m); continue; }
    const control = { ...c.control, ...m.control };
    moves.splice(moves.indexOf(c), 1, { ...c, control }, { ...m, to: c.to, how: c.how, control });
  }
  // rules 2 to 6 (page-wide)
  const built = buildLinks({ moves, resolve, pages });
  reasons.push(...built.reasons);
  const hasControl = (page, c) => built.controls.get(page)?.has(controlKey(c)) || built.links.some((l) => l.fromPage === page && l.keys.includes(controlKey(c)));
  for (const m of unresolvedHandlers)
    if (!notPage(m.from) && !hasControl(pageAt(m.from), m.control)) reasons.push(reason('handler-only', { at: pageAt(m.from), words: words(m.control), action: m.action }));

  // what sources noticed: presses that did nothing or were skipped, looks that changed, gaps they could not read.
  // A press that did nothing in one place (a story with its links switched off) is no gap when a link exists for it.
  // a press that left the product is a small outside mark on its page (no page, no line)
  const outsideMarks = new Map();
  for (const o of of(ok, 'outside')) {
    const at = pageAt(o.at);
    if (!pages.has(at)) continue;
    const list = outsideMarks.get(at) ?? [];
    const mark = { kind: 'outside', words: label(o.control), ...(o.to ? { to: o.to } : {}), ...(o.newTab ? { newTab: true } : {}) };
    if (!list.some((x) => x.words === mark.words && x.to === mark.to && !!x.newTab === !!mark.newTab)) list.push(mark);
    outsideMarks.set(at, list);
  }
  // a control that leads to this very page from other pages (a tab, a header link) points here when pressed on it:
  // that is "points here", never "pressed nothing", whichever source pressed it
  const pointsHere = (page, c) => {
    const k = controlKey(c);
    return built.links.some((l) => l.toPage === page && l.fromPage !== page && l.to !== '(previous)' && l.keys.some((x) => x === k));
  };
  const wentOutside = (page, c) => (outsideMarks.get(page) ?? []).some((x) => x.words === label(c));
  for (const [page, list] of outsideMarks)
    built.marks.set(page, [...(built.marks.get(page) ?? []), ...list.sort((a, b) => byString(a.words, b.words) || byString(a.to ?? '', b.to ?? ''))]);

  for (const d of of(ok, 'dead')) if (!notPage(d.at) && !hasControl(pageAt(d.at), d.control) && !wentOutside(pageAt(d.at), d.control) && !pointsHere(pageAt(d.at), d.control)) reasons.push(reason('pressed-nothing', { at: pageAt(d.at), words: label(d.control) }));
  for (const s of of(ok, 'skipped')) {
    if (notPage(s.at) || hasControl(pageAt(s.at), s.control)) continue;
    if (s.word) reasons.push(reason('not-pressed', { at: pageAt(s.at), words: label(s.control), word: s.word }));
    else reasons.push(reason('could-not-press', { at: pageAt(s.at), words: label(s.control), role: s.control?.role, name: s.control?.name, why: String(s.why ?? '').replace(/\.+$/, '') }));
  }
  const READY = { 'clickable-box-no-role': 'no-role-or-name', 'clickable-box-no-role-or-name': 'no-role-or-name', 'control-no-name': 'control-no-name' };
  for (const r of of(ok, 'readiness')) {
    const id = READY[r.problem] ?? 'source-noted';
    const tag = String(r.where ?? '').split(/[.#\s]/)[0] || 'element';
    reasons.push({ ...reason(id, { at: pageAt(r.at), tag, where: r.where, signals: r.signals, problem: r.problem, detail: r.detail, alsoName: r.problem === 'clickable-box-no-role-or-name' ? ' and no name' : '' }), key: `${id}|${pageAt(r.at)}|${tag}` });
  }
  const seenStates = new Map();
  for (const s of of(ok, 'state-seen')) if (!notPage(s.at)) seenStates.set(pageAt(s.at), [...(seenStates.get(pageAt(s.at)) ?? []), { control: s.control, change: s.change, hash: s.hash }]);
  const hasLinkFrom = (page) => built.links.some((l) => l.fromPage === page);
  for (const g of of(ok, 'gap')) {
    const at = g.at ? pageAt(g.at) : undefined;
    if (g.reason === 'story-buttons-off' && at && hasLinkFrom(at)) continue; // only a gap when no link was found
    if (at && notPage(at) && !isReadiness(g.reason)) continue; // rule 10: no journey gap inside a component story
    const r = reason(g.reason, { ...g.details, at, file: g.file, line: g.line });
    reasons.push(g.reason === 'no-role-or-name' ? { ...r, key: `${g.reason}|${at}|${g.details?.tag ?? '?'}` } : r);
  }
  for (const b of bad) reasons.push(reason('bad-record', { problems: b.problems, record: JSON.stringify(b.record).slice(0, 200) }));

  // rules 6 (main) to 8
  const j = buildJourneys({ pages, links: built.links, marks: built.marks, resolve, design, firstAt: built.firstAt });
  reasons.push(...j.reasons);

  // one reason per gap: the same clickable box seen by two sources is one item (its own key), others by their text
  const unique = new Map();
  for (const r of reasons) {
    const k = r.key ?? `${r.id}|${r.at}|${r.agent}`;
    if (!unique.has(k)) unique.set(k, r);
  }
  for (const r of unique.values()) delete r.key;
  const sortedReasons = [...unique.values()].sort((a, b) => byString(a.id, b.id) || byString(String(a.at), String(b.at)) || byString(a.agent, b.agent));
  const pagesOut = Object.fromEntries([...pages.values()].sort((a, b) => byString(a.id, b.id)).map((p) => [p.id, { ...p, states: [...p.states].sort(byString), ...(seenStates.has(p.id) ? { seen: seenStates.get(p.id) } : {}) }]));

  const model = {
    groups: j.groups,
    journeys: j.journeys,
    notReached: j.notReached,
    reasons: sortedReasons,
    // additions to ENGINE.md §2: every page and every link in one place (the map's index and the grading use them)
    pages: pagesOut,
    links: built.links.map(publicLink),
    otherStories: joined.other,
    // a catch-all address ('*', '/*'): a "not found" note, never a page or a journey
    notFound: joined.notFound
  };
  const ready = readiness(ok, model);
  for (const r of ready.items) if (!model.reasons.some((x) => x.id === r.id && x.at === r.at)) model.reasons.push(r);
  return { readiness: ready, ...model };
};

export { controlKey };
