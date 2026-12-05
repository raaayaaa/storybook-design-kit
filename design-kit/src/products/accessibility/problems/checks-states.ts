// Accessibility problems, the States part: each control looked at at rest, under the pointer,
// pressed, with keyboard focus and off. The page's own :hover, :active and :focus rules are copied as attribute rules
// (focus.ts), the attribute is put on the control, the look is read, everything is put back. The real focus never moves.
import { focusPass, withState } from '../focus.ts';
import { contrast, over, type RGB } from './colour.ts';
import { backdropOf, describe, isOurs, ownText, parseColor, propsOf, ratioText, type Hit } from './base.ts';
import { needFor, probesChange, ringContrast, type Look, type Rgba } from './look.ts';

const MAX_CONTROLS = 80;
const PROBE_BELOW = 12;
const PROBE_ABOVE = 3;

const settle = (el: Element) => {
  for (const a of el.getAnimations({ subtree: true })) if (a instanceof CSSTransition) a.finish();
};

// ---- reading a look ----

const colourOf = (v: string): Rgba | null => {
  const c = parseColor(v);
  return c && c.a > 0 ? { rgb: c.rgb, a: c.a } : null;
};
const edge = (style: string, width: string, colour: string) => {
  const w = parseFloat(width);
  return /^(none|hidden)$/.test(style) || !(w > 0) ? null : { w, c: colourOf(colour) ?? { rgb: [0, 0, 0] as RGB, a: 0 } };
};
const lookOf = (el: Element): Look => {
  const s = getComputedStyle(el);
  const o = edge(s.outlineStyle, s.outlineWidth, s.outlineColor);
  const svg = el.namespaceURI === 'http://www.w3.org/2000/svg';
  return {
    outline: o && { ...o, offset: parseFloat(s.outlineOffset) || 0 },
    borders: [
      edge(s.borderTopStyle, s.borderTopWidth, s.borderTopColor),
      edge(s.borderRightStyle, s.borderRightWidth, s.borderRightColor),
      edge(s.borderBottomStyle, s.borderBottomWidth, s.borderBottomColor),
      edge(s.borderLeftStyle, s.borderLeftWidth, s.borderLeftColor)
    ],
    bg: colourOf(s.backgroundColor),
    bgImage: s.backgroundImage,
    color: colourOf(s.color),
    paint: svg ? `${s.fill}|${s.stroke}` : '',
    shadow: s.boxShadow,
    opacity: parseFloat(s.opacity),
    transform: s.transform,
    deco: s.textDecorationLine,
    filter: s.filter
  };
};
// The control, a few parents (a row that lights up) and what is inside it.
const probeNodes = (el: Element): Element[] => {
  const up: Element[] = [];
  for (let p = el.parentElement, i = 0; p && p !== document.body && i < PROBE_ABOVE; p = p.parentElement, i++) up.push(p);
  return [el, ...up, ...Array.from(el.querySelectorAll('*')).slice(0, PROBE_BELOW)];
};
const probe = (nodes: Element[]): Look[] => nodes.map(lookOf);

const withDisabled = <T>(el: Element, off: boolean, fn: () => T): T => {
  const aria = el.hasAttribute('aria-disabled') && !el.hasAttribute('disabled');
  const attr = aria ? 'aria-disabled' : 'disabled';
  const was = el.getAttribute(attr);
  if (off) {
    if (aria) el.setAttribute(attr, 'false');
    else el.removeAttribute(attr);
  } else el.setAttribute(attr, aria ? 'true' : '');
  try {
    settle(el);
    return fn();
  } finally {
    if (was === null) el.removeAttribute(attr);
    else el.setAttribute(attr, was);
    settle(el);
  }
};

const FORM = 'input,select,textarea';
const BUTTONISH = 'button,[role=button],[role=tab],[role=switch],[role=menuitem],[role=option],summary';
// A hover the app draws in script (React props), not in CSS, can't be seen by forcing CSS: never "no hover" for it.
const JS_HOVER = /^on(Mouse|Pointer)(Enter|Over|Move)$|^onHover(In|Out)?$/;
// The same for a press.
const JS_PRESS = /^on(MouseDown|PointerDown|TouchStart|PressIn)$/;
const inScript = (el: Element, names: RegExp) => {
  for (let p: Element | null = el, i = 0; p && i < 3; p = p.parentElement, i++) {
    const props = propsOf(p);
    if (props && Object.keys(props).some((k) => names.test(k) && typeof props[k] === 'function')) return true;
  }
  return false;
};

