// Accessibility problems: the checks that look at the whole screen:
// headings, reading order, targets, selected state, hover and focus, cut-off text, the keyboard behind a sheet.
import { alphaOf, openSheet, tabStops } from '../focus.ts';
import { describe, HEADING, IMAGE, INTERACTIVE, isOurs, nameOf, ownText, propsOf, type Hit } from './base.ts';
import { cropBox, focusTwins, hasSecondCue, hoverReveals, lookDiff, oddOne, overlapping, partlyCut, stateOf, type Box, type Look } from './rules.ts';
import { pageSheets } from '../../../kit-ui/sheets.ts';

const boxOf = (r: DOMRect): Box => ({ x: r.left, y: r.top, w: r.width, h: r.height });

// ---- reading order ----

type Stop = { el: Element; rect: DOMRect };
/** A screen reader's order: the page's markup order. */
export const readingStops = (root: Element): Stop[] => {
  const stops: Stop[] = [];
  const walk = (el: Element) => {
    if (isOurs(el) || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
    if (el.getAttribute('aria-hidden') === 'true' || el.hasAttribute('inert')) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none') return;
    const take = () => {
      const r = el.getBoundingClientRect();
      if (r.width && r.height && cs.visibility !== 'hidden') stops.push({ el, rect: r });
    };
    if (el.matches(HEADING) || el.matches(INTERACTIVE) || (el.matches(IMAGE) && nameOf(el))) return take();
    if (ownText(el)) {
      take();
      if (!el.querySelector(`${INTERACTIVE},${HEADING},${IMAGE}`)) return;
    }
    for (const c of Array.from(el.children)) walk(c);
  };
  for (const c of Array.from(root.children)) walk(c);
  return stops;
};
/** A stop read after one that sits below it in the same column. */
export const orderHits = (root: Element, out: Hit[]) => {
  const stops = readingStops(root);
  stops.forEach((s, i) => {
    const before = stops[i - 1];
    // a bar that stays while the page scrolls is above what was read before it, whatever the order
    if (before && (fixedAbove(s.el) || fixedAbove(before.el))) return;
    const sameColumn = before && s.rect.left < before.rect.right - 4 && s.rect.right > before.rect.left + 4;
    if (before && sameColumn && s.rect.top < before.rect.top - 8)
      out.push({ check: 'order', el: s.el, message: `Read number ${i + 1}, but it sits above number ${i}.`, what: describe(s.el) });
  });
  return stops.length;
};

// ---- targets ----

const gapBetween = (a: DOMRect, b: DOMRect) => Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.bottom, b.top - a.bottom));
export type Target = { el: Element; r: DOMRect };
export const closeHits = (targets: Target[], out: Hit[]) => {
  for (const t of targets) {
    if (t.r.width >= 44 && t.r.height >= 44) continue;
    let best: { el: Element; gap: number } | null = null;
    for (const o of targets) {
      if (o === t || o.el.contains(t.el) || t.el.contains(o.el)) continue;
      const gap = gapBetween(t.r, o.r);
      if (gap < 8 && (!best || gap < best.gap)) best = { el: o.el, gap };
    }
    if (best)
      out.push({
        check: 'close',
        el: t.el,
        message: `A small target (${Math.round(t.r.width)} × ${Math.round(t.r.height)} px) only ${Math.round(best.gap)} px from ${describe(best.el)}. Keep 8 px between small targets.`,
        what: describe(t.el)
      });
  }
};
// ---- selected state, WCAG 1.4.1 and 4.1.2 ----

