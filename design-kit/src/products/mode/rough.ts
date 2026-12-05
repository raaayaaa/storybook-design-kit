// The rough look: the app's own colours swapped by lightness, no new colour. Greys and whites trade places (dark), or go to the
// app's lightest and darkest (high contrast); coloured ones (brand, error) stay. Pure: the preview hands in the CSS rules.
import { lum, parseRgba } from '../../kit-ui/contrast.ts';

export type Look = '' | 'dark' | 'dim' | 'hc' | 'darkhc';
/** One style rule of the app: its selector, its declarations, and the @media / @supports it sits in. */
export type Rule = { sel: string; decls: [string, string][]; wrap: string[] };
type Rgb = [number, number, number];
type Role = 'text' | 'line' | 'fill';

const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi;
const FUNC = /\b(?:rgba?|hsla?|oklch|oklab|lch|lab)\([^)]*\)/gi;
const TOKEN = new RegExp(`${HEX.source}|${FUNC.source}|\\b(?:white|black)\\b`, 'gi');

/** A colour as rgb and alpha (as text, '' when solid), or null when the text is not a colour this reads. */
export const parse = (text: string): { rgb: Rgb; alpha: string } | null => {
  const c = parseRgba(text);
  return c && { rgb: [c[0], c[1], c[2]], alpha: c[3] < 1 ? String(+c[3].toFixed(3)) : '' };
};
const hex = ([r, g, b]: Rgb) => `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
// a grey or a white: the channels close together (a tinted grey counts)
const neutral = ([r, g, b]: Rgb) => Math.max(r, g, b) - Math.min(r, g, b) < 26;

const roleOf = (prop: string): Role => {
  const p = prop.toLowerCase();
  if (p.startsWith('--')) return /text|fg|foreground|ink|font|copy|label|icon/.test(p) ? 'text' : /border|line|stroke|outline|divider|rule|separator/.test(p) ? 'line' : 'fill';
  if (p === 'color' || p === 'caret-color' || p === 'fill' || p === '-webkit-text-fill-color') return 'text';
  if (/^(border|outline|stroke|column-rule|text-decoration)/.test(p)) return 'line';
  return 'fill';
};
const COLOURED = /color|background|border|outline|fill|stroke|shadow|column-rule|text-decoration|^--/i;

/** The app's greys and whites, darkest first: the only colours a rough look uses. */
export const palette = (rules: readonly Rule[]): string[] => {
  const seen = new Map<string, number>();
  for (const r of rules)
    for (const [p, v] of r.decls) {
      if (!COLOURED.test(p)) continue;
      for (const t of v.match(TOKEN) ?? []) {
        const c = parse(t);
        if (c && neutral(c.rgb)) seen.set(hex(c.rgb), lum(c.rgb));
      }
    }
  return [...seen].sort((a, b) => a[1] - b[1]).map(([h]) => h);
};

/** Where one grey of the app goes in a look (by its place in the palette, darkest first). */
export const swap = (pal: readonly string[], colour: string, look: Look, role: Role): string => {
  const n = pal.length;
  const i = pal.indexOf(colour);
  if (i < 0 || n < 2) return colour;
  const at = (k: number) => pal[k] ?? colour;
  const lightOf = (k: number) => lum(parse(at(k))?.rgb ?? [0, 0, 0]);
  let j = i;
  if (look === 'dark' || look === 'darkhc') j = n - 1 - i;
  // dimmed: the darkest place is skipped, so the backgrounds stay a step lighter
  if (look === 'dim') j = Math.max(n - 1 - i, n > 2 ? 1 : 0);
  if (look === 'hc' || look === 'darkhc') {
    const darkPage = look === 'darkhc';
    if (role === 'line') return at(darkPage ? n - 1 : 0);
    return at(lightOf(j) >= (lightOf(0) + lightOf(n - 1)) / 2 ? n - 1 : 0);
  }
  return at(j);
};

const swapValue = (pal: readonly string[], value: string, look: Look, role: Role) =>
  value.replace(TOKEN, (t) => {
    const c = parse(t);
    if (!c || !neutral(c.rgb)) return t;
    const to = swap(pal, hex(c.rgb), look, role);
    if (to === hex(c.rgb)) return t;
    if (!c.alpha) return to;
    // the app's own see-through kept, as a two-digit alpha on the hex
    return to + Math.round(Number(c.alpha) * 255).toString(16).padStart(2, '0');
  });

// a selector, scoped to the look's mark on <html> (a selector that starts at the root keeps it there)
const scope = (sel: string, mark: string) =>
  sel
    .split(/,(?![^(]*\))/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (/^(:root|html)(?![\w-])/i.test(s) ? s.replace(/^(:root|html)/i, `$1${mark}`) : `html${mark} ${s}`))
    .join(', ');

/** The CSS of a look: each of the app's rules again, under the look's mark, with its greys swapped. Empty when nothing changes. */
export const lookCss = (rules: readonly Rule[], look: Look, mark: string): string => {
  if (!look) return '';
  const pal = palette(rules);
  if (pal.length < 2) return '';
  const dark = look !== 'hc';
  const out: string[] = [];
  for (const r of rules) {
    // text on a coloured background (a brand button) keeps its colour
    const bg = r.decls.find(([p]) => /^background(-color)?$/i.test(p))?.[1].match(TOKEN)?.map(parse);
    const onColour = Boolean(bg?.some((c) => c && !neutral(c.rgb)));
    const decls = r.decls.flatMap(([p, v]) => {
      if (!COLOURED.test(p)) return [];
      const role = roleOf(p);
      if (role === 'text' && onColour && !p.startsWith('--')) return [];
      const to = swapValue(pal, v, look, role);
      return to === v ? [] : [`${p}: ${to}`];
    });
    if (!decls.length) continue;
    const body = `${scope(r.sel, mark)} { ${decls.join('; ')} }`;
    out.push(r.wrap.reduceRight((inner, w) => `${w} { ${inner} }`, body));
  }
  // a page with no colour of its own: the browser's black on white, turned too (the app's own body rule wins over this)
  if (dark) out.unshift(`:where(html${mark}) body { color: ${pal.at(-1)}; background-color: ${pal.at(look === 'dim' && pal.length > 2 ? 1 : 0)}; }`);
  return out.join('\n');
};

/** The look from the rough settings: theme 'light' | 'dark' | 'dim', contrast 'normal' | 'high'. */
export const lookOf = (theme: unknown, contrast: unknown): Look => {
  const high = contrast === 'high';
  if (theme === 'dark' || theme === 'dim') return high ? 'darkhc' : (theme as Look);
  return high ? 'hc' : '';
};
