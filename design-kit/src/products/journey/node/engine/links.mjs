// Rules 2 to 5 and the page-wide half of rule 6: moves become links. Merge sources, keep disagreements with a
// reason, drop lines to the same page, merge list rows, back goes to '(previous)', timers become marks, states only
// send lines that were seen. Then each link gets 'everywhere' or 'branch' (main is per journey, in journeys.mjs).
import { reason } from './reasons.mjs';
import { DATA, byString, hasParam, isData, norm, samePrefix, shown } from './words.mjs';

/** Words as shown on the map: entities decoded, data parts ("[p.name]") left out. */
const display = (w) => shown(w).replace(DATA, ' ').replace(/\s+/g, ' ').trim();
const ROW_WORDS = 3;
/**
 * A list row's short name (item 16): its first words, up to a number or a punctuation mark and at most three, "…"
 * when cut; a source's "(and N more)" is kept.
 */
export const rowName = (w) => {
  const more = MORE.exec(w)?.[0] ?? '';
  const text = (more ? w.slice(0, -more.length) : w).trim();
  const out = [];
  for (const t of text.split(' ').filter(Boolean)) {
    if (out.length === ROW_WORDS || (out.length && /^\d/.test(t))) break;
    out.push(t);
    if (/[,.;:]$/.test(t)) break;
  }
  const name = out.join(' ').replace(/[,.;:]$/, '');
  const cut = name && name !== text.replace(/[,.;:]$/, '');
  return [cut ? `${name}…` : name, more].filter(Boolean).join(' ');
};

/** How a control is told apart: its words, else its role and name, else the handler it fires, else where it is written. */
export const controlKey = (c = {}) =>
  norm(c.words) || norm([c.role, c.name].filter(Boolean).join(' ')) || (c.action ? `action:${c.action}` : '') || (c.file ? `@${c.file}:${c.line ?? ''}` : '(no words)');

// a back name: 'Back', 'Back to Reminders', 'Go back', an arrow before it
const BACK_NAME = /^[\s←‹<]*(?:go\s+)?back\b/i;
const MORE = /\(and \d+ more\)$/; // a source that already merged list rows ("Fern (and 2 more)")
const REPEAT_PAGES = 3; // the same words to the same page from this many pages = a control that is everywhere

/** Every way a page can be said to have a control: where it is written ("c:file:line"), and its words with where they go ("w:words>page"). */
const idsOf = (m, ck, to) => {
  const ids = [];
  const file = m.control?.file ?? m.file;
  const line = m.control?.line ?? m.line;
  if (file && line) ids.push(`c:${file}:${line}`);
  const wordless = ck.startsWith('@') || ck.startsWith('action:') || ck === '(no words)';
  if (!wordless) ids.push(`w:${ck}>${to}`);
  return ids;
};

/**
 * @param {{ moves: object[], resolve: Function, pages: Map<string, object> }} input
 * @returns {{ links: object[], marks: Map<string, object[]>, reasons: object[], controls: Map<string, Set<string>>, firstAt: Map<string, number> }}
 */
