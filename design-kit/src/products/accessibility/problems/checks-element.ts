// Accessibility problems: the checks that look at one element at a time.
import { deltaE } from '../../../kit-ui/contrast.ts';
import { BLINDNESS, contrast, over, simulate, type Blindness, type RGB } from './colour.ts';
import { backdropOf, describe, fadedOut, INTERACTIVE, nameOf, ownText, parseColor, ratioText, type Hit } from './base.ts';
import { nameHasLabel } from './rules.ts';
import { visibleRect } from '../marks.ts';

// ---- placeholder as label ----

const FIELD =
  'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=range]):not([type=file]),textarea';
export const placeholderHits = (el: Element, out: Hit[]) => {
  if (!el.matches(FIELD) || !(el.getAttribute('placeholder') ?? '').trim()) return;
  const f = el as HTMLInputElement;
  const named =
    (el.getAttribute('aria-label') ?? '').trim() ||
    (el.getAttribute('title') ?? '').trim() ||
    Array.from(f.labels ?? []).some((l) => (l.textContent ?? '').trim()) ||
    (el.getAttribute('aria-labelledby') ?? '')
      .split(/\s+/)
      .some((id) => (document.getElementById(id)?.textContent ?? '').trim());
  if (named) return;
  out.push({ check: 'placeholder', el, message: `The only label is the hint "${el.getAttribute('placeholder')}", which disappears when you type.`, what: describe(el) });
};

// ---- label in name, WCAG 2.5.3 ----

const FIELD_TAGS = /^(input|select|textarea)$/;
const visibleOf = (el: Element): string => {
  const tag = el.tagName.toLowerCase();
  if (tag === 'input' && /^(submit|button|reset)$/.test((el as HTMLInputElement).type)) return (el as HTMLInputElement).value ?? '';
  if (FIELD_TAGS.test(tag))
    return Array.from((el as HTMLInputElement).labels ?? [])
      .map((l) => (l as HTMLElement).innerText ?? '')
      .join(' ');
  return (el as HTMLElement).innerText ?? '';
};
// what is pressed by its words; a field or a list shows its value, not its label
const SAID = 'button:not([role=combobox]),a[href],input:not([type=hidden]),select,textarea,[role=button],[role=link],[role=checkbox],[role=switch],[role=tab],[role=radio],[role=menuitem]';
export const labelNameHits = (el: Element, out: Hit[]) => {
  if (!el.matches(SAID) || el.getAttribute('aria-hidden') === 'true') return;
  // A name made from the control's own words always holds them; only a written name (aria) can differ.
  const by = (el.getAttribute('aria-labelledby') ?? '')
    .split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ')
    .trim();
  const name = by || (el.getAttribute('aria-label') ?? '').trim();
  if (!name) return;
  const visible = visibleOf(el).replace(/\s+/g, ' ').trim();
  if (nameHasLabel(name, visible)) return;
  out.push({
    check: 'labelname',
    el,
    message: `Shows "${visible.slice(0, 28)}" but is named "${name.slice(0, 28)}". The name should contain the words you see (WCAG 2.5.3).`,
    what: describe(el)
  });
};

// ---- icon and border contrast, WCAG 1.4.11 ----

const FORM_CONTROL = 'input:not([type=hidden]),textarea,select,[role=checkbox],[role=switch],[role=radio],[role=combobox],[role=textbox]';
type Edge = { rgb: RGB; a: number };
const edgesOf = (s: CSSStyleDeclaration): Edge[] =>
  ['top', 'right', 'bottom', 'left'].flatMap((side) => {
    const c = parseFloat(s.getPropertyValue(`border-${side}-width`)) > 0 && s.getPropertyValue(`border-${side}-style`) !== 'none' ? parseColor(s.getPropertyValue(`border-${side}-color`)) : null;
    return c && c.a > 0 ? [c] : [];
  });
