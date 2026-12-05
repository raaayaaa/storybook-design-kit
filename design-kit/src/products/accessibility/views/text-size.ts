// Text size: every text's font size and line height times the setting, like the phone's large-text setting.
import { G_TEXT_SIZE, textPercent } from '../shared.ts';
import type { View } from './view.ts';

export const textSize: View = {
  global: G_TEXT_SIZE,
  key: (g) => (textPercent(g[G_TEXT_SIZE]) === 100 ? '' : String(textPercent(g[G_TEXT_SIZE]))),
  start: (g) => {
    const scale = textPercent(g[G_TEXT_SIZE]) / 100;
    const set = new Map<HTMLElement, { was: [string, string]; now: [string, string] }>();
    const undo = () => {
      // what the app has changed itself meanwhile stays
      for (const [el, { was, now }] of set) {
        if (el.style.fontSize === now[0]) el.style.fontSize = was[0];
        if (el.style.lineHeight === now[1]) el.style.lineHeight = was[1];
      }
      set.clear();
    };
    return {
      apply: (root) => {
        // every size is read before one is changed: a text inside another takes its size
        undo();
        const sizes = new Map<HTMLElement, [string, string]>();
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
          acceptNode: (n) => (n.nodeValue?.trim() && !n.parentElement?.closest('[data-dk-a11y]') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT)
        });
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          const el = n.parentElement;
          if (!el || sizes.has(el)) continue;
          const cs = getComputedStyle(el);
          sizes.set(el, [`${parseFloat(cs.fontSize) * scale}px`, cs.lineHeight.endsWith('px') ? `${parseFloat(cs.lineHeight) * scale}px` : '']);
        }
        for (const [el, [fs, lh]] of sizes) {
          const was: [string, string] = [el.style.fontSize, el.style.lineHeight];
          el.style.fontSize = fs;
          if (lh) el.style.lineHeight = lh;
          set.set(el, { was, now: [el.style.fontSize, el.style.lineHeight] });
        }
      },
      undo
    };
  }
};