const ITEM = 'a[href],button,[role=tab],[role=radio],[role=menuitemradio],[role=button],[role=link],[role=option],[role=switch]';
const GROUP = 'nav,[role=tablist],[role=radiogroup],[role=toolbar],[role=menu],[role=group],[role=listbox],[role=navigation]';
const STATE = ['aria-selected', 'aria-pressed', 'aria-current', 'aria-checked'] as const;
const seen = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
};
const isOff = (el: Element) => el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true';
const attrsOf = (el: Element) => Object.fromEntries(STATE.map((a) => [a, el.getAttribute(a)]));
// What an item looks like at rest: for each property, the values its parts use, as a set (one item's icon has more parts).
export const restLookOf = (item: Element): Look => {
  const sets = new Map<string, Set<string>>();
  const put = (k: string, v: string) => sets.set(k, (sets.get(k) ?? new Set<string>()).add(v));
  const focused = item.matches(':focus-visible,:focus');
  for (const el of [item, ...Array.from(item.querySelectorAll('*')).slice(0, 14)]) {
    const s = getComputedStyle(el);
    put('color', s.color);
    put('opacity', s.opacity);
    put('background-color', s.backgroundColor);
    put('bg-fill', alphaOf(s.backgroundColor) === 0 ? 'none' : 'filled');
    put('font-weight', s.fontWeight);
    put('font-style', s.fontStyle);
    put('text-decoration', s.textDecorationLine);
    for (const side of ['top', 'right', 'bottom', 'left']) {
      const w = parseFloat(s.getPropertyValue(`border-${side}-width`)) || 0;
      put(`border-${side}`, s.getPropertyValue(`border-${side}-style`) === 'none' || w === 0 ? 'none' : `${w}`);
    }
    put('border-color', s.borderTopColor);
    if (!focused) put('shadow', s.boxShadow === 'none' ? 'none' : 'some');
    if (el.closest('svg')) {
      put('fill', s.fill);
      put('stroke', s.stroke);
      put('fill-mode', s.fill === 'none' ? 'none' : 'paint');
      put('stroke-mode', s.stroke === 'none' ? 'none' : 'paint');
    }
  }
  const out: Look = {};
  for (const [k, v] of sets) out[k] = [...v].sort().join(' ; ');
  return out;
};
const textOf = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();

/** Groups of like items (tabs, nav links, segmented buttons): 2 to 14, the most common kind in each group. */
export const itemGroups = (root: Element, usable: (e: Element) => boolean): Element[][] => {
  const groups: Element[][] = [];
  const have = new Set<Element>();
  const add = (items: Element[]) => {
    if (items.length < 2 || items.length > 14 || items.some((i) => have.has(i))) return;
    items.forEach((i) => have.add(i));
    groups.push(items);
  };
  const keep = (list: Element[]) => {
    const tag = (e: Element) => `${e.tagName}|${e.getAttribute('role') ?? ''}`;
    const counts = new Map<string, number>();
    list.forEach((e) => counts.set(tag(e), (counts.get(tag(e)) ?? 0) + 1));
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    return list.filter((e) => tag(e) === top);
  };
  for (const box of Array.from(root.querySelectorAll(GROUP))) {
    if (isOurs(box) || !seen(box)) continue;
    add(keep(Array.from(box.querySelectorAll(ITEM)).filter((e) => !e.parentElement?.closest(ITEM) && usable(e))));
  }
  for (const el of Array.from(root.querySelectorAll(STATE.map((a) => `[${a}]`).join(',')))) {
    const parent = el.parentElement;
    if (!parent || isOurs(el) || have.has(el)) continue;
    add(keep(Array.from(parent.children).filter((e) => e.matches(ITEM) && usable(e))));
  }
  return groups;
};

export const selectedHits = (root: Element, out: Hit[]) => {
  for (const items of itemGroups(root, (e) => !isOurs(e) && seen(e) && !isOff(e))) {
    // Real radios and checkboxes carry their state themselves.
    if (items.some((i) => i.matches('input') || i.querySelector('input[type=radio],input[type=checkbox]'))) continue;
    const looks = items.map(restLookOf);
    const states = items.map((i) => stateOf(attrsOf(i)));
    let sel = oddOne(looks);
    // Two items, or no clear odd one: the item the code calls selected.
    if (sel < 0) {
      const on = states.map((s, i) => (s === 'on' ? i : -1)).filter((i) => i >= 0);
      if (on.length === 1 && items.length === 2) sel = on[0] ?? -1;
    }
    if (sel < 0) continue;
    const item = items[sel];
    const mine = looks[sel];
    const other = looks[looks.findIndex((_, i) => i !== sel)];
    if (!item || !mine || !other) continue;
    const diff = lookDiff(mine, other);
    if (!diff.length) continue;
    // one that stands out among plain buttons, or a filled last link of a menu, is the main action, not the selected one
    if (!states.some(Boolean) && !item.closest('[role=tablist],[role=radiogroup],[role=listbox]') && (!item.closest('nav,[role=navigation]') || (sel === items.length - 1 && diff.includes('bg-fill')))) continue;
    const words = textOf(item).slice(0, 24);
    if (!hasSecondCue(diff))
      out.push({ check: 'selected', el: item, message: `"${words}" looks selected only by colour. Add weight, an underline, an icon or a border (WCAG 1.4.1).`, what: describe(item) });
    if (states[sel] !== 'on')
      out.push({
        check: 'selected',
        el: item,
        message: `"${words}" looks selected, but the code does not say so. Add aria-selected, aria-pressed, aria-current or aria-checked (WCAG 4.1.2).`,
        what: describe(item)
      });
  }
};

