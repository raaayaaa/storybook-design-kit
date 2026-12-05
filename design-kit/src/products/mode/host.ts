// The app's own light and dark, found without any setup: a global whose choices read light and dark, else a dark style in its CSS.
import type { HostMode, HostStyle, HostSystem } from './shared.ts';

type Item = { value: string; title: string };
const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z]/g, '');
// a global's choices: toolbar items or options, as strings or { value, title }
const itemsOf = (g: unknown): Item[] => {
  const t = g as { toolbar?: { items?: unknown }; options?: unknown } | undefined;
  const raw = t?.toolbar?.items ?? t?.options;
  const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.entries(raw) : [];
  return list.flatMap((i): Item[] => {
    if (typeof i === 'string') return [{ value: i, title: i }];
    if (Array.isArray(i)) return [{ value: String(i[0]), title: String((i[1] as { name?: string })?.name ?? i[0]) }];
    const o = i as { value?: unknown; title?: unknown } | null;
    return o && o.value !== undefined ? [{ value: String(o.value), title: String(o.title ?? o.value) }] : [];
  });
};
const find = (items: Item[], names: string[]) => items.find((i) => names.includes(norm(i.value)) || names.includes(norm(i.title)));
const LIGHT = ['light', 'lightmode'];
const DARK = ['dark', 'darkmode'];
const HIGH = ['highcontrast', 'hc', 'high', 'contrasthigh'];
const NORMAL = ['normal', 'default', 'standard', 'regular', 'off', 'none'];

/** A host global whose choices look like light and dark, with its high contrast (a third choice, or a global of its own). */
export const detectGlobal = (globalTypes: Record<string, unknown> | undefined, skip: readonly string[] = []): Extract<HostMode, { via: 'global' }> | null => {
  const entries = Object.entries(globalTypes ?? {}).filter(([k]) => !skip.includes(k));
  for (const [key, g] of entries) {
    const items = itemsOf(g);
    const light = find(items, LIGHT);
    const dark = find(items, DARK);
    if (!light || !dark) continue;
    const out: Extract<HostMode, { via: 'global' }> = { via: 'global', global: key, values: { light: light.value, dark: dark.value } };
    const hcHere = find(items, HIGH);
    if (hcHere) out.contrast = { global: key, values: { normal: light.value, high: hcHere.value } };
    else
      for (const [other, og] of entries) {
        const oi = itemsOf(og);
        const high = other !== key ? find(oi, HIGH) : undefined;
        const normal = high && (find(oi, NORMAL) ?? oi.find((i) => i.value !== high.value));
        if (high && normal) {
          out.contrast = { global: other, values: { normal: normal.value, high: high.value } };
          break;
        }
      }
    return out;
  }
  return null;
};

// a global that picks a design system or brand, by its name or description
const SYSTEM_NAME = /design\s*-?\s*systems?|^ds$|brand|white\s*-?\s*label/i;
const describe = (g: unknown) => String((g as { description?: unknown; name?: unknown } | undefined)?.description ?? (g as { name?: unknown } | undefined)?.name ?? '');
/** A host global that picks one of several design systems: named so (design system, brand), or a `theme` global whose choices
 * are not light, dark or contrast (as addon-themes sets up for brands). Two choices at least. */
export const detectSystem = (globalTypes: Record<string, unknown> | undefined, skip: readonly string[] = []): HostSystem | null => {
  const isLook = (i: Item) => [...LIGHT, ...DARK, ...HIGH, ...NORMAL, 'dim', 'dimmed', 'darkdimmed', 'system', 'auto'].some((n) => n === norm(i.value) || n === norm(i.title));
  for (const [key, g] of Object.entries(globalTypes ?? {})) {
    if (skip.includes(key)) continue;
    const items = itemsOf(g);
    if (items.length < 2 || items.some(isLook)) continue;
    if (SYSTEM_NAME.test(key) || SYSTEM_NAME.test(describe(g)) || /^theme$/i.test(key)) return { global: key, options: items };
  }
  return null;
};

const ATTR = /\[\s*(data-[\w-]*(?:theme|mode)[\w-]*)\s*=\s*["']?dark["']?\s*\]/i;
const CLASS = /\.dark(?![\w-])/;
/** A dark style in the page: by a data attribute, a `.dark` class, or a prefers-color-scheme rule. The kit's own marks are skipped. */
export const detectStyle = (selectors: readonly string[], medias: readonly string[] = []): HostStyle | null => {
  for (const s of selectors) {
    const m = ATTR.exec(s);
    if (m?.[1] && !/^data-(kit|design)-/i.test(m[1])) return { kind: 'attr', name: m[1] };
  }
  if (selectors.some((s) => CLASS.test(s))) return { kind: 'class' };
  if (medias.some((m) => /prefers-color-scheme\s*:\s*dark/i.test(m))) return { kind: 'media' };
  return null;
};

type Themed = Pick<Element, 'getAttribute' | 'setAttribute' | 'removeAttribute' | 'classList'>;
/** Switches the app's own theme where its style sits (`<html>` first, then `<body>`). What was there is put back when nothing is picked, and never touched until then. */
export const themeSwitch = (els: () => readonly Themed[]) => {
  let was: { style: HostStyle; values: (string | null)[] } | undefined;
  const read = (e: Themed, s: HostStyle) => (s.kind === 'attr' ? e.getAttribute(s.name) : s.kind === 'class' && e.classList.contains('dark') ? 'dark' : null);
  const write = (e: Themed, s: HostStyle, v: string | null) => {
    if (s.kind === 'class') e.classList.toggle('dark', v === 'dark');
    else if (s.kind === 'attr') v === null ? e.removeAttribute(s.name) : e.setAttribute(s.name, v);
  };
  return {
    isDark: (style: HostStyle | null) => style !== null && els().some((e) => read(e, style) === 'dark'),
    set: (style: HostStyle | null, pick: 'light' | 'dark' | null) => {
      const old = was;
      if (!pick || !style) {
        if (old) els().forEach((e, i) => write(e, old.style, old.values[i] ?? null));
        was = undefined;
        return;
      }
      const { values } = (was ??= { style, values: els().map((e) => read(e, style)) });
      els().forEach((e, i) => {
        if (pick === 'dark' ? i === 0 || values[i] !== null : read(e, style) === 'dark') write(e, style, pick);
      });
    }
  };
};

/** A media condition as if the computer were set to the picked theme. */
export const mediaAs = (text: string, pick: 'light' | 'dark'): string =>
  text.replace(/prefers-color-scheme\s*:\s*(dark|light)/gi, (_, v: string) => `min-width: ${v.toLowerCase() === pick ? '0px' : '99999px'}`);
