// Journey, both sides: the screen size pictures and live screens are drawn at, and the settings that change a screen's look. Pure.
import { viewportSize, type ViewportParam } from '../../../viewport.ts';
import { routeFor } from '../click/match.ts';

/** No size picked: a phone's maps, or a desktop's. */
export const DEFAULT_SIZE = { w: 393, h: 852 };
export const DESKTOP_SIZE = { w: 1440, h: 900 };
/** From this zoom the screens nearest the middle draw live (with pictures); without pictures from much further out. */
export const LIVE_K = 0.45;
export const LIVE_K_NO_PICTURES = 0.1;

/** Screen size's own size when that product is on, else Storybook's viewport, else the app's start size. */
export const screenSize = (globals: Record<string, unknown> | undefined, param: ViewportParam | undefined, picked?: { w: number | null; h: number | null }, start?: unknown) =>
  picked?.w && picked.h ? { w: picked.w, h: picked.h } : (viewportSize(globals, param) ?? (start === 'desktop' ? DESKTOP_SIZE : DEFAULT_SIZE));

// Settings that change how a screen looks travel with it (theme, language...); the size travels on its own.
// (the rest: what is drawn around a screen, or what a tap on it does)
const SKIP = new Set(['viewport', 'measureEnabled', 'outline', 'grid', 'clickThrough', 'screenDevice', 'screenFrame', 'screenOrientation', 'screenStyle', 'screenCamera', 'screenBrowserBar', 'screenWidth', 'screenHeight', 'screenLength']);
const SAFE = /^[A-Za-z0-9_.\- #]+$/;
/** Storybook's globals in its URL form ("key:value;key:!true"), the ones that change a screen's look. */
export const globalsText = (globals: Record<string, unknown> | undefined) => {
  const out: string[] = [];
  const add = (k: string, v: unknown) => {
    if (SKIP.has(k.split('.').pop()!)) return;
    if (typeof v === 'boolean') out.push(`${k}:!${v}`);
    else if (typeof v === 'number' && Number.isFinite(v)) out.push(`${k}:${v}`);
    else if (typeof v === 'string' && v && SAFE.test(v)) out.push(`${k}:${v}`);
    else if (v && typeof v === 'object' && !Array.isArray(v)) for (const [s, x] of Object.entries(v)) add(`${k}.${s}`, x);
  };
  for (const [k, v] of Object.entries(globals ?? {})) if (SAFE.test(k)) add(k, v);
  return out.sort().join(';');
};


/** A clickable on a screen, as the picture taker saw it (names lower case). */
export type El = { x: number; y: number; w: number; h: number; names: string[]; href?: string };
const norm = (t: string | undefined) => (t ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
// '/plants/:id' matches '/plants/fern'
const addressMatches = (pattern: string, href = '') => Boolean(pattern && href && routeFor([{ pattern, story: 'this' }], href.split('#').pop() ?? href));
/** The clickable that fires a line: by its words (shown text or name), else a longer name that starts with them, else its address. */
export const findEl = (els: El[], words: string | undefined, address: string | undefined): El | null => {
  const w = norm(words);
  if (w) {
    const exact = els.find((e) => e.names.includes(w));
    if (exact) return exact;
    const start = els.find((e) => e.names.some((n) => n.startsWith(w) && n.length <= w.length + 24));
    if (start) return start;
  }
  return address ? (els.find((e) => addressMatches(address, e.href)) ?? null) : null;
};
