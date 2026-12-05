// Simulate: smart invert, text spacing, reduced motion and forced colours, each a style sheet
// on the story root while on.
import { KIT } from '../../../kit-ui/colours.ts';
import { KIT_PARTS } from '../../../kit-ui/parts.ts';
import { alphaOf } from '../focus.ts';
import { G_FORCED, G_INVERT, G_MOTION, G_SPACING } from '../shared.ts';
import { sheetView } from './view.ts';

// a page with no colour of its own has nothing to invert: the browser's white is put under it
const bare = () => [document.documentElement, document.body].every((e) => alphaOf(getComputedStyle(e).backgroundColor) === 0);
// Invert the screen, turn the hue back, re-invert pictures, videos, svg images and the kit's own marks. On <html>: on any other
// element, bars fixed to the screen would move.
export const smartInvert = sheetView(
  G_INVERT,
  'data-dk-smart-invert',
  (r) => `html[data-dk-smart-invert] { --dk-invert: invert(1) hue-rotate(180deg); filter: var(--dk-invert);${bare() ? ' background-color: Canvas;' : ''} }
html[data-dk-smart-invert] body > :is(${KIT_PARTS}), html[data-dk-smart-invert] ${r} :is(img, picture, video, svg image, canvas) { filter: invert(1) hue-rotate(180deg); }`
);

// WCAG 1.4.12: line height 1.5, paragraph spacing 2 x font size, letter 0.12 em, word 0.16 em; !important wins over inline styles.
export const textSpacing = sheetView(
  G_SPACING,
  'data-dk-text-spacing',
  (r) => `html[data-dk-text-spacing] ${r} *:not(svg, svg *) { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
html[data-dk-text-spacing] ${r} p { margin-bottom: 2em !important; }`
);

// An approximation: animations and transitions end at once. The app's own reduced-motion rules (a media query) do not run.
export const reducedMotion = sheetView(
  G_MOTION,
  'data-dk-reduced-motion',
  (r) => `html[data-dk-reduced-motion] ${r} *, html[data-dk-reduced-motion] ${r} *::before, html[data-dk-reduced-motion] ${r} *::after {
  animation-duration: 0.001ms !important; animation-delay: 0s !important; animation-iteration-count: 1 !important;
  transition-duration: 0.001ms !important; transition-delay: 0s !important; scroll-behavior: auto !important; }`
);

// An approximation of a high-contrast palette: fills, shadows and pictures behind text go, text turns white, links yellow,
// borders stay as lines, a disabled control turns green. Not the system's own palette.
export const forcedColours = sheetView(G_FORCED, 'data-dk-forced-colours', (r) => {
  const c = KIT.a11y.forced;
  const f = `html[data-dk-forced-colours] ${r}`;
  return `${f}, ${f} *, ${f} *::before, ${f} *::after { background-color: ${c.bg} !important; background-image: none !important; color: ${c.text} !important; border-color: ${c.text} !important; box-shadow: none !important; text-shadow: none !important; text-decoration-color: currentColor !important; }
${f} :is(a[href], a[href] *) { color: ${c.link} !important; }
${f} :is(:disabled, [aria-disabled="true"], :disabled *, [aria-disabled="true"] *) { color: ${c.disabled} !important; border-color: ${c.disabled} !important; }
${f} :focus-visible { outline-color: ${c.focus} !important; }
${f} svg { color: ${c.text} !important; }`;
});
