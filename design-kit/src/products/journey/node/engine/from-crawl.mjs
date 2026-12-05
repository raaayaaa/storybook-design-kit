// Adapter: a crawl result (check/results/<stack>.crawl.json, the running app pressed button by button) -> evidence
// (source 'seen'). Tolerant: reads the parts it knows, skips the rest. Never reads the graded rows' expected fields.
import { dead, gap, move, outside, skipped, stateSeen } from './evidence.mjs';

// a crawl's kind of line -> how it moved. A redirect (sent on while the page opens, nothing pressed) is no timer
const HOW = { back: 'pop', auto: 'timer', redirect: 'redirect' };
const TYPE = { push: 'push', replace: 'replace', traverse: 'pop', pop: 'pop' };
const list = (x) => (Array.isArray(x) ? x.filter((y) => y && typeof y === 'object') : []);
// The concrete address a line went to ('/plants/fern'), when the crawl wrote one: in its own field, or as `to` itself.
// It tells list rows apart (rule 3) without relying on how their words look. A pattern ('/plants/:id') is not one.
const concrete = (a) => (typeof a === 'string' && a.startsWith('/') && !/\/[:[]/.test(a) ? a.split(/[?#]/)[0] : undefined);
const destination = (l) => concrete(l.toAddress) ?? concrete(l.address) ?? concrete(l.to);
// words (what the control shows), role and accessible name (what assistive tech reads), and the crawl's other marks
const control = (x) => {
  const c = { words: x.words ?? '' };
  for (const k of ['role', 'name', 'persists', 'inNav', 'list']) if (x[k] !== undefined) c[k] = x[k];
  return c;
};
// Another site: only its origin is kept, never the full address. A crawl's own words for "outside" stay as they are.
const originOf = (to) => {
  if (typeof to !== 'string' || !to) return undefined;
  try { return new URL(to).origin; } catch { return /^\(.*\)$/.test(to) ? undefined : to.split(/[/?#]/)[0] || undefined; }
};
// a line whose end is a crawl's own word in brackets ('(left the app)'), not an address and not back
const leftTheApp = (l) => typeof l.to === 'string' && /^\(.*\)$/.test(l.to) && l.to !== '(previous)' && l.kind !== 'back';
// The never-press word, when the crawl names one; an older crawl only said why ('never-press word').
const harmfulWord = (n) => n.word ?? (n.why === 'never-press word' ? '(a never-press word)' : null);
const whyNot = (n) => (n.why === 'over the cap' && n.cap ? `over the ${n.cap} cap` : n.why ?? n.outcome ?? 'could not press');

/**
 * The raw lines a crawl found, in the format of 30 Nov: found.lines, states, deadButtons, pointsHere, notPressed,
 * noMoveOnForm; and, when present, leftApp, opensOutside, couldNotPress (every control with words, role, name).
 */
const fromFound = (found) => {
  // each page's own signature, as the crawl first saw it (it tells what a press changed)
  const pageSig = new Map();
  for (const p of list(found.pages)) if (p?.pattern && Array.isArray(p.signature) && !pageSig.has(p.pattern)) pageSig.set(p.pattern, p.signature);
  return [
  ...list(found.lines).filter((l) => l.from && l.to && !leftTheApp(l)).map((l) =>
    move(l.from, l.kind === 'back' ? '(previous)' : l.to, control(l), {
      how: HOW[l.kind] ?? (l.how === 'redirect' ? 'redirect' : TYPE[l.type]) ?? 'push',
      source: 'seen',
      ...(l.fromState ? { fromState: l.fromState } : {}),
      ...(l.ms ? { ms: l.ms } : {}),
      ...(l.kind !== 'back' && destination(l) ? { toAddress: destination(l) } : {})
    })
  ),
  // a control that points to the page it is on (a tab to itself): kept, so "still on screen" and repeats can be told
  ...list(found.pointsHere).filter((p) => p.from).map((p) => move(p.from, p.from, control(p), { how: 'push', source: 'seen' })),
  ...list(found.states).filter((s) => s.from).map((s) => {
    const saw = list(s.saw);
    return {
      ...stateSeen(s.from, control(s), saw.includes('dialog') ? 'dialog' : saw.includes('alert') ? 'alert' : 'tree', s.tree ?? ''),
      ...(Array.isArray(s.signature) ? { signature: s.signature } : {}),
      ...(s.fromState ? { fromState: s.fromState } : {}),
      ...(pageSig.has(s.from) ? { pageSignature: pageSig.get(s.from) } : {})
    };
  }),
  ...list(found.deadButtons).filter((d) => d.from).map((d) => dead(d.from, control(d))),
  ...list(found.notPressed).filter((n) => n.from).map((n) => skipped(n.from, control(n), harmfulWord(n), harmfulWord(n) ? undefined : whyNot(n))),
  ...list(found.couldNotPress).filter((n) => n.from).map((n) => skipped(n.from, control(n), null, whyNot(n))),
  ...list(found.noMoveOnForm).filter((n) => n.from).map((n) => gap('form-not-filled', { at: n.from, details: { words: n.words ?? '' } })),
  // left the product: an outside mark on the page, never a page. A move the crawl could not follow is a press it could not read
  ...list(found.lines).filter((l) => l.from && leftTheApp(l)).map((l) => outside(l.from, control(l))),
  ...list(found.leftApp).filter((x) => x.from).map((x) =>
    x.outcome === 'unseen move'
      ? skipped(x.from, control(x), null, 'the page changed in a way the crawl could not follow')
      : outside(x.from, control(x), originOf(x.to) ? { to: originOf(x.to) } : {})),
  // a new tab or window: to an address inside the app it is a move like any other; elsewhere an outside mark
  ...list(found.opensOutside).filter((x) => x.from).map((x) =>
    typeof x.to === 'string' && x.to.startsWith('/')
      ? move(x.from, x.to, { ...control(x), newTab: true }, { how: 'push', source: 'seen' })
      : outside(x.from, control(x), { newTab: true, ...(originOf(x.to) ? { to: originOf(x.to) } : {}) }))
  ];
};

/** The older format: only graded rows and extras, with the real addresses in `where` ("/plants/fern -> /"). */
const fromRows = (report) =>
  [...list(report.rows).filter((r) => r.result && r.result !== 'MISSING'), ...list(report.extra)].flatMap((r) => {
    const [from, to] = String(r.where ?? '').split(' -> ').map((s) => s?.trim());
    if (!from || !to) return [];
    const back = r.kind === 'back' || r.type === 'traverse';
    return [move(from, back ? '(previous)' : to, { words: r.foundWords ?? r.words ?? '' }, {
      how: back ? 'pop' : r.kind === 'auto' ? 'timer' : TYPE[r.type] ?? 'push',
      source: 'seen',
      realAddresses: true, // real addresses, never made into pages of their own
      ...(!back && to.startsWith('/') ? { toAddress: to } : {})
    })];
  });

/**
 * @param {object} report  the parsed crawl result
 * @returns {object[]} evidence
 */
export const fromCrawl = (report) => {
  if (!report || typeof report !== 'object') return [];
  if (report.found && typeof report.found === 'object' && !Array.isArray(report.found)) return fromFound(report.found);
  return fromRows(report);
};
