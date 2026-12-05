// No focus ring: each Tab stop as if the keyboard focused it, compared with its unfocused look on what could show a ring
// (outline, shadow, border); no change is outlined. The real focus never moves.
import { layer, MARK, outline, visibleRect } from '../marks.ts';
import { focusPass } from '../focus.ts';
import { G_RING } from '../shared.ts';
import { W } from '../words.ts';
import { stopsOf } from './focus-order.ts';
import type { View } from './view.ts';

const RING_PROPS = [
  'outlineStyle',
  'outlineWidth',
  'outlineColor',
  'outlineOffset',
  'boxShadow',
  'borderTopColor',
  'borderRightColor',
  'borderBottomColor',
  'borderLeftColor',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'borderTopStyle',
  'borderRightStyle',
  'borderBottomStyle',
  'borderLeftStyle'
] as const;
const signature = (nodes: Element[]) =>
  nodes
    .map((n) => {
      const s = getComputedStyle(n);
      return RING_PROPS.map((p) => s[p]).join(',');
    })
    .join('|');
// The control, a few parents (a row that lights up) and what is inside it.
const ringNodes = (el: HTMLElement) => {
  const nodes: Element[] = [el];
  let up = el.parentElement;
  for (let i = 0; i < 3 && up && up !== document.body; i++, up = up.parentElement) nodes.push(up);
  nodes.push(...Array.from(el.querySelectorAll('*')).slice(0, 40));
  return nodes;
};

export const focusRing: View = {
  global: G_RING,
  screenOnly: true,
  key: (g) => (g[G_RING] === 'on' ? 'on' : ''),
  start: () => {
    let on: HTMLElement | null = null;
    return {
      apply: (root) => {
        on?.remove();
        on = layer();
        const stops = stopsOf(root);
        // No fade, so the look read is final.
        const still = document.createElement('style');
        still.setAttribute(MARK, 'style');
        still.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }';
        document.head.append(still);
        const flagged: HTMLElement[] = [];
        try {
          focusPass(MARK, (asFocused) => {
            for (const el of stops) {
              const nodes = ringNodes(el);
              const before = signature(nodes);
              const focused = asFocused(el, () => signature(nodes));
              if (focused !== null && focused === before) flagged.push(el);
            }
          });
        } finally {
          still.remove();
        }
        for (const el of flagged) {
          const r = visibleRect(el);
          if (r) outline(on, r, W.ring, W.ringTip);
        }
        document.body.append(on);
      },
      undo: () => {
        on?.remove();
        on = null;
      }
    };
  }
};