// ---- disabled state, WCAG 4.1.2 (the kit's own, built like Selected state) ----

/**
 * In a group of like items, or among buttons side by side, one that looks off (faded: lower opacity, or greyed text) while the
 * code does not say so (no disabled, no aria-disabled): a screen reader says it works.
 */
export const disabledHits = (root: Element, out: Hit[]) => {
  const faded = (el: Element) => {
    let o = 1;
    for (let p: Element | null = el; p && p !== root; p = p.parentElement) o *= Number(getComputedStyle(p).opacity);
    return o;
  };
  for (const items of itemGroups(root, (e) => !isOurs(e) && seen(e))) {
    if (items.length < 2) continue;
    const said = items.map(isOff);
    const op = items.map(faded);
    const top = Math.max(...op);
    items.forEach((item, i) => {
      if (said[i] || top - (op[i] ?? 1) < 0.25) return;
      // A selected item is not faded on purpose.
      if (stateOf(attrsOf(item)) === 'on') return;
      out.push({
        check: 'disabled',
        el: item,
        message: `"${textOf(item).slice(0, 24)}" looks off, but the code does not say so. Add disabled or aria-disabled="true" (WCAG 4.1.2).`,
        what: describe(item)
      });
    });
  }
};

// ---- content on hover or focus, WCAG 1.4.13 ----

type HoverRule = { part: string; twin: boolean };
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
const eachRule = (fn: (r: CSSRule) => void) => {
  const walk = (rules: CSSRuleList) => {
    for (const r of Array.from(rules)) {
      fn(r);
      if ('cssRules' in r && (r as CSSGroupingRule).cssRules) walk((r as CSSGroupingRule).cssRules);
    }
  };
  for (const sh of pageSheets(true)) walk(sh.cssRules);
};
const REVEAL = ['display', 'visibility', 'opacity', 'height', 'max-height', 'width', 'clip-path', 'transform'] as const;
const reveals = (st: CSSStyleDeclaration) => {
  const v = (p: string) => st.getPropertyValue(p).trim();
  return (
    (v('display') !== '' && v('display') !== 'none') ||
    v('visibility') === 'visible' ||
    (v('opacity') !== '' && Number(v('opacity')) > 0) ||
    REVEAL.some((p) => !['display', 'visibility', 'opacity'].includes(p) && v(p) !== '' && !/^0(px)?$/.test(v(p)))
  );
};
let ruleCache: { key: string; rules: HoverRule[] } | null = null;
const hoverRules = (): HoverRule[] => {
  const all: CSSStyleRule[] = [];
  let count = 0;
  eachRule((r) => {
    count++;
    if (r instanceof CSSStyleRule) all.push(r);
  });
  const key = `${document.styleSheets.length}:${count}`;
  if (ruleCache?.key === key) return ruleCache.rules;
  const known = new Set<string>();
  for (const r of all) for (const sel of r.selectorText.split(/,(?![^()]*\))/)) known.add(norm(sel));
  const rules: HoverRule[] = [];
  for (const r of all) {
    if (!r.selectorText.includes(':hover') || !reveals(r.style)) continue;
    for (const part of hoverReveals(r.selectorText)) rules.push({ part: norm(part), twin: focusTwins(norm(part)).some((t) => known.has(norm(t))) });
  }
  ruleCache = { key, rules };
  return rules;
};
const hiddenNow = (el: Element) => {
  const s = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  return s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0 || r.width === 0 || r.height === 0;
};
const focusable = (el: Element) => el.matches(`${INTERACTIVE},[tabindex]`) || Boolean(el.querySelector(INTERACTIVE));
const HOVER_PROPS = ['onMouseEnter', 'onMouseOver', 'onPointerEnter', 'onHoverIn'];

