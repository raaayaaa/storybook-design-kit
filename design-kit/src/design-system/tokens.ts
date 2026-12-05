// Design check: a design system's tokens, read from what a project has. No browser, no Node: the preview and the tests
// call it with plain data. Sources: a tokens file (W3C design tokens with $value/$type, Tokens Studio with value/type and
// $themes, Style Dictionary, a theme object such as MUI's or Tamagui's, a resolved Tailwind theme) or CSS variables by theme.
// A value is understood by its type when the file says it, else by its name ("radius", "font size") and what it looks like.
import { parseRgba } from '../kit-ui/contrast.ts';
import type { Kind, Token, TokenFiles } from './types.ts';

export type Rgba = [number, number, number, number];

// ---- values ----

export const colourOf = parseRgba;

const hex2 = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
/** A colour written one way: #rrggbb, or #rrggbbaa when see-through. */
export const hexOf = (c: Rgba) => `#${hex2(c[0])}${hex2(c[1])}${hex2(c[2])}${c[3] < 1 ? hex2(c[3] * 255) : ''}`;

/** A length as pixels: 12, '12px', '0.75rem'. null for anything else (calc, var, %, em, auto). */
export const lengthPx = (v: unknown, rootPx = 16): number | null => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  const m = /^\s*(-?\d*\.?\d+)\s*(px|rem)?\s*$/.exec(v);
  if (!m) return null;
  const n = parseFloat(m[1] ?? '');
  return m[2] === 'rem' ? n * rootPx : n;
};

// ---- what a token is for ----

/** The words of a token's path: ['fontSize', 'sm'] -> 'font-size-sm'. */
const wordsOf = (path: readonly string[]) =>
  path
    .map((p) => p.replace(/([a-z0-9])([A-Z])/g, '$1-$2'))
    .join('-')
    .toLowerCase()
    .replace(/[\s_.]+/g, '-');
const has = (w: string, re: string) => new RegExp(`(^|-)(${re})(-|$)`).test(w);

// types as design token files write them (W3C and Tokens Studio)
const TYPES: Record<string, Kind | 'typography' | 'skip'> = {
  color: 'colour',
  borderradius: 'radius',
  fontsize: 'fontSize',
  fontsizes: 'fontSize',
  lineheight: 'lineHeight',
  lineheights: 'lineHeight',
  fontweight: 'fontWeight',
  fontweights: 'fontWeight',
  fontfamily: 'fontFamily',
  fontfamilies: 'fontFamily',
  letterspacing: 'letterSpacing',
  shadow: 'shadow',
  boxshadow: 'shadow',
  typography: 'typography',
  duration: 'skip',
  cubicbezier: 'skip',
  opacity: 'skip',
  number: 'skip'
};

