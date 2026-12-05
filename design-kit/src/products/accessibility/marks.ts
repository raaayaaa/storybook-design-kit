// Accessibility, preview side: the layer the marks are drawn on, an outline with its label, the numbered badges' places, and
// Accessibility's numbers sit at a box's top-left corner (each product its own corner;
// Design check takes the top right). Plain DOM.
import { KIT } from '../../kit-ui/colours.ts';
import type { Box } from './focus.ts';
import { KIT_PARTS } from '../../kit-ui/parts.ts';
import { CORNER, SPACE, TEXT } from '../../kit-ui/sizes.ts';
import { SCREEN_FONT } from '../../kit-ui/font.ts';

/** Every element Accessibility adds to the page carries this attribute. */
export const MARK = 'data-dk-a11y';
export const notTheApp = (el: Element) => Boolean(el.closest(KIT_PARTS));

/** Lines and outlines; circles and labels always above them (whichever view drew them). */
export const LINES = '2147483646';
/** Marks keep this far (px) from the screen's edges. */
export const EDGE = 4;
export const BADGES = '2147483647';
/** A new layer over the whole page; the caller adds it to the body when it is drawn. */
export const layer = () => {
  const el = document.createElement('div');
  el.setAttribute(MARK, 'layer');
  // No z-index of its own: its lines sit on LINES and its numbers on BADGES, so every view's circles are above every view's lines.
  Object.assign(el.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
  return el;
};

// Every label and badge placed in this drawing round (page coordinates), whichever view drew it, so the next one avoids them
// (a focus order badge never sits on a tap target's label). The preview starts a new round before the views draw again.
const taken: Box[] = [];
export const newRound = () => {
  taken.length = 0;
};
/** An outline round `r` with a label under it (else above, else inside its bottom edge: the first place clear of other labels). */
export const outline = (on: HTMLElement, r: DOMRect, text: string, tip: string) => {
  const c = KIT.a11y;
  const box = document.createElement('div');
  box.setAttribute(MARK, 'box');
  Object.assign(box.style, {
    position: 'absolute',
    left: `${r.left + window.scrollX}px`,
    top: `${r.top + window.scrollY}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
    outline: `2px solid ${c.problem}`,
    outlineOffset: '1px',
    borderRadius: `${CORNER.small}px`,
    zIndex: LINES
  });
  const label = document.createElement('span');
  label.setAttribute(MARK, 'label');
  label.textContent = text;
  label.title = tip;
  const lw = Math.min(320, text.length * 7 + 14);
  const lh = 20;
  // Inside the screen, so the label is never cut off at its edge.
  const x0 = Math.max(window.scrollX + EDGE, Math.min(r.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - lw - EDGE));
  const y0 = r.top + window.scrollY;
  const spots = [r.height + 5, -lh - 4, r.height - lh - 2, r.height + 5 + lh + 2];
  const dy = spots.find((d) => !taken.some((o) => x0 < o.right && x0 + lw > o.left && y0 + d < o.bottom && y0 + d + lh > o.top)) ?? r.height + 5;
  taken.push({ left: x0, top: y0 + dy, right: x0 + lw, bottom: y0 + dy + lh });
  Object.assign(label.style, {
    position: 'absolute',
    left: `${x0}px`,
    top: `${y0 + dy}px`,
    zIndex: BADGES,
    padding: `${SPACE.hair}px ${SPACE.small}px`,
    borderRadius: `${CORNER.small}px`,
    background: c.problem,
    color: c.problemText,
    font: `600 ${TEXT.small}px/1.4 ${SCREEN_FONT}`,
    whiteSpace: 'nowrap',
    maxWidth: '320px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    pointerEvents: 'auto'
  });
  on.append(box, label);
};

/** The part of an element really on screen (cut by scroll areas and clips); null when none shows. */
export const visibleRect = (el: Element): DOMRect | null => {
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  let { left, top, right, bottom } = r;
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const s = getComputedStyle(p);
    if (/hidden|auto|scroll|clip/.test(`${s.overflow}${s.overflowX}${s.overflowY}`)) {
      const pr = p.getBoundingClientRect();
      left = Math.max(left, pr.left);
      top = Math.max(top, pr.top);
      right = Math.min(right, pr.right);
      bottom = Math.min(bottom, pr.bottom);
    }
  }
  if (right - left < 2 || bottom - top < 2) return null;
  return new DOMRect(left, top, right - left, bottom - top);
};

const overlaps = (a: Box, b: Box, gap: number) => a.left < b.right + gap && a.right + gap > b.left && a.top < b.bottom + gap && a.bottom + gap > b.top;
/**
 * Places w x h markers at their boxes' top-left corners, none on another: the corner first, then along the box's top and bottom
 * lines, just inside the top edge, one step above or below, then beside; the nearest free spot wins. When none is free it stays
 * at the corner (next to its own element, never far off). Kept inside `bounds` (the screen), so none is cut off.
 */
export const placeMarkers = (items: { box: Box; w: number; h: number }[], bounds: Box, gap = 2): { x: number; y: number }[] => {
  // Clear of every mark already placed this round.
  const done: Box[] = taken;
  const fit = (x: number, y: number, w: number, h: number): Box => {
    const l = Math.max(bounds.left, Math.min(bounds.right - w, x));
    const t = Math.max(bounds.top, Math.min(bounds.bottom - h, y));
    return { left: l, top: t, right: l + w, bottom: t + h };
  };
  return items.map(({ box: r, w, h }) => {
    const inset = Math.round(h * 0.35);
    const startX = r.left - inset;
    const step = w + gap;
    const topY = r.top - h / 2;
    const bottomY = r.bottom - h / 2;
    const across = Math.max(0, Math.floor((r.right - r.left + 2 * inset - w) / step));
    const cands: [number, number][] = [];
    for (const y of [topY, bottomY]) for (let i = 0; i <= across; i++) cands.push([startX + i * step, y]);
    // Then just inside the box's top edge, one step above it or one below it: always next to its own element, never far away.
    for (let i = 0; i <= across; i++) cands.push([startX + inset + i * step, r.top + gap], [startX + i * step, r.top - h - gap], [startX + i * step, r.bottom + gap]);
    for (let i = 1; i <= 2; i++) for (const y of [topY, bottomY]) cands.push([startX - i * step, y], [startX + (across + i) * step, y]);
    const near = cands
      .map((c, i) => ({ c, d: Math.hypot(c[0] - startX, c[1] - topY) + i * 0.001 }))
      .sort((a, b) => a.d - b.d)
      .map((x) => x.c);
    let pick: Box | null = null;
    for (const [x, y] of near) {
      const b = fit(x, y, w, h);
      if (!done.some((p) => overlaps(b, p, gap))) {
        pick = b;
        break;
      }
    }
    const first = cands[0] as [number, number];
    const out = pick ?? fit(first[0], first[1], w, h);
    done.push(out);
    return { x: out.left, y: out.top };
  });
};
