// Accessibility, preview side: what the Tab key reaches, an open sheet, and a control's look as if it had keyboard focus Plain DOM.

import { parseRgba } from '../../kit-ui/contrast.ts';
import { pageSheets } from '../../kit-ui/sheets.ts';

export type Box = { left: number; top: number; right: number; bottom: number };

/** Elements the Tab key can stop on, before the rules below take some out. */
const TABBABLE =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, summary, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]';

/**
 * What Tab reaches under `root`, in order: positive tabindex first, then page order. Skips disabled, hidden, inert and
 * tabindex -1; a radio group is one stop. `skip`: parts that are not the page's (the kit's own layers).
 */
export const tabStops = (root: Element, skip: (el: Element) => boolean): HTMLElement[] => {
  const found: { el: HTMLElement; index: number; order: number }[] = [];
  root.querySelectorAll<HTMLElement>(TABBABLE).forEach((el, i) => {
    if (skip(el) || el.closest('[inert]') || el.matches(':disabled')) return;
    const attr = el.getAttribute('tabindex');
    const index = attr === null || attr.trim() === '' || Number.isNaN(parseInt(attr, 10)) ? 0 : parseInt(attr, 10);
    if (index < 0) return;
    if (!el.checkVisibility({ checkVisibilityCSS: true })) return;
    found.push({ el, index, order: i });
  });
  // One stop per radio group: the checked one, else the first.
  const groups = new Map<string, HTMLInputElement[]>();
  for (const { el } of found)
    if (el instanceof HTMLInputElement && el.type === 'radio' && el.name) {
      const key = `${el.form?.id ?? ''}|${el.name}`;
      groups.set(key, [...(groups.get(key) ?? []), el]);
    }
  const left = new Set<HTMLElement>();
  for (const radios of groups.values()) {
    const keep = radios.find((r) => r.checked) ?? radios[0];
    for (const r of radios) if (r !== keep) left.add(r);
  }
  return found
    .filter(({ el }) => !left.has(el))
    .sort((a, b) => (a.index > 0 ? a.index : Infinity) - (b.index > 0 ? b.index : Infinity) || a.order - b.order)
    .map(({ el }) => el);
};

/** An open sheet: the part that holds the keyboard, and the part of the screen it and its scrim cover. */
export type OpenSheet = { panel: Element; cover: Box };

const MOST = 0.75; // a scrim covers at least this much of the screen
export const alphaOf = (colour: string): number => {
  return colour === 'transparent' ? 0 : (parseRgba(colour)?.[3] ?? 1);
};
const boxOf = (r: DOMRect): Box => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
const areaOf = (b: Box) => Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top);
const overlapOf = (a: Box, b: Box) =>
  areaOf({ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) });
const shown = (el: Element) => el.checkVisibility({ checkVisibilityCSS: true, opacityProperty: true });
const screenBox = (): Box => ({ left: 0, top: 0, right: document.documentElement.clientWidth, bottom: window.innerHeight });
// A see-through layer over most of the screen, held over the page (fixed or absolute).
const isScrim = (el: Element, screen: Box): boolean => {
  const s = getComputedStyle(el);
  if (s.position !== 'fixed' && s.position !== 'absolute') return false;
  const a = alphaOf(s.backgroundColor);
  const blur = s.backdropFilter && s.backdropFilter !== 'none';
  if (!((a > 0.04 && a < 0.95) || blur)) return false;
  if (!shown(el)) return false;
  return overlapOf(boxOf(el.getBoundingClientRect()), screen) >= areaOf(screen) * MOST;
};
// A solid panel on the scrim: one of its children, or a later sibling, drawn with a box and a fill of its own.
const panelOn = (scrim: Element, screen: Box): Element | null => {
  const next: Element[] = [];
  for (let n = scrim.nextElementSibling; n; n = n.nextElementSibling) next.push(n);
  for (const p of [...Array.from(scrim.children), ...next]) {
    if (!shown(p)) continue;
    const b = boxOf(p.getBoundingClientRect());
    const a = areaOf(b);
    if (a < areaOf(screen) * 0.03 || overlapOf(b, screen) < a * 0.5) continue;
    const solid = (e: Element) => alphaOf(getComputedStyle(e).backgroundColor) >= 0.9;
    if (solid(p) || Array.from(p.children).some(solid)) return p;
  }
  return null;
};