const textHolders = (el: Element) => [el, ...Array.from(el.querySelectorAll('*')).slice(0, 20)].filter((n) => ownText(n) && !isOurs(n));
export const textRatio = (n: Element): { ratio: number; need: number } | null => {
  const s = getComputedStyle(n);
  const fg = parseColor(s.color);
  const bg = backdropOf(n);
  if (!fg || !bg || fg.a === 0) return null;
  return { ratio: contrast(over(fg.rgb, fg.a, bg), bg), need: needFor(parseFloat(s.fontSize), Number(s.fontWeight)) };
};

/** Looks at each distinct control in its states. `controls`: interactive elements already known to be drawn. */
export const stateHits = (controls: Element[], out: Hit[]): void => {
  // The same control drawn many times (a list of rows) is looked at once; the finding says how many more.
  const groups = new Map<string, { el: Element; n: number }>();
  for (const el of controls) {
    if (isOurs(el)) continue;
    const key = [
      el.localName,
      el.getAttribute('role') ?? '',
      el.getAttribute('type') ?? '',
      String(el.className),
      el.getAttribute('style') ?? '',
      el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true'
    ].join('|');
    const g = groups.get(key);
    if (g) g.n++;
    else if (groups.size < MAX_CONTROLS) groups.set(key, { el, n: 1 });
  }
  if (!groups.size) return;
  const offTags = new Set(Array.from(document.querySelectorAll(':disabled, [aria-disabled="true"]')).map((e) => e.localName));
  focusPass('data-dk-a11y', (asFocused) => {
    for (const { el, n } of groups.values()) {
      const more = n > 1 ? ` The same for ${n - 1} more like it.` : '';
      const what = describe(el);
      const add = (check: Hit['check'], message: string) => out.push({ check, el, message: message + more, what });
      const off = (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true';
      const nodes = probeNodes(el);
      const rest = probe(nodes);
      const restText = textHolders(el).map((t) => [t, textRatio(t)] as const);
      if (!off) {
        const noun = el.matches(FORM) ? 'field' : el.matches('a[href],[role=link]') ? 'link' : 'control';
        // keyboard focus: the page's own focus rules, else the browser's ring when the control can take focus
        const read = () => ({ look: probe(nodes), behind: backdropOf(el.parentElement ?? el), own: backdropOf(el) });
        const byRules = withState(el, 'focus', read);
        const seen = probesChange(rest, byRules.look).length ? byRules : asFocused(el, read);
        if (seen && !probesChange(rest, seen.look).length) add('focus', `No visible focus: nothing changes when this ${noun} has keyboard focus. Needs a ring (WCAG 2.4.7).`);
        else if (seen && seen.behind && seen.own) {
          const r = ringContrast(seen.look[0] as Look, rest[0] as Look, seen.behind, seen.own);
          if (r !== null && r < 3) add('focus', `Focus ring too faint: ${ratioText(r)} against what is behind it. It needs 3:1 (WCAG 1.4.11).`);
        }
        // text contrast in each state
        const states: ['hover' | 'press' | 'focus', string][] = [
          ['hover', 'under the pointer'],
          ['press', 'when pressed'],
          ['focus', 'with focus']
        ];
        for (const [name, words] of states) {
          const bad = withState(el, name, () =>
            restText.map(([t, was]) => [t, was, textRatio(t)] as const).find(([, was, now]) => was && now && was.ratio >= was.need && now.ratio < now.need)
          );
          if (bad?.[2]) {
            add('statecontrast', `Text is ${ratioText(bad[2].ratio)} ${words}. It needs ${bad[2].need}:1 (WCAG 1.4.3).`);
            break;
          }
        }
        // pointer and press: not a WCAG rule, a missing look
        if (!el.matches(FORM)) {
          const hover = withState(el, 'hover', () => probe(nodes));
          if (!probesChange(rest, hover).length && !inScript(el, JS_HOVER)) add('looks', 'No hover state: it looks the same under the pointer. Not a WCAG rule.');
          if (el.matches(BUTTONISH)) {
            const press = withState(el, 'press', () => probe(nodes));
            if (!probesChange(rest, press).length && !inScript(el, JS_PRESS)) add('looks', 'Pressed looks the same as rest: nothing changes while it is pressed. Not a WCAG rule.');
          }
        }
      }
      const aria = el.hasAttribute('aria-disabled') && !el.hasAttribute('disabled');
      if ((aria || el.matches('button,input,select,textarea')) && (off || offTags.has(el.localName))) {
        const other = withDisabled(el, off, () => probe(nodes));
        if (!probesChange(rest, other).length)
          add(
            'looks',
            `Disabled looks the same as enabled: ${off ? 'this control is off and looks on' : 'its off look is the same as on'}. Not a WCAG rule (off controls are exempt from contrast).`
          );
      }
    }
  });
};