// the box drawn round a field with no border of its own: a parent not much bigger than it
const boxRound = (el: Element, rect: DOMRect): Element | null => {
  for (let p = el.parentElement, i = 0; p && i < 3 && p.getBoundingClientRect().height <= rect.height + 40; p = p.parentElement, i++) if (edgesOf(getComputedStyle(p)).length) return p;
  return null;
};
const SHAPES = 'path,circle,ellipse,rect,line,polyline,polygon,text';
export const nonTextHits = (el: Element, s: CSSStyleDeclaration, rect: DOMRect, out: Hit[]) => {
  if (fadedOut(el)) return;
  const parentBg = el.parentElement ? backdropOf(el.parentElement) : null;
  if (!parentBg) return;
  if (el.matches(FORM_CONTROL)) {
    let edges = edgesOf(s);
    let behind: RGB | null = parentBg;
    const box = edges.length ? null : boxRound(el, rect);
    if (box) {
      edges = edgesOf(getComputedStyle(box));
      behind = box.parentElement ? backdropOf(box.parentElement) : null;
    }
    if (!behind) return;
    const on = behind;
    const fill = parseColor(s.backgroundColor);
    const marks = edges.length ? edges.map((e) => over(e.rgb, e.a, on)) : fill && fill.a > 0.5 ? [fill.rgb] : [];
    if (!marks.length) return;
    const ratio = Math.max(...marks.map((m) => contrast(m, on)));
    if (ratio < 3)
      out.push({ check: 'nontext', el, message: `The ${edges.length ? 'border' : 'shape'} of this field or toggle is ${ratioText(ratio)} against what is behind it. It needs 3:1.`, what: describe(el) });
    return;
  }
  // An icon that tells something: inside a control, or with a name.
  if (el.tagName.toLowerCase() === 'svg' && !el.parentElement?.closest('svg') && rect.width <= 48 && rect.height <= 48) {
    if (!el.closest(INTERACTIVE) && !nameOf(el)) return;
    // the icon's best part counts; one this can't read (a gradient, a picture) leaves the icon alone
    const shapes = Array.from(el.querySelectorAll(SHAPES));
    const paints = (shapes.length ? shapes.map((x) => getComputedStyle(x)) : [s]).flatMap((x) => [x.fill, x.stroke]).filter((v) => v && v !== 'none');
    const colours = paints.map(parseColor);
    if (!colours.length || colours.includes(null) || el.querySelector('image')) return;
    const ratio = Math.max(...colours.flatMap((c) => (c ? [contrast(over(c.rgb, c.a, parentBg), parentBg)] : [])));
    if (ratio < 3) out.push({ check: 'nontext', el, message: `This icon is ${ratioText(ratio)} against what is behind it. It needs 3:1.`, what: describe(el) });
  }
};

// ---- colour blindness and colour alone ----