export const hoverFocusHits = (root: Element, out: Hit[]) => {
  const done = new Set<Element>();
  for (const { part, twin } of hoverRules()) {
    const subject = norm(part.slice(0, part.lastIndexOf(':hover')));
    let shown: Element[] = [];
    try {
      shown = Array.from(root.querySelectorAll(norm(part.replace(/:hover/g, ''))));
    } catch {
      continue;
    }
    for (const t of shown) {
      if (isOurs(t) || !hiddenNow(t)) continue;
      let trigger: Element | null = null;
      try {
        trigger = subject ? t.closest(subject) : null;
      } catch {
        trigger = null;
      }
      // A sibling rule (":hover + .tip"): the trigger is the element before.
      trigger ??= t.previousElementSibling ?? t.parentElement;
      if (!trigger || done.has(trigger)) continue;
      done.add(trigger);
      const words = (t.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 24);
      out.push({
        check: 'hoverfocus',
        el: trigger,
        message: twin
          ? `Shows ${words ? `"${words}"` : 'content'} on hover and on focus, in style rules only, so Escape cannot close it. Check by hand (WCAG 1.4.13).`
          : `Shows ${words ? `"${words}"` : 'content'} only on hover: the keyboard cannot bring it up. Check by hand (WCAG 1.4.13).`,
        what: describe(trigger)
      });
    }
  }
  // A hover reaction in the code (React only) on something the keyboard cannot reach.
  for (const el of Array.from(root.querySelectorAll('*'))) {
    if (isOurs(el) || done.has(el)) continue;
    const props = propsOf(el);
    if (!props || !HOVER_PROPS.some((k) => typeof props[k] === 'function')) continue;
    if (focusable(el) || el.closest(INTERACTIVE)) continue;
    done.add(el);
    out.push({
      check: 'hoverfocus',
      el,
      message: 'Reacts to the pointer on something the keyboard cannot reach. If it shows content, make it show on focus too. Check by hand (WCAG 1.4.13).',
      what: describe(el)
    });
  }
};

// ---- cut-off text, WCAG 1.4.4 and 1.4.12 ----

