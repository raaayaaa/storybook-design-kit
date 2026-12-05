import { deltaE } from '../../../kit-ui/contrast.ts';
import { contrast, over, type RGB } from './colour.ts';

// What an interactive control looks like in one state, and whether two looks are "the same". Numbers in, answers out: no page.

export type Rgba = { rgb: RGB; a: number };
export type Look = {
  outline: { w: number; offset: number; c: Rgba } | null;
  borders: ({ w: number; c: Rgba } | null)[];
  bg: Rgba | null;
  bgImage: string;
  color: Rgba | null;
  paint: string; // fill and stroke of an icon, as text
  shadow: string;
  opacity: number;
  transform: string;
  deco: string;
  filter: string;
};

/** Under this a colour change is not noticed (CIEDE2000). */
export const SAME_DELTA_E = 2;
/** Under this an opacity change is not noticed. */
export const SAME_OPACITY = 0.03;
/** Under this a width change (px) is not noticed. */
export const SAME_WIDTH = 0.5;

const CLEAR: Rgba = { rgb: [0, 0, 0], a: 0 };
const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [0, 0, 0];

// Two colours differ when they look different over white or over black (so a see-through one is judged as it shows).
export const colourDiffers = (x: Rgba | null, y: Rgba | null): boolean => {
  const a = x ?? CLEAR;
  const b = y ?? CLEAR;
  return [WHITE, BLACK].some((back) => deltaE(over(a.rgb, a.a, back), over(b.rgb, b.a, back)) >= SAME_DELTA_E);
};

const edgeDiffers = (a: { w: number; c: Rgba } | null, b: { w: number; c: Rgba } | null): boolean => {
  if (!a || !b) return Boolean(a) !== Boolean(b);
  return Math.abs(a.w - b.w) >= SAME_WIDTH || colourDiffers(a.c, b.c);
};

/** What changed between two looks of the same element, as short words. Empty: the same. */
export const lookChanges = (a: Look, b: Look): string[] => {
  const out: string[] = [];
  if (a.outline || b.outline) {
    if (edgeDiffers(a.outline, b.outline)) out.push('outline');
  }
  if (a.borders.some((e, i) => edgeDiffers(e, b.borders[i] ?? null))) out.push('border');
  if (colourDiffers(a.bg, b.bg)) out.push('background');
  if (a.bgImage !== b.bgImage) out.push('background');
  if (colourDiffers(a.color, b.color)) out.push('text colour');
  if (a.paint !== b.paint) out.push('icon colour');
  if (a.shadow !== b.shadow) out.push('shadow');
  if (Math.abs(a.opacity - b.opacity) >= SAME_OPACITY) out.push('opacity');
  if (a.transform !== b.transform) out.push('transform');
  if (a.deco !== b.deco) out.push('underline');
  if (a.filter !== b.filter) out.push('filter');
  return out;
};

/** The same, across the control and the pieces round it, compared one to one. */
export const probesChange = (a: Look[], b: Look[]): string[] => {
  const out = new Set<string>();
  a.forEach((l, i) => {
    const m = b[i];
    if (m) for (const c of lookChanges(l, m)) out.add(c);
  });
  return [...out];
};

// ---- the focus ring ----

/** The ring a shadow draws: a layer with no offset and no blur but a spread. */
export type RingShadow = { c: Rgba; spread: number };
export const ringShadows = (value: string): RingShadow[] => {
  if (!value || value === 'none') return [];
  const out: RingShadow[] = [];
  let depth = 0;
  let from = 0;
  const layers: string[] = [];
  for (let i = 0; i <= value.length; i++) {
    const ch = value[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if ((ch === ',' && depth === 0) || i === value.length) {
      layers.push(value.slice(from, i).trim());
      from = i + 1;
    }
  }
  for (const layer of layers) {
    if (/\binset\b/.test(layer)) continue;
    const m = /rgba?\(([^)]+)\)/.exec(layer);
    if (!m) continue;
    const n = (m[1] ?? '')
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    const rest = layer
      .replace(m[0], '')
      .trim()
      .split(/\s+/)
      .map((t) => parseFloat(t));
    const [x, y, blur, spread] = rest;
    if (x === 0 && y === 0 && !blur && (spread ?? 0) >= 1)
      out.push({
        c: { rgb: [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0], a: n.length > 3 ? (n[3] ?? 1) : 1 },
        spread: spread ?? 0
      });
  }
  return out;
};

/**
 * The best contrast of the ring a focused control draws (an outline or a shadow ring) against what it sits on; null
 * when it draws no ring of its own (the focus may show by another change). `outside` is what is behind a ring outside
 * the control, `inside` the control's own fill (for an outline drawn inward).
 */
export const ringContrast = (focus: Look, rest: Look, outside: RGB, inside: RGB): number | null => {
  const ratios: number[] = [];
  const on = (c: Rgba, back: RGB) => contrast(over(c.rgb, c.a, back), back);
  if (focus.outline && edgeDiffers(focus.outline, rest.outline))
    ratios.push(on(focus.outline.c, focus.outline.offset < 0 ? inside : outside));
  if (focus.shadow !== rest.shadow) for (const r of ringShadows(focus.shadow)) ratios.push(on(r.c, outside));
  return ratios.length ? Math.max(...ratios) : null;
};

/** Text contrast limits: normal text 4.5:1, large 3:1. */
export const needFor = (size: number, weight: number) => (size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5);
