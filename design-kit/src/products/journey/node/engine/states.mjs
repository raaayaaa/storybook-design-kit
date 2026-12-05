// Rule 5 and item 7 of round 2: tie a state the running app showed (a crawl "state seen", with its signature) to the
// story that shows the same thing, so "Pause -> Paused" is a line to the state, and moves pressed inside that state
// are lines out of it. A signature is the sorted list of [role, accessible name] of the controls and headings on
// screen (check/crawl/signature.mjs); the story pass stores one per story, the crawl one per page and per state.
// Nothing is forced: no signatures, or no clear best story, means no tie (the press stays a "state seen" note).

const key = ([role, name]) => `${role}\u0000${String(name ?? '').replace(/\s+/g, ' ').trim().toLowerCase()}`;
const setOf = (sig) => new Set((Array.isArray(sig) ? sig : []).filter((x) => Array.isArray(x) && x.length >= 1).map(key));
const jaccard = (a, b) => {
  if (!a.size && !b.size) return 0;
  let both = 0;
  for (const x of a) if (b.has(x)) both++;
  return both / (a.size + b.size - both);
};

const MIN_EXPLAINED = 0.5; // the story explains at least half of what the press changed
const MIN_LIKE = 0.5; // with no page signature: at least half alike, and more like the state than the page is

/**
 * Which story a seen state shows: one of the page's own stories (its main story or one of its states), or none.
 * @param {{ signature?: any[], pageSignature?: any[] }} seen  the state's signature and, when known, the page's
 * @param {{ id: string, signature?: any[] }[]} candidates  the page's main story first, then its states
 * @returns {string | undefined}  a story id; the main story's id means "looks like the page again"
 */
export const storyOfState = (seen, candidates) => {
  const s = setOf(seen.signature);
  const withSig = candidates.filter((c) => Array.isArray(c.signature) && c.signature.length);
  if (!s.size || !withSig.length) return undefined;
  const scored = withSig.map((c) => ({ id: c.id, sig: setOf(c.signature) }));
  if (Array.isArray(seen.pageSignature) && seen.pageSignature.length) {
    // what the press changed: controls and headings that came (added) and went (removed)
    const page = setOf(seen.pageSignature);
    const added = [...s].filter((x) => !page.has(x));
    const removed = [...page].filter((x) => !s.has(x));
    const change = added.length + removed.length;
    if (change) {
      for (const c of scored) c.explained = (added.filter((x) => c.sig.has(x)).length + removed.filter((x) => !c.sig.has(x)).length) / change;
      for (const c of scored) c.like = jaccard(s, c.sig);
      const ranked = [...scored].sort((a, b) => b.explained - a.explained || b.like - a.like);
      const [best, next] = ranked;
      if (best.explained < MIN_EXPLAINED) return undefined;
      if (next && next.explained === best.explained && next.like === best.like) return undefined;
      return best.id;
    }
    // nothing changed in the controls and headings: it looks like the page
    return candidates[0]?.id;
  }
  for (const c of scored) c.like = jaccard(s, c.sig);
  const ranked = [...scored].sort((a, b) => b.like - a.like);
  const [best, next] = ranked;
  if (best.like < MIN_LIKE || (next && next.like === best.like)) return undefined;
  return best.id;
};