/** Which settings make the screen test for cut-off text: Text size 200%, Text spacing, Long text (Content). */
export type ClipMode = 'size' | 'spacing' | 'long';
const CLIP_WORDS: Record<ClipMode, string> = {
  size: 'at 200% text size (WCAG 1.4.4)',
  spacing: 'with text spacing on (WCAG 1.4.12)',
  long: 'with long text (WCAG 1.4.4)'
};
export const clipModesOf = (globals: Record<string, unknown>): ClipMode[] => {
  const out: ClipMode[] = [];
  if ((Number(globals.textSize ?? 1) || 1) >= 2) out.push('size');
  if (globals.textSpacing === 'on') out.push('spacing');
  if (globals.pretendLength === 'long') out.push('long');
  return out;
};
const lineBoxes = (el: Element): Box[] => {
  const out: Box[] = [];
  for (const n of Array.from(el.childNodes)) {
    if (n.nodeType !== 3 || !(n.textContent ?? '').trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const q of Array.from(range.getClientRects())) if (q.width > 0 && q.height > 0) out.push(boxOf(q));
  }
  return out;
};
const unionOf = (b: Box[]): Box | null => {
  if (!b.length) return null;
  const x = Math.min(...b.map((o) => o.x));
  const y = Math.min(...b.map((o) => o.y));
  return { x, y, w: Math.max(...b.map((o) => o.x + o.w)) - x, h: Math.max(...b.map((o) => o.y + o.h)) - y };
};
const CLIPS = /hidden|clip/;
const fixedAbove = (el: Element) => {
  for (let p: Element | null = el; p && p !== document.body; p = p.parentElement) if (/fixed|sticky/.test(getComputedStyle(p).position)) return true;
  return false;
};
export const clippedHits = (top: Element, modes: ClipMode[], out: Hit[]) => {
  if (!modes.length) return;
  const when = modes.map((m) => CLIP_WORDS[m]).join(' and ');
  const texts: { el: Element; lines: Box[] }[] = [];
  const reported = new Set<Element>();
  for (const el of Array.from(top.querySelectorAll('*')).slice(0, 4000)) {
    if (isOurs(el) || el.closest('svg') || el.closest('[aria-hidden="true"]')) continue;
    if (!ownText(el)) continue;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') continue;
    const lines = lineBoxes(el);
    const text = unionOf(lines);
    if (!text) continue;
    let visible = lines;
    let flagged = false;
    for (let p: Element | null = el; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      if (isOurs(p)) break;
      const ps = getComputedStyle(p);
      const axes = { x: CLIPS.test(ps.overflowX), y: CLIPS.test(ps.overflowY) };
      if (!axes.x && !axes.y) continue;
      const r = p.getBoundingClientRect();
      const px = (v: string) => parseFloat(v) || 0;
      const bl = px(ps.borderLeftWidth);
      const br = px(ps.borderRightWidth);
      const bt = px(ps.borderTopWidth);
      const bb = px(ps.borderBottomWidth);
      const clip: Box = { x: r.left + bl, y: r.top + bt, w: r.width - bl - br, h: r.height - bt - bb };
      // A box made for screen readers only (1 px, clipped) is meant to hide its text.
      if (clip.w <= 2 || clip.h <= 2) {
        visible = [];
        break;
      }
      if (!flagged && !reported.has(p) && partlyCut(text, clip, axes, boxOf(el.getBoundingClientRect()))) {
        reported.add(p);
        flagged = true;
        const shown = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        out.push({
          check: 'clipped',
          el,
          message: `"${shown.slice(0, 24)}${shown.length > 24 ? '…' : ''}" is ${s.textOverflow === 'ellipsis' || ps.textOverflow === 'ellipsis' ? 'shortened' : 'cut off'} ${when}.`,
          what: describe(el)
        });
      }
      visible = visible.map((l) => cropBox(l, clip, axes)).filter((l): l is Box => l !== null);
    }
    if (texts.length < 250 && visible.length) texts.push({ el, lines: visible });
  }
  // Two texts drawn over each other.
  for (let j = 1; j < texts.length; j++) {
    const b = texts[j];
    if (!b || reported.has(b.el) || fixedAbove(b.el)) continue;
    for (let i = 0; i < j; i++) {
      const a = texts[i];
      if (!a || a.el.contains(b.el) || b.el.contains(a.el) || fixedAbove(a.el)) continue;
      if (a.lines.some((l) => b.lines.some((m) => overlapping(l, m)))) {
        reported.add(b.el);
        out.push({ check: 'clipped', el: b.el, message: `This text overlaps ${describe(a.el)} ${when}.`, what: describe(b.el) });
        break;
      }
    }
  }
};

// ---- the keyboard behind an open sheet, WCAG 2.4.3 ----

export const behindSheetHits = (top: Element, out: Hit[]) => {
  const sheet = openSheet(top, isOurs);
  if (!sheet) return;
  const behind = tabStops(top, isOurs).filter((el) => !sheet.panel.contains(el) && !el.closest('[aria-hidden="true"]'));
  const first = behind[0];
  if (!first) return;
  const n = behind.length;
  const label = first.getAttribute('aria-label')?.trim();
  const shown = describe(first);
  const firstWords = label && !shown.includes('"') ? `${shown} "${label}"` : shown;
  out.push({
    check: 'behindsheet',
    el: sheet.panel,
    message: `The keyboard can reach ${n} thing${n === 1 ? '' : 's'} behind this sheet, first ${firstWords}. Make the rest of the page inert while it is open (WCAG 2.4.3).`,
    what: describe(sheet.panel)
  });
};
