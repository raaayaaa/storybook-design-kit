// Tap targets: anything tappable smaller than 44 x 44 px, outlined with its size.
import { layer, notTheApp, outline } from '../marks.ts';
import { openSheet, underSheet } from '../focus.ts';
import { G_TAP, MIN_TARGET } from '../shared.ts';
import { W } from '../words.ts';
import type { View } from './view.ts';

const TAPPABLE = 'button, a[href], [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role="tab"], input, select, textarea';

export const tapTargets: View = {
  global: G_TAP,
  key: (g) => (g[G_TAP] === 'on' ? 'on' : ''),
  start: () => {
    let on: HTMLElement | null = null;
    return {
      apply: (root) => {
        on?.remove();
        on = layer();
        // What an open sheet covers is not on the screen to tap.
        const sheet = openSheet(root, notTheApp);
        for (const el of Array.from(root.querySelectorAll<HTMLElement>(TAPPABLE))) {
          if (notTheApp(el) || underSheet(el, sheet)) continue;
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height || (r.width >= MIN_TARGET && r.height >= MIN_TARGET)) continue;
          outline(on, r, `${Math.round(r.width)} × ${Math.round(r.height)}`, W.tapTip);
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
