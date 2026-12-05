// Accessibility problems, preview side: the pieces every check shares. Plain DOM, no framework: the scan works on any story. Only `fileOf` reads React, and only when it is there.
import { parseRgba } from '../../../kit-ui/contrast.ts';
import { fiberOf, fileOfFiber } from '../../../kit-ui/react.ts';
import { notTheApp } from '../marks.ts';
import { over, type RGB } from './colour.ts';
import type { CheckKey } from './list.ts';

export type Hit = { check: CheckKey; el: Element; message: string; what: string };

/** The kit's own parts are never looked at. */
export const isOurs = notTheApp;

/** The element a scan is limited to (the story's root); backgrounds are read up to it. */
export const scope: { el: Element | null } = { el: null };

let probe: HTMLElement | null = null;
const parsed = new Map<string, { rgb: RGB; a: number } | null>();
/** Any CSS colour string to numbers, through the browser itself. */
export const parseColor = (value: string): { rgb: RGB; a: number } | null => {
  const hit = parsed.get(value);
  if (hit !== undefined) return hit;
  let out: { rgb: RGB; a: number } | null = null;
  if (typeof value === 'string' && !value.startsWith('var(')) {
    if (!probe || !probe.isConnected) {
      probe = document.createElement('i');
      probe.setAttribute('data-dk-a11y', 'probe');
      probe.style.display = 'none';
      document.body.append(probe);
    }
    probe.style.color = '';
    probe.style.color = value;
    if (probe.style.color) {
      const c = parseRgba(getComputedStyle(probe).color);
      if (c) out = { rgb: [c[0], c[1], c[2]], a: c[3] };
    }
  }
  parsed.set(value, out);
  return out;
};
/** The probe goes when the scan ends. */
export const dropProbe = () => {
  probe?.remove();
  probe = null;
};

export const ownText = (el: Element) => Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '');

/** Plain words for an element: an icon, an image, a text or a box, with its words. */
export const describe = (el: Element) => {
  const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  const plain = el.tagName.toLowerCase();
  const WORDS: Record<string, string> = { svg: 'icon', img: 'image', div: 'box', span: 'text', a: 'link' };
  const tag = el.getAttribute('role') ?? (plain === 'div' || plain === 'span' ? (ownText(el) ? 'text' : 'box') : (WORDS[plain] ?? plain));
  return text ? `${tag} "${text.length > 28 ? `${text.slice(0, 27)}…` : text}"` : tag;
};

export const INTERACTIVE =
  'button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=link],[role=checkbox],[role=switch],[role=tab],[role=radio],[role=menuitem],[role=combobox],[role=slider],[role=option],[tabindex]:not([tabindex="-1"])';
export const HEADING = 'h1,h2,h3,h4,h5,h6,[role=heading]';
export const IMAGE = 'img,svg,[role=img]';

export const textFrom = (n: Node, depth = 0): string => {
  if (depth > 12) return '';
  if (n.nodeType === 3) return n.textContent ?? '';
  if (n.nodeType !== 1) return '';
  const e = n as Element;
  if (e.getAttribute('aria-hidden') === 'true' || isOurs(e)) return '';
  const label = e.getAttribute('aria-label');
  if (label?.trim()) return label;
  if (e.tagName === 'IMG') return e.getAttribute('alt') ?? '';
  if (e.tagName.toLowerCase() === 'svg') return e.querySelector('title')?.textContent ?? '';
  return Array.from(e.childNodes)
    .map((c) => textFrom(c, depth + 1))
    .join(' ');
};
/** A simplified accessible name (aria, label, alt, title, then content), close to what a screen reader says. */
export const nameOf = (el: Element): string => {
  const by = el.getAttribute('aria-labelledby');
  if (by) {
    const t = by
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim();
    if (t) return t;
  }
  const label = el.getAttribute('aria-label')?.trim();
  if (label) return label;
  const tag = el.tagName.toLowerCase();
  if (tag === 'input' || tag === 'select' || tag === 'textarea') {
    const t = Array.from((el as HTMLInputElement).labels ?? [])
      .map((l) => l.textContent ?? '')
      .join(' ')
      .trim();
    if (t) return t;
    const type = (el as HTMLInputElement).type;
    if (type === 'submit' || type === 'button') return (el as HTMLInputElement).value ?? '';
    return el.getAttribute('title')?.trim() || el.getAttribute('placeholder')?.trim() || '';
  }
  if (tag === 'img') return el.getAttribute('alt')?.trim() ?? '';
  if (tag === 'svg') {
    const t = el.querySelector('title')?.textContent?.trim();
    if (t) return t;
  }
  const content = textFrom(el).replace(/\s+/g, ' ').trim();
  if (content) return content;
  return el.getAttribute('title')?.trim() ?? '';
};

/** The solid colour behind an element; null when an image or gradient is behind it. */
export const backdropOf = (el: Element): RGB | null => {
  const layers: { rgb: RGB; a: number }[] = [];
  for (let p: Element | null = el; p; p = p.parentElement) {
    const s = getComputedStyle(p);
    if (s.backgroundImage && s.backgroundImage !== 'none') return null;
    const c = parseColor(s.backgroundColor);
    if (c && c.a > 0) {
      layers.push({ rgb: c.rgb, a: c.a });
      if (c.a >= 1) break;
    }
    if (p === document.body) break;
  }
  let rgb: RGB = [255, 255, 255];
  for (const l of layers.reverse()) rgb = over(l.rgb, l.a, rgb);
  return rgb;
};
/** See-through or switched off (here or above): exempt from the contrast rules. */
export const fadedOut = (el: Element) => {
  for (let p: Element | null = el; p && p !== document.body && p !== scope.el; p = p.parentElement)
    if (Number(getComputedStyle(p).opacity) < 1 || p.getAttribute('aria-disabled') === 'true' || p.hasAttribute('disabled')) return true;
  return false;
};
export const ratioText = (n: number) => `${Math.floor(n * 10) / 10}:1`;

// ---- which file (React projects only) ----

/** The props React holds for an element, or null (not React). */
export const propsOf = (el: Element): Record<string, unknown> | null => {
  try {
    const key = Object.keys(el).find((k) => k.startsWith('__reactProps$'));
    return key ? ((el as unknown as Record<string, Record<string, unknown>>)[key] ?? null) : null;
  } catch {
    return null;
  }
};
const short = (file: string) => file.replace(/^.*?\/(src|app|components|stories|lib|pages)\//, '$1/').replace(/^\/+/, '');
/** The project file that draws `el` (the first one outside node_modules, walking up who made it); '' when not React. */
export const fileOf = (el: Element): string => {
  let f = fiberOf(el);
  for (let i = 0; f && i < 40; i++) {
    const file = fileOfFiber(f);
    // a library's file, also when the bundler keeps its copies elsewhere (a Vite cache), is not the app's
    if (file && !/node_modules|\/\.vite[\w-]*\/|\/deps\//.test(file) && !/\.storybook[\w-]*\//.test(file)) return short(file);
    f = f._debugOwner ?? f.return ?? null;
  }
  return '';
};