/** What a value at this path is for, or null when the check has no use for it (breakpoints, timings, z-index...). */
export const kindOf = (path: readonly string[], value: unknown, type?: string): Kind | null => {
  const w = wordsOf(path);
  const t = TYPES[(type ?? '').toLowerCase().replace(/[^a-z]/g, '')];
  if (t === 'skip') return null;
  if (t && t !== 'typography') return t;
  const text = typeof value === 'string' ? value.trim() : '';
  if (has(w, 'shadow|shadows|elevation|box-shadow|drop-shadow')) return typeof value === 'string' && /(rgba?|hsla?|oklch|#)/i.test(text) ? 'shadow' : null;
  if (/gradient\(|^url\(/i.test(text)) return null;
  // a colour is a colour whatever its name says ("primary-container", "text-primary")
  if (text && colourOf(text) && !has(w, 'gradient|gradients')) return 'colour';
  if (has(w, 'radius|radii|rounded|corner|corners|border-radius')) return lengthPx(value) !== null ? 'radius' : null;
  if (has(w, 'line-height|lineheight|line-heights|leading|lh')) return lengthPx(value) !== null ? 'lineHeight' : null;
  if (has(w, 'letter-spacing|letterspacing|tracking')) return lengthPx(value) !== null ? 'letterSpacing' : null;
  if (has(w, 'weight|weights|font-weight')) return /^\d{3}$/.test(String(value).trim()) ? 'fontWeight' : null;
  if (has(w, 'family|families|font-family|typeface|fonts') && typeof value === 'string' && lengthPx(value) === null && !colourOf(value)) return 'fontFamily';
  // 'f' is Tamagui's font prefix (--f-size-md)
  if (has(w, 'font-size|fontsize|font-sizes|text|type|fs|size|sizes') && has(w, 'font|text|type|fs|f|typography|font-size|font-sizes') && !colourOf(text))
    return lengthPx(value) !== null ? 'fontSize' : null;
  // sizes that are no spacing: breakpoints, timings, layers, widths
  if (has(w, 'breakpoint|breakpoints|screen|screens|z|z-index|zindex|duration|delay|ease|easing|opacity|transition|animation|keyframes|aspect|aspect-ratio|columns|grid|container|width|height|max|min|blur|scale|order|cursor|content|transform'))
    return null;
  if (has(w, 'space|spaces|spacing|spacings|gap|gaps|gutter|gutters|pad|padding|margin|inset|unit|units|size|sizes|spacer|spacers'))
    return lengthPx(value) !== null ? 'space' : null;
  return null;
};

/** A value written the way the check compares it: colours as hex, lengths as px, weights as numbers. */
export const normalise = (kind: Kind, value: unknown, rootPx = 16): string | number | null => {
  if (kind === 'colour') {
    const c = typeof value === 'string' ? colourOf(value) : null;
    // fully see-through ("transparent") is no colour to match
    return c && c[3] > 0 ? hexOf(c) : null;
  }
  if (kind === 'fontWeight') {
    const n = Number(String(value).trim());
    return Number.isFinite(n) ? n : null;
  }
  if (kind === 'fontFamily') return Array.isArray(value) ? value.join(', ') : typeof value === 'string' ? value.trim() : null;
  if (kind === 'shadow') return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : null;
  if (kind === 'lineHeight' && typeof value === 'number' && value > 0 && value < 4) return value; // a ratio (1.5)
  return lengthPx(value, rootPx);
};

// ---- a tokens tree ----

type Leaf = { raw: unknown; type?: string; modes?: Record<string, unknown> };
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const META = new Set(['description', 'comment', 'attributes', 'deprecated', '$description', '$extensions', '$type', '$deprecated', '$metadata', '$themes', 'filePath', 'isSource', 'original', 'path', 'name']);

// the modes a leaf carries for itself ($extensions.mode, Figma variables' modes)
const modesOf = (o: Record<string, unknown>): Record<string, unknown> | undefined => {
  const ext = isObj(o.$extensions) ? o.$extensions : undefined;
  const m = (ext && (isObj(ext.mode) ? ext.mode : isObj(ext.modes) ? ext.modes : undefined)) ?? (isObj(o.modes) ? o.modes : undefined);
  return m && Object.keys(m).length ? m : undefined;
};

/** Every value in a tree by its dotted path, with the type its file gives (a group's $type passes down). */
export const flatten = (tree: unknown, prefix: string[] = [], groupType?: string, out = new Map<string, Leaf>()): Map<string, Leaf> => {
  if (Array.isArray(tree)) {
    // a font stack, or Tailwind's ['0.875rem', { lineHeight: '1.25rem' }]
    const first = tree[0];
    if (tree.every((x) => typeof x === 'string') && wordsOf(prefix).match(/famil|font/)) out.set(prefix.join('.'), { raw: tree.join(', '), type: groupType });
    else if (typeof first === 'string' || typeof first === 'number') {
      out.set(prefix.join('.'), { raw: first, type: groupType });
      if (isObj(tree[1])) flatten(tree[1], prefix, groupType, out);
    }
    return out;
  }
  if (!isObj(tree)) {
    if (typeof tree === 'string' || typeof tree === 'number') out.set(prefix.join('.'), { raw: tree, type: groupType });
    return out;
  }
  const type = typeof tree.$type === 'string' ? tree.$type : typeof tree.type === 'string' && ('value' in tree || '$value' in tree) ? tree.type : groupType;
  if ('$value' in tree) {
    out.set(prefix.join('.'), { raw: tree.$value, type, modes: modesOf(tree) });
    return out;
  }
  if ('value' in tree && (typeof tree.value !== 'object' || tree.value === null || 'type' in tree || Array.isArray(tree.value) || isObj(tree.value))) {
    out.set(prefix.join('.'), { raw: tree.value, type, modes: modesOf(tree) });
    return out;
  }
  // Tamagui's tokens: { val: 12 }
  if ('val' in tree && Object.keys(tree).length <= 3) {
    out.set(prefix.join('.'), { raw: tree.val, type });
    return out;
  }
  for (const [k, v] of Object.entries(tree)) if (!META.has(k)) flatten(v, [...prefix, k], type, out);
  return out;
};

// {color.blue.500} (Style Dictionary may add .value): another token's value, looked up in the same theme
const ALIAS = /\{([^{}]+)\}/g;
const resolve = (raw: unknown, find: (name: string) => unknown, depth = 0): unknown => {
  if (depth > 10) return undefined;
  if (Array.isArray(raw)) return raw.map((x) => resolve(x, find, depth + 1));
  if (isObj(raw)) return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, resolve(v, find, depth + 1)]));
  if (typeof raw !== 'string' || !raw.includes('{')) return raw;
  const whole = /^\{([^{}]+)\}$/.exec(raw.trim());
  if (whole) return resolve(find((whole[1] ?? '').replace(/\.\$?value$/, '')), find, depth + 1);
  const text = raw.replace(ALIAS, (m, name: string) => {
    const v = resolve(find(name.replace(/\.\$?value$/, '')), find, depth + 1);
    return typeof v === 'string' || typeof v === 'number' ? String(v) : m;
  });
  // simple sums Tokens Studio allows: "8px * 2", "4 + 4"
  const sum = /^\s*(-?\d*\.?\d+)(px|rem)?\s*([*/+-])\s*(-?\d*\.?\d+)(px|rem)?\s*$/.exec(text);
  if (sum) {
    const a = parseFloat(sum[1] ?? '');
    const b = parseFloat(sum[4] ?? '');
    const unit = sum[2] ?? sum[5] ?? '';
    const r = sum[3] === '*' ? a * b : sum[3] === '/' ? a / b : sum[3] === '+' ? a + b : a - b;
    return `${r}${unit}`;
  }
  return text;
};