/**
 * The open dialog or sheet on the screen: `[role=dialog][aria-modal=true]`, `[role=alertdialog]`, or a scrim over most of the
 * screen with a panel on it; the last one (on top). A native modal `<dialog>` is left out: the browser keeps the keyboard in it.
 */
export const openSheet = (root: Element, skip: (el: Element) => boolean): OpenSheet | null => {
  if (root.ownerDocument.querySelector('dialog:modal')) return null;
  const screen = screenBox();
  const all = Array.from(root.querySelectorAll('*')).filter((e) => !skip(e));
  const scrims = all.filter((e) => isScrim(e, screen));
  const cover = (panel: Element): Box =>
    [panel, ...scrims.filter((s) => panel.contains(s) || s.contains(panel) || s.parentElement === panel.parentElement)]
      .map((e) => boxOf(e.getBoundingClientRect()))
      .reduce((a, b) => ({ left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) }));
  const dialogs = all.filter(
    (e) => (e.matches('[role="alertdialog"]') || e.matches('[role="dialog"][aria-modal="true"]')) && shown(e) && areaOf(boxOf(e.getBoundingClientRect())) > 0
  );
  const dialog = dialogs[dialogs.length - 1];
  if (dialog) return { panel: dialog, cover: cover(dialog) };
  for (const s of scrims.reverse()) {
    const panel = panelOn(s, screen);
    if (panel) return { panel, cover: cover(panel) };
  }
  return null;
};

/** True when `el` is outside the open sheet and sits under it or its scrim (its middle is covered). */
export const underSheet = (el: Element, sheet: OpenSheet | null): boolean => {
  if (!sheet || sheet.panel.contains(el)) return false;
  const r = el.getBoundingClientRect();
  const x = (r.left + r.right) / 2;
  const y = (r.top + r.bottom) / 2;
  const c = sheet.cover;
  return x >= c.left && x <= c.right && y >= c.top && y <= c.bottom;
};

// ---- a control as if it had keyboard focus ----
// The page's own :hover, :active and :focus rules are copied with the pseudo-class swapped for an attribute; the attribute is put on the control (and
// :focus-within on its parents); the look is read; everything is put back. The real focus never moves, so the person's keyboard
// stays where it is and the app's focus handlers do not run.