export const buildLinks = ({ moves, resolve, pages }) => {
  const reasons = [];
  const marks = new Map();
  const presence = new Map(); // page -> Set of control ids seen on it (lines to itself included)
  const raws = [];
  const firstAt = new Map(); // page -> where the evidence first shows a move to it

  moves.forEach((m, order) => {
    const f = resolve(m.from);
    const t = m.how === 'pop' ? { kind: 'previous' } : resolve(m.to);
    const words = m.control?.words ?? '';
    // rule 10: a move from a story that is no page (a tab bar, a button) is left to the pages that show it
    if (f.kind === 'not-a-page' || t.kind === 'not-a-page') return;
    // the page a control sits on is unknown: its own reason, so address-unknown always names where the button goes
    if (f.kind !== 'page') return reasons.push(reason('page-unknown', { at: m.from, from: m.from, to: m.to, words }));
    if (t.kind === 'unknown') return reasons.push(reason('address-unknown', { at: f.page, address: t.address, words }));
    if (f.state && m.source !== 'seen') return; // rule 5: a state sends a line only when one was really seen from it
    const to = t.kind === 'previous' ? '(previous)' : t.state ?? t.page;
    if (m.how === 'timer') {
      const list = marks.get(f.page) ?? [];
      const same = list.find((x) => x.to === to);
      // item 18: ms is null when no source knows how long the page waits, and the mark says so (timeKnown)
      if (same) {
        if (!same.sources.includes(m.source)) same.sources.push(m.source);
        if (!same.ms && m.ms) { same.ms = m.ms; same.timeKnown = true; }
      } else list.push({ kind: 'timer', to, ms: m.ms || null, timeKnown: !!m.ms, sources: [m.source] });
      marks.set(f.page, list);
      return;
    }
    // rule 12: a redirect on arrival is a line of its own (everywhere level, below), with a reason; never a mark
    if (m.how === 'redirect' && t.kind === 'page' && t.page !== f.page)
      reasons.push(reason('redirect-on-arrival', { at: f.page, to: t.page, from: f.page }));
    if (t.kind === 'page' && !firstAt.has(t.page)) firstAt.set(t.page, order); // lines to itself count (a tab on its own page)
    const ck = m.how === 'redirect' ? 'redirect' : controlKey(m.control);
    const set = presence.get(f.page) ?? new Set();
    for (const id of idsOf(m, ck, t.page ?? to)) set.add(id);
    presence.set(f.page, set);
    if (t.kind === 'page' && t.page === f.page && !f.state && !t.state) return; // rule 3: a line to the same page
    raws.push({ from: f.state ?? f.page, fromPage: f.page, to, toPage: t.page, ck, m, order });
  });

  // rule 2: a seen move replaces a design link for the same control: on the same page or state, the same words or the
  // design's words read more fully ("Share" -> "Share plant"). Shorter seen words ("Open" for "Open settings") may be
  // another button, so both stay
  const seenRaws = raws.filter((r) => r.m.source === 'seen');
  const sameControl = (seenRaw, designRaw) => seenRaw.from === designRaw.from && (seenRaw.ck === designRaw.ck || seenRaw.ck.startsWith(designRaw.ck + ' '));
  const kept = raws.filter((r) => r.m.source !== 'design' || !seenRaws.some((x) => sameControl(x, r)));

  // rule 2: one link = from + control + to. The same words are the same control. A control read more or less fully
  // ("Today's plant" and "Today's plant Fern") is the same one only across sources: one source with two labels
  // ("Back" and "Back to Reminders", "Add" and "Add reminder") has two controls. A short label that fits several
  // fuller ones stays on its own.
  const byPair = new Map();
  for (const r of kept) {
    const k = `${r.from}|${r.to}`;
    if (!byPair.has(k)) byPair.set(k, []);
    byPair.get(k).push(r);
  }
  const sourcesOf = (c) => new Set(c.map((r) => r.m.source));
  const otherSources = (a, b) => { const x = sourcesOf(b); return [...sourcesOf(a)].every((s) => !x.has(s)); };
  const clusters = [];
  for (const list of byPair.values()) {
    const exact = new Map();
    for (const r of list) exact.set(r.ck, [...(exact.get(r.ck) ?? []), r]);
    const local = [...exact.values()];
    for (let joined = true; joined;) {
      joined = false;
      const fitsOf = (c) => local.filter((x) => x !== c && x.some((y) => c.some((r) => samePrefix(y.ck, r.ck))));
      for (const c of local) {
        const fits = fitsOf(c);
        // the only fit, both ways: a short "Add" that fits "Add item" and "Add note" joins neither
        if (fits.length !== 1 || fitsOf(fits[0]).length !== 1 || !otherSources(c, fits[0])) continue;
        fits[0].push(...c);
        local.splice(local.indexOf(c), 1);
        joined = true;
        break;
      }
    }
    // a control with no words (read from code by where it is) joins the one worded control on the same pair
    const wordless = (c) => c.every((r) => r.ck.startsWith('@') || r.ck.startsWith('action:') || r.ck === '(no words)');
    const worded = local.filter((c) => !wordless(c));
    if (worded.length === 1)
      for (const c of local.filter(wordless)) if (!c.some((r) => isData(r.m.control?.words))) { worded[0].push(...c); local.splice(local.indexOf(c), 1); }
    // rule 3: list rows. Same from, same page with an id in its address, rows that are data or went to different ids
    const toPage = pages.get(list[0].toPage);
    // a concrete destination ('/list/fern', never the pattern itself) tells rows apart without looking at their words
    const concrete = (r) => (r.m.toAddress && !hasParam(r.m.toAddress) ? r.m.toAddress : undefined);
    const rowish = (c) => c.some((r) => isData(r.m.control?.words) || concrete(r) || MORE.test(r.m.control?.words ?? ''));
    const premerged = (c) => c.some((r) => MORE.test(r.m.control?.words ?? ''));
    const rowsAll = toPage && toPage.patterns.some(hasParam) ? local.filter(rowish) : [];
    // rule 3 (round 2): rows merge only within one list. A crawl's sibling-list key says which list a row is in; a
    // line a source already merged ("Fern (and 2 more)") is a whole list of its own. Rows with neither join the one
    // known list, or, when there is none, are one list as before; with several known lists they stay on their own.
    const listOf = (c) => c.map((r) => r.m.control?.list).find(Boolean) ?? (premerged(c) ? `merged:${c[0].ck}` : undefined);
    const lists = new Map();
    for (const c of rowsAll) { const k = listOf(c); if (k) lists.set(k, [...(lists.get(k) ?? []), c]); }
    const loose = rowsAll.filter((c) => !listOf(c));
    if (lists.size === 1) [...lists.values()][0].push(...loose);
    else if (!lists.size && loose.length) lists.set('', loose);
    else if (loose.length) {
      // several known lists and rows another source read without a list (code rows "[r.title]"): the same lists seen
      // from the code. They pair with the lists in order when there are as many; else they join the first. A loose
      // row is never a line of its own next to the lists it belongs to.
      const known = [...lists.values()].sort((a, b) => Math.min(...a.flat().map((r) => r.order)) - Math.min(...b.flat().map((r) => r.order)));
      const ordered = [...loose].sort((a, b) => Math.min(...a.map((r) => r.order)) - Math.min(...b.map((r) => r.order)));
      ordered.forEach((c, i) => known[ordered.length === known.length ? i : 0].push(c));
    }
    const used = new Set();
    for (const [key, rows] of [...lists].sort((a, b) => byString(a[0], b[0]))) {
      const distinctIds = new Set(rows.flat().map(concrete).filter(Boolean));
      const anyData = rows.some((c) => c.some((r) => isData(r.m.control?.words)));
      const isList = rows.length > 1 ? anyData || distinctIds.size > 1 || rows.some(premerged) || (!!key && !key.startsWith('loose:') && !key.startsWith('merged:'))
        : rows.length === 1 && (anyData || rows.some(premerged));
      if (!isList) continue;
      clusters.push({ rows, members: rows.flat() });
      for (const c of rows) used.add(c);
    }
    for (const c of local) if (!used.has(c)) clusters.push({ members: c });
  }

  const links = clusters.map(({ rows, members }) => {
    members.sort((a, b) => a.order - b.order);
    const first = members[0];
    const seen = members.filter((r) => r.m.source === 'seen');
    // words as the map shows them: never code text ("[p.name]" parts are left out)
    let words = display((seen[0] ?? members.find((r) => !isData(r.m.control?.words)) ?? first).m.control?.words);
    if (rows) {
      // item 16: a list line is named by its first row, shortly (never a whole row of text), plus "(and N more)"
      const names = [...new Set(seen.map((r) => display(r.m.control?.words)).filter(Boolean))];
      const merged = names.find((n) => MORE.test(n));
      if (merged) words = rowName(merged);
      else words = names.length ? rowName(names[0]) + (names.length > 1 ? ` (and ${names.length - 1} more)` : '') : rowName(words);
      if (!words) reasons.push(reason('list-no-words', { at: first.fromPage, to: first.toPage }));
    }
    // item 17: a line with no words takes its control's accessible name (an icon-only button), else gets a reason
    if (!words && !rows && first.to !== '(previous)' && first.m.how !== 'redirect') {
      words = display([...seen, ...members].map((r) => r.m.control?.name).find((n) => display(n)) ?? '');
      if (!words) reasons.push(reason('link-no-words', { at: first.fromPage, to: first.toPage ?? first.to, where: [first.m.control?.file ?? first.m.file, first.m.control?.line ?? first.m.line].filter(Boolean).join(':') || first.m.source }));
    }
    const control = Object.assign({}, ...[...members].reverse().map((r) => r.m.control ?? {}));
    // the id does not depend on the order of the evidence: the plainest row key, else the longest key (ties by text)
    const ck = rows ? `rows:${[...new Set(members.map((r) => r.ck))].sort(byString)[0]}` : members.map((r) => r.ck).sort((a, b) => b.length - a.length || byString(a, b))[0];
    return {
      id: `${first.from}>${ck}>${first.to}`,
      from: first.from,
      to: first.to,
      fromPage: first.fromPage,
      toPage: first.toPage,
      control: { ...control, words },
      words,
      kind: first.to === '(previous)' ? 'back' : first.m.how === 'redirect' ? 'redirect' : rows ? 'list' : first.to !== first.toPage ? 'state' : 'tap',
      how: first.m.how,
      sources: [...new Set(members.map((r) => r.m.source))].sort(byString),
      keys: [...new Set(members.map((r) => r.ck))],
      moves: members.map((r) => r.m)
    };
  });

  // rule 2: two answers for one button (only when different sources disagree; two buttons with one name are fine)
  const byControl = new Map();
  for (const l of links) for (const k of l.keys) {
    const key = `${l.from}|${k}`;
    if (!byControl.has(key)) byControl.set(key, new Set());
    byControl.get(key).add(l);
  }
  for (const [key, set] of byControl) {
    // a line to one of the page's own states (Save on an empty form shows the error) and a line elsewhere (Save on a
    // filled form) are both true: that is no disagreement
    const list = [...set].filter((l) => l.to !== '(previous)' && l.toPage !== l.fromPage);
    // sources disagree only when two lines each have a source the other lacks (code says B, seen says C); two lines
    // both seen and read from code are two buttons with one name
    const disagree = list.some((a) => list.some((b) => a.to !== b.to && a.sources.some((x) => !b.sources.includes(x)) && b.sources.some((x) => !a.sources.includes(x))));
    if (new Set(list.map((l) => l.to)).size < 2 || !disagree) continue;
    for (const l of list) l.reason = 'two-answers';
    reasons.push(reason('two-answers', { at: list[0].from, words: list[0].words, targets: list.map((l) => l.to).sort(byString), sources: [...new Set(list.flatMap((l) => l.sources))].sort(byString), key }));
  }

  // rule 6, page-wide part: everywhere or branch
  const repeat = new Map(); // "w:words>to" -> pages that have it
  for (const [page, ids] of presence) for (const id of ids) if (id.startsWith('w:')) repeat.set(id, (repeat.get(id) ?? new Set()).add(page));
  for (const l of links) {
    const ids = l.moves.flatMap((m) => idsOf(m, controlKey(m.control), l.toPage ?? l.to));
    const onTarget = presence.get(l.toPage) ?? new Set();
    const repeated = Math.max(0, ...ids.filter((id) => id.startsWith('w:')).map((id) => repeat.get(id)?.size ?? 0));
    if (l.to === '(previous)' || l.how === 'pop') l.levelWhy = 'back';
    else if (l.how === 'redirect') l.levelWhy = 'sends you on when the page opens';
    else if (l.moves.some((m) => m.control?.role === 'tab')) l.levelWhy = 'tab';
    else if (l.moves.some((m) => m.control?.inNav)) l.levelWhy = 'inside navigation';
    // a line within one page (to or from one of its states) is never everywhere by staying on screen or by repeats
    else if (l.toPage === l.fromPage) l.levelWhy = undefined;
    else if (l.moves.some((m) => m.control?.persists) || ids.some((id) => onTarget.has(id))) l.levelWhy = 'still on screen after the move';
    else if (repeated >= REPEAT_PAGES) l.levelWhy = `same words to the same page from ${repeated} pages`;
    l.level = l.levelWhy ? 'everywhere' : 'branch';
    if (l.levelWhy && l.kind === 'tap') l.kind = 'nav';
  }

  // rule 6 (round 2, item 4): a plain link back to the page you came from is back. Both are needed, never words
  // alone: a back signal (a back name in its words or accessible name, or a source's explicit back flag)
  // and a target that leads forward to this page (the page the walk came from)
  // a header place alone is no back signal (a header Profile link); a source may say so with an explicit back flag
  const backSignal = (l) => l.moves.some((m) => BACK_NAME.test(shown(m.control?.words)) || BACK_NAME.test(shown(m.control?.name)) || m.control?.back === true);
  const plainBack = links.filter((l) => l.level === 'branch' && l.kind === 'tap' && l.toPage && backSignal(l));
  for (const l of plainBack)
    if (links.some((x) => x !== l && x.fromPage === l.toPage && x.toPage === l.fromPage && x.to !== '(previous)' && !backSignal(x))) {
      l.level = 'everywhere';
      l.levelWhy = 'back to the page before';
      l.kind = 'back';
    }

  for (const list of marks.values()) list.sort((a, b) => byString(a.to, b.to));
  links.sort((a, b) => byString(a.id, b.id));
  // every control key a page has, lines to itself included (so a press that went nowhere can be explained)
  const controls = new Map();
  for (const r of raws) controls.set(r.fromPage, (controls.get(r.fromPage) ?? new Set()).add(r.ck));
  for (const [page, ids] of presence) for (const id of ids) if (id.startsWith('w:')) controls.set(page, (controls.get(page) ?? new Set()).add(id.slice(2).split('>')[0]));
  return { links, marks, reasons, controls, firstAt };
};