export type Pill = { el: Element; rgb: RGB; text: string };
/** Short, filled, rounded pieces: status pills, tags, chips. */
export const pillOf = (el: Element, s: CSSStyleDeclaration, rect: DOMRect): Pill | null => {
  const bg = parseColor(s.backgroundColor);
  if (!bg || bg.a < 0.9 || fadedOut(el)) return null;
  const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  // A word, not a number badge.
  if (!/\p{L}{2}/u.test(text) || text.length > 28 || rect.height > 40 || rect.width > 260 || rect.height < 16) return null;
  const radius = Math.max(parseFloat(s.borderTopLeftRadius) || 0, parseFloat(s.borderBottomRightRadius) || 0);
  if (radius < Math.min(rect.height / 2 - 2, 8)) return null;
  // Not a button label or a field: checked elsewhere.
  if (el.matches('button,input,textarea,select,a')) return null;
  return { el, rgb: bg.rgb, text };
};
const NAMES: Record<Blindness, string> = {
  protanopia: 'protanopia (red-blind)',
  deuteranopia: 'deuteranopia (green-blind)',
  tritanopia: 'tritanopia (blue-blind)'
};
export const pillHits = (pills: Pill[], out: Hit[]) => {
  const list = pills.slice(0, 40);
  const done = new Set<Element>();
  for (let j = 1; j < list.length; j++) {
    const b = list[j];
    if (!b) continue;
    for (let i = 0; i < j; i++) {
      const a = list[i];
      if (!a || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      // Meant to be different colours.
      if (deltaE(a.rgb, b.rgb) < 12) continue;
      if (a.text === b.text) {
        if (!done.has(b.el)) {
          done.add(b.el);
          out.push({ check: 'coloralone', el: b.el, message: `Two "${b.text}" pieces differ only by colour. Add a word or an icon to tell them apart.`, what: describe(b.el) });
        }
        continue;
      }
      const kinds = (Object.keys(BLINDNESS) as Blindness[]).filter((k) => deltaE(simulate(a.rgb, k), simulate(b.rgb, k)) < 10);
      if (kinds.length && !done.has(b.el)) {
        done.add(b.el);
        out.push({ check: 'cbconfuse', el: b.el, message: `"${a.text}" and "${b.text}" look nearly the same with ${kinds.map((k) => NAMES[k]).join(' and ')}.`, what: describe(b.el) });
      }
    }
  }
};

const RED = (c: { rgb: RGB; a: number } | null) => Boolean(c && c.a > 0.5 && c.rgb[0] >= 150 && c.rgb[1] <= 100 && c.rgb[2] <= 100);
const LINK = 'a[href],button,[role=link],[role=button]';
export const colourAloneHits = (el: Element, s: CSSStyleDeclaration, out: Hit[]) => {
  // A link inside a sentence that differs from the words around it only by colour.
  if (el.matches('a[href],[role=link]') && !el.matches('button')) {
    const block = el.parentElement;
    // a sentence: words of its own beside the link, not other links
    const around = Array.from(block?.childNodes ?? [])
      .filter((n) => !(n instanceof Element) || (!n.matches(LINK) && !n.querySelector(LINK)))
      .map((n) => n.textContent ?? '')
      .join('')
      .trim();
    if (block && around.length > 12 && !/underline/.test(s.textDecorationLine) && Number(s.fontWeight) < 600 && s.display.startsWith('inline'))
      out.push({ check: 'coloralone', el, message: 'A link in a sentence with no underline: it is told apart by colour alone.', what: describe(el) });
    return;
  }
  // A field marked as wrong with a red border and nothing else.
  if (el.matches('input:not([type=hidden]),textarea,select,[role=textbox]')) {
    const edge = parseColor(s.borderTopColor);
    if (!RED(edge) || !(parseFloat(s.borderTopWidth) > 0)) return;
    const box = el.closest('[role=group],div,fieldset')?.parentElement ?? el.parentElement;
    const hasWords = Array.from(box?.querySelectorAll('*') ?? []).some(
      (n) => !n.contains(el) && !el.contains(n) && ownText(n) && (RED(parseColor(getComputedStyle(n).color)) || n.matches('[role=alert]'))
    );
    if (!hasWords && !el.getAttribute('aria-describedby'))
      out.push({ check: 'coloralone', el, message: 'This field is marked as wrong with a red border only. Add a message or an icon.', what: describe(el) });
  }
};

// ---- small text ----

/** Visible text under the minimum (kit option accessibility: { minTextPx }, 14 by default). */
export const smallTextHits = (el: Element, s: CSSStyleDeclaration, min: number, out: Hit[]) => {
  const size = parseFloat(s.fontSize);
  // Under 1 px is text hidden by shrinking it, not small text.
  if (!(size >= 1) || size >= min) return;
  if (s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return;
  if (!ownText(el) || !visibleRect(el)) return;
  out.push({ check: 'smalltext', el, message: `This text is ${Math.round(size * 10) / 10} px, under the ${min} px minimum.`, what: describe(el) });
};