const STATE_ATTR = 'data-dk-a11y-state';
const PSEUDO: [RegExp, string][] = [
  [/:hover(?![\w-])/g, 'hover'],
  [/:active(?![\w-])/g, 'press'],
  [/:focus-visible(?![\w-])/g, 'focus'],
  [/:focus-within(?![\w-])/g, 'focus-within'],
  [/:focus(?![\w-])/g, 'focus']
];
const PSEUDO_ANY = /:(hover|active|focus|focus-visible|focus-within)(?![\w-])/;
const swap = (text: string) => PSEUDO.reduce((s, [re, st]) => s.replace(re, `[${STATE_ATTR}~="${st}"]`), text);
const PSEUDO_ALL = new RegExp(PSEUDO_ANY.source, 'g');
// Each copy goes right after its own rule, so whatever wins over the real rule wins over the copy too. The real rule matches nothing
// meanwhile: a control that has the focus or the pointer right now is read at rest too. Gives back what puts everything back.
const copyRules = (): (() => void) => {
  const put: [CSSStyleSheet | CSSGroupingRule, number, CSSStyleRule, string][] = [];
  const copy = (at: CSSStyleSheet | CSSGroupingRule) => {
    for (let i = at.cssRules.length - 1; i >= 0; i--) {
      const r = at.cssRules[i];
      if (r && 'cssRules' in r && 'insertRule' in r) copy(r as CSSGroupingRule);
      if (!(r instanceof CSSStyleRule) || !PSEUDO_ANY.test(r.selectorText)) continue;
      try {
        const was = r.selectorText;
        at.insertRule(`${swap(was)} { ${r.style.cssText} }`, i + 1);
        put.push([at, i + 1, r, was]);
        r.selectorText = was.replace(PSEUDO_ALL, ':not(*)');
      } catch {
        // a selector that can't be written with an attribute
      }
    }
  };
  for (const sheet of pageSheets(true)) copy(sheet);
  return () => {
    for (const [at, i, rule, was] of put.reverse()) {
      at.deleteRule(i);
      rule.selectorText = was;
    }
  };
};
const settle = (el: Element) => {
  for (const a of el.getAnimations({ subtree: true })) if (a instanceof CSSTransition) a.finish();
};
// The browser's own ring is in no style sheet: drawn here as the browser draws it, in the page's lowest layer, so any rule of
// the page wins over it (a reset with `outline: none` still hides it).
const browserRing = (mark: string): HTMLStyleElement => {
  const style = document.createElement('style');
  style.setAttribute(mark, 'ring');
  const on = `[${STATE_ATTR}~="ring"]`;
  style.textContent = `@layer design-kit-browser-ring {
  :where(:focus-visible) { outline: none; }
  :where(${on}) { outline: auto 1px Highlight; outline: auto 1px -webkit-focus-ring-color; }
  :where(:any-link${on}) { outline-offset: 1px; }
}`;
  document.head.prepend(style);
  return style;
};
export type StateName = 'hover' | 'press' | 'focus';
const OWN: Record<StateName, string> = { hover: 'hover', press: 'hover press', focus: 'focus' };
const PARENTS: Record<StateName, string> = { hover: 'hover', press: 'hover press', focus: 'focus-within' };
/** What `read` gives with `el` in a state (its parents too, as the real state would); everything is put back. Needs `stateSheet`. */
export const withState = <T>(el: Element, name: StateName, read: () => T, ring = false): T => {
  const marked: Element[] = [el];
  el.setAttribute(STATE_ATTR, ring ? `${OWN[name]} ring` : OWN[name]);
  // Up to the page's content, never the body or the root (a page watching its root would lay itself out again).
  for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    p.setAttribute(STATE_ATTR, PARENTS[name]);
    marked.push(p);
  }
  try {
    settle(el);
    return read();
  } finally {
    for (const n of marked) n.removeAttribute(STATE_ATTR);
    settle(el);
  }
};
const takesFocus = (el: Element): el is HTMLElement =>
  el instanceof HTMLElement && (el.tabIndex >= 0 || el.hasAttribute('tabindex')) && !el.matches(':disabled') && !el.closest('[inert]');

/** Looks at controls as if each had keyboard focus. `asFocused(el, read)`: what `read` gives so focused; null when `el` can't take focus. */
export const focusPass = <T>(mark: string, fn: (asFocused: <R>(el: Element, read: () => R) => R | null) => T): T =>
  stateSheet(() => {
    const ring = browserRing(mark);
    try {
      return fn((el, read) => (takesFocus(el) ? withState(el, 'focus', read, true) : null));
    } finally {
      ring.remove();
    }
  });
/** Runs `fn` with the page's :hover, :active and :focus rules copied as attribute rules (withState switches them on). */
export const stateSheet = <T>(fn: () => T): T => {
  // the change of rules starts no fades: what began because of it ends at once
  const running = new Set(document.getAnimations());
  const still = () => {
    for (const a of document.getAnimations()) if (a instanceof CSSTransition && !running.has(a)) a.finish();
  };
  const takeOut = copyRules();
  try {
    still();
    return fn();
  } finally {
    takeOut();
    still();
  }
};