// a W3C shadow ({ color, offsetX, offsetY, blur, spread }, or a list of them) as CSS
const shadowCss = (v: unknown): string | null => {
  const one = (s: unknown) => {
    if (!isObj(s)) return typeof s === 'string' ? s : '';
    const px = (x: unknown) => (typeof x === 'number' ? `${x}px` : String(x ?? 0));
    return `${s.inset || s.type === 'innerShadow' ? 'inset ' : ''}${px(s.offsetX ?? s.x)} ${px(s.offsetY ?? s.y)} ${px(s.blur)} ${px(s.spread)} ${String(s.color ?? '')}`.trim();
  };
  const out = Array.isArray(v) ? v.map(one).filter(Boolean).join(', ') : one(v);
  return out || null;
};

const THEME_NAME = /^(light|dark|dim|dimmed|high-?contrast|contrast|default|brand[-\w]*|[\w-]*(theme|mode)[-\w]*)$/i;
/** A set or top-level group named like a theme: light, dark, high-contrast, brand-a, theme-x. */
export const isThemeName = (name: string) => THEME_NAME.test(name);

// the tokens of one theme (or of all, theme ''), from its leaves
type Add = (name: string, kind: Kind, theme: string, value: string | number) => void;
const tokensOf = (leaves: Map<string, Leaf>, theme: string, add: Add, rootPx: number) => {
  const find = (name: string) => leaves.get(name)?.raw;
  const one = (name: string, raw: unknown, type: string | undefined, t: string) => {
    const v = resolve(raw, find);
    const path = name.split('.');
    // a text style holds several values: each is a token of its own kind
    if ((type ?? '').toLowerCase() === 'typography' || (isObj(v) && ('fontSize' in v || 'fontFamily' in v) && !('color' in v))) {
      if (isObj(v))
        for (const [k, x] of Object.entries(v)) {
          const kind = kindOf([...path, k], x, k);
          const n = kind ? normalise(kind, x, rootPx) : null;
          if (kind && n !== null) add(`${name}.${k}`, kind, t, n);
        }
      return;
    }
    const isShadow = /shadow/i.test(type ?? '') || (isObj(v) && 'offsetX' in v) || (Array.isArray(v) && isObj(v[0]) && 'offsetX' in v[0]);
    const value = isShadow ? shadowCss(v) : v;
    const kind = isShadow ? 'shadow' : kindOf(path, value, type);
    const n = kind ? normalise(kind, value, rootPx) : null;
    if (kind && n !== null) add(name, kind, t, n);
  };
  for (const [name, leaf] of leaves) {
    one(name, leaf.raw, leaf.type, theme);
    for (const [mode, raw] of Object.entries(leaf.modes ?? {})) one(name, raw, leaf.type, mode);
  }
};

export type Read = { themes: string[]; tokens: Token[] };

const collector = (refOf: (name: string) => string) => {
  const byName = new Map<string, Token>();
  const add: Add = (name, kind, theme, value) => {
    const t = byName.get(name) ?? { name, kind, ref: refOf(name), values: {} };
    t.values[theme] = value;
    byName.set(name, t);
  };
  return { add, tokens: () => [...byName.values()] };
};

