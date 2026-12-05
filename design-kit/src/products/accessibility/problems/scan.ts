// Accessibility problems: one scan of the story on the screen. Walks
// every element under the story's root, runs each check, and numbers what it found in the card's order. Reads only: whatever a
// check sets to look at a state is put back before it ends.
import { describe, dropProbe, fileOf, INTERACTIVE, isOurs, scope, type Hit } from './base.ts';
import { colourAloneHits, labelNameHits, nonTextHits, pillHits, pillOf, placeholderHits, smallTextHits, type Pill } from './checks-element.ts';
import { behindSheetHits, clippedHits, closeHits, disabledHits, hoverFocusHits, orderHits, selectedHits, type ClipMode, type Target } from './checks-page.ts';
import { stateHits } from './checks-states.ts';
import { findingIds } from './ids.ts';
import { listOrder, type Problem } from './list.ts';

export type Found = Problem & { el: Element };
export const MAX_ELEMENTS = 5000;

export type ScanOptions = {
  /** A whole screen (not a component on its own): "no heading" and "first heading not level 1" count. */
  screen: boolean;
  /** Small text: under this size, in px. */
  minTextPx: number;
  /** Cut-off text is looked for only while one of these is on. */
  clip: ClipMode[];
};

// A person can see it: not hidden, not zero size, not off the page's edge. display: contents counts when its parent shows.
const isShown = (el: Element): boolean => {
  let box: Element = el;
  while (box.parentElement && getComputedStyle(box).display === 'contents') box = box.parentElement;
  if (!box.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true })) return false;
  if (box !== el) return true;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  return !(r.right <= 0 || r.bottom <= 0 || r.left >= window.innerWidth);
};

/** The kit's own checks (the ones axe has no rule for), in one walk of the story. */
export const ownHits = (root: Element, options: ScanOptions): Hit[] => {
  scope.el = root;
  try {
    const hits: Hit[] = [];
    const all = Array.from(root.querySelectorAll('*')).slice(0, MAX_ELEMENTS);
    const targets: Target[] = [];
    const controls: Element[] = [];
    const pills: Pill[] = [];
    for (const el of all) {
      if (isOurs(el) || el.closest('[aria-hidden="true"]')) continue;
      const s = getComputedStyle(el);
      if (s.display === 'none') continue;
      const rect = el.getBoundingClientRect();
      if (s.display === 'contents' || !rect.width || !rect.height || s.visibility === 'hidden') continue;
      nonTextHits(el, s, rect, hits);
      colourAloneHits(el, s, hits);
      const pill = pillOf(el, s, rect);
      if (pill) pills.push(pill);
      placeholderHits(el, hits);
      labelNameHits(el, hits);
      smallTextHits(el, s, options.minTextPx, hits);
      if (el.matches(INTERACTIVE) && !el.closest('[inert]')) {
        targets.push({ el, r: rect });
        controls.push(el);
      }
    }
    closeHits(targets, hits);
    selectedHits(root, hits);
    disabledHits(root, hits);
    hoverFocusHits(root, hits);
    clippedHits(root, options.clip, hits);
    behindSheetHits(root, hits);
    pillHits(pills, hits);
    stateHits(controls, hits);
    orderHits(root, hits);
    return hits;
  } finally {
    scope.el = null;
    dropProbe();
  }
};

/** The kit's findings and axe's together: what nobody can see dropped, in the card's order, numbered, with stable ids. */
export const finish = (root: Element, hits: (Omit<Hit, 'what'> & { what?: string })[]): Found[] => {
  // A problem on something nobody can see (a bar hidden on desktop) is not on the screen: not counted, not outlined.
  const kept = listOrder(hits.filter((h) => h.el === root || isShown(h.el)));
  const idOf = findingIds();
  return kept.map((h, i) => ({ id: idOf(h.check, h.el, h.message), n: i + 1, check: h.check, message: h.message, what: h.what || describe(h.el), file: fileOf(h.el), el: h.el }));
};
