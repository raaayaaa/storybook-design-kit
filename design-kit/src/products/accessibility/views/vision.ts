// Vision: a colour-blindness or blur filter on the page. With Storybook's a11y add-on in the project, the add-on draws it from
// the same global and the kit leaves it alone (its filter list is on the page); without it, the kit draws it (same matrices).
import { G_VISION, isVision } from '../shared.ts';
import type { View } from './view.ts';

const ADDON_FILTERS = 'storybook-a11y-vision-filters';
const MATRIX: Record<string, string> = {
  protanopia: '0.567, 0.433, 0, 0, 0 0.558, 0.442, 0, 0, 0 0, 0.242, 0.758, 0, 0 0, 0, 0, 1, 0',
  deuteranopia: '0.625, 0.375, 0, 0, 0 0.7, 0.3, 0, 0, 0 0, 0.3, 0.7, 0, 0 0, 0, 0, 1, 0',
  tritanopia: '0.95, 0.05, 0, 0, 0 0, 0.433, 0.567, 0, 0 0, 0.475, 0.525, 0, 0 0, 0, 0, 1, 0',
  achromatopsia: '0.299, 0.587, 0.114, 0, 0 0.299, 0.587, 0.114, 0, 0 0.299, 0.587, 0.114, 0, 0 0, 0, 0, 1, 0'
};

export const vision: View = {
  global: G_VISION,
  key: (g) => (isVision(g[G_VISION]) ? String(g[G_VISION]) : ''),
  start: (g) => {
    const v = String(g[G_VISION]);
    let defs: HTMLElement | null = null;
    let was: string | null = null;
    const html = document.documentElement;
    return {
      apply: () => {
        if (was !== null || document.getElementById(ADDON_FILTERS)) return;
        if (v !== 'blurred') {
          defs = document.createElement('div');
          defs.setAttribute('data-dk-a11y', 'vision');
          defs.setAttribute('aria-hidden', 'true');
          defs.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
          defs.innerHTML = `<svg width="0" height="0" focusable="false"><filter id="dk-a11y-vision-${v}"><feColorMatrix in="SourceGraphic" type="matrix" values="${MATRIX[v]}"/></filter></svg>`;
          document.body.append(defs);
        }
        // on <html>: on any other element, bars fixed to the screen would move. Smart invert's filter is there too: kept, when on
        was = html.style.filter;
        html.style.filter = `var(--dk-invert,) ${was} ${v === 'blurred' ? 'blur(2px)' : `url("#dk-a11y-vision-${v}")`}`.trim();
      },
      undo: () => {
        if (was !== null) html.style.filter = was;
        was = null;
        defs?.remove();
        defs = null;
      }
    };
  }
};