/** The tokens of a tokens file, a value per theme. Themes: Tokens Studio's, else sets or top-level groups named like one. */
export const readFiles = (files: Pick<TokenFiles, 'sets' | 'themes'>, rootPx = 16): Read => {
  const c = collector((name) => name);
  const themes = new Set<string>();
  let { sets } = files;
  // one file whose top-level groups are themes ({ light: {...}, dark: {...}, base: {...} }): its other groups keep their
  // names (an alias says {base.blue}), a theme's own don't (its link is "link" in every theme)
  const kept = new Set<string>();
  const only = Object.keys(sets).length === 1 ? sets[Object.keys(sets)[0] ?? ''] : undefined;
  if (!files.themes.length && isObj(only)) {
    const named = Object.keys(only).filter((k) => !k.startsWith('$') && isThemeName(k));
    if (named.length >= 2) {
      sets = Object.fromEntries(Object.entries(only).filter(([k]) => !k.startsWith('$')));
      for (const k of Object.keys(sets)) if (!isThemeName(k)) kept.add(k);
    }
  }
  const merged = (names: string[]) => {
    const all = new Map<string, Leaf>();
    for (const n of names) for (const [k, v] of flatten(sets[n], kept.has(n) ? [n] : [])) all.set(k, v);
    return all;
  };
  if (files.themes.length) {
    for (const th of files.themes) {
      themes.add(th.name);
      tokensOf(merged(th.sets.filter((s) => s in sets)), th.name, c.add, rootPx);
    }
  } else {
    const themeSets = Object.keys(sets).filter((s) => s !== '' && isThemeName(s));
    const shared = Object.keys(sets).filter((s) => !themeSets.includes(s));
    if (themeSets.length) {
      // a shared set's alias is read inside each theme, where the theme's own values win
      for (const th of themeSets) {
        themes.add(th);
        tokensOf(merged([...shared, th]), th, c.add, rootPx);
      }
    } else tokensOf(merged(shared), '', c.add, rootPx);
  }
  const tokens = c.tokens();
  for (const t of tokens) for (const k of Object.keys(t.values)) if (k) themes.add(k);
  return { themes: [...themes], tokens };
};

/** The tokens of CSS variables by theme ('' = :root, every theme): { '': { '--brand': (its value) }, dark: {...} }. */
export const readVars = (byTheme: Record<string, Record<string, string>>, rootPx = 16): Read => {
  const c = collector((name) => `var(--${name})`);
  const lookup = (theme: string, name: string) => byTheme[theme]?.[name] ?? byTheme['']?.[name];
  const expand = (theme: string, value: string, depth = 0): string =>
    depth > 10 ? value : value.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g, (_m, n: string, fb?: string) => {
      const v = lookup(theme, n);
      return v !== undefined ? expand(theme, v, depth + 1) : (fb ?? '').trim();
    });
  for (const [theme, vars] of Object.entries(byTheme))
    for (const [name, raw] of Object.entries(vars)) {
      const path = [name.replace(/^--/, '')];
      const value = expand(theme, raw.trim());
      const kind = kindOf(path, value);
      const n = kind ? normalise(kind, value, rootPx) : null;
      if (kind && n !== null) c.add(path[0] ?? name, kind, theme, n);
    }
  return { themes: Object.keys(byTheme).filter(Boolean), tokens: c.tokens() };
};

// the theme a rule's selector sets variables for: '' for :root / html / body (and a font's own rule, Tamagui's
// :root .font_body), a name for [data-theme=dark], .dark, .theme-dark, Tamagui's :root .t_dark; null for anything else
// (a component's own variables, Tamagui's component themes such as .t_light_Button)
const THEME_CLASS = /^(?:t_)?((?:theme[-_])?(?:light|dark|dim|dimmed|(?:light[-_]|dark[-_])?high[-_]?contrast|contrast)(?:[-_](?:theme|mode))?)$/i;
export const themeOf = (selector: string, dark: boolean): string | null => {
  if (/data-kit|#storybook|\.sb-|\.docs-story|\.sbdocs/.test(selector)) return null;
  // a language's own fonts (Tamagui's .t_lang-*) are no theme
  for (const one of selector.split(',').map((s) => s.trim()).filter((s) => !/t_lang-/.test(s))) {
    const attr = /\[data-(?:theme|mode|color-scheme|scheme|color-mode|bs-theme)[~|^*]?=\s*["']?([\w-]+)/.exec(one);
    if (attr) return attr[1] ?? null;
    const rest = one.replace(/^(?:(?::root|html|body|:host)\s*)+/, '').trim();
    if (!rest || /^\.font_[\w-]+$/.test(rest)) return dark ? 'dark' : '';
    // a chain of classes (.t_dark .t_light): the innermost one is the theme
    if (/^(?:\.[\w-]+\s*)+$/.test(rest)) {
      const last = /\.([\w-]+)\s*$/.exec(rest)?.[1] ?? '';
      const m = THEME_CLASS.exec(last);
      if (m) return (m[1] ?? '').toLowerCase();
    }
  }
  return null;
};
