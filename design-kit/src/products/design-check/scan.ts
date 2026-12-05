// Design check, preview side: every visible element of the screen against the design system. Reads the styles the browser
// computed (any framework), groups the same value off the system into one issue (one fix for all), and, when the system is
// CSS variables, reads how each value is written (var(--token) or typed by hand) from the page's own CSS rules.
import { firstFamily, kindsIn, matchColour, matchFamily, matchLineHeight, matchNumber, themesWhereDifferent, type Match } from '../../design-system/check.ts';
import { LEVELS, type Issue, type IssueLevel, type Kind, type Prop, type System } from './shared.ts';
import { colourOf, hexOf } from '../../design-system/tokens.ts';
import { KIT_PARTS } from '../../kit-ui/parts.ts';
import { frameOf } from '../../kit-ui/react.ts';
import { MAX_MATCHES, writtenAs, type Rules } from '../../design-system/rules.ts';
import { pageSheets } from '../../kit-ui/sheets.ts';
export { readRules } from '../../design-system/rules.ts';

const MAX_ELEMENTS = 3000;

export type Found = Omit<Issue, 'n' | 'count'> & { els: Element[] };

// ---- the scan ----

const px = (v: string) => parseFloat(v) || 0;
const isNotApp = (el: Element) => Boolean(el.closest(KIT_PARTS));

// "auto" takes the room that is left: no spacing step (where the browser can't say, the size counts)
const isAuto = (el: Element, prop: string) => (el as HTMLElement & { computedStyleMap?: () => { get: (p: string) => unknown } }).computedStyleMap?.().get(prop)?.toString() === 'auto';

/** Every element's values against the system, grouped by level, place and value. */
export const scanScreen = (whole: System, root: Element, rules: Rules | null): Found[] => {
  // icon sizes are the icon check's (iconIssues), never a spacing step
  const sys: System = { ...whole, tokens: whole.tokens.filter((t) => !(t.kind === 'space' && /icon/i.test(t.name))) };
  const kinds = kindsIn(sys.tokens);
  const groups = new Map<string, Found>();
  const add = (el: Element, level: IssueLevel, prop: Prop, value: string, m: Match, themes?: string[]) => {
    const id = `${level}|${prop}|${value}`;
    const g = groups.get(id);
    if (g) {
      if (!g.els.includes(el)) g.els.push(el);
      return;
    }
    groups.set(id, {
      id,
      level,
      prop,
      value,
      // sizes read the way the value does (16px), weights and colours as they are
      ...(m.token ? { token: m.token.name, tokenValue: typeof m.tokenValue === 'number' && prop !== 'fontWeight' ? `${Math.round(m.tokenValue * 100) / 100}px` : String(m.tokenValue ?? '') } : {}),
      ...(themes?.length ? { themes } : {}),
      els: [el]
    });
  };
  // a value off the system is an issue; one that is a token's value is checked for how it's written (CSS variables only)
  const judge = (el: Element, prop: Prop, css: string, value: string, m: Match) => {
    if (m.level !== 'ok') return add(el, m.level, prop, value, m);
    if (!rules || !m.token) return;
    const how = writtenAs(el, css, rules);
    if (how !== 'typed') return;
    const themes = themesWhereDifferent(m.token, m.tokenValue ?? value);
    // the token's value in every theme: right on the screen, and the page can't say if the code names the token (Tamagui writes 8px for it)
    if (themes.length) add(el, 'theme', prop, value, m, themes);
  };
  const colour = (el: Element, prop: Prop, css: string, raw: string) => {
    const c = colourOf(raw);
    if (!c || c[3] === 0) return;
    const value = hexOf(c);
    judge(el, prop, css, value, matchColour(sys.tokens, value));
  };
  const size = (el: Element, prop: Prop, css: string, kind: Kind, n: number, m?: Match) => {
    judge(el, prop, css, `${Math.round(n * 100) / 100}px`, m ?? matchNumber(sys.tokens, kind, n));
  };

  let count = 0;
  const frame = frameOf(root);
  for (const el of Array.from(root.querySelectorAll('*'))) {
    if (++count > MAX_ELEMENTS) break;
    if (frame.has(el) || isNotApp(el) || el.closest('svg') !== null && el.tagName.toLowerCase() !== 'svg') continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none' || s.opacity === '0') continue;
    // an icon: its stroke or fill colour, when the icon sets one (an svg's own default fill is no choice)
    if (el.tagName.toLowerCase() === 'svg') {
      if (kinds.has('colour')) {
        const stroke = el.getAttribute('stroke');
        const fill = el.getAttribute('fill');
        if (stroke && stroke !== 'none') colour(el, 'icon', 'stroke', s.stroke);
        else if (fill && fill !== 'none') colour(el, 'icon', 'fill', s.fill);
      }
      continue;
    }
    const text = Array.from(el.childNodes).some((c) => c.nodeType === 3 && c.textContent?.trim());
    if (kinds.has('colour')) {
      if (text) colour(el, 'text', 'color', s.color);
      colour(el, 'background', 'background-color', s.backgroundColor);
      const seen = new Set<string>();
      for (const side of ['top', 'right', 'bottom', 'left'])
        if (px(s.getPropertyValue(`border-${side}-width`)) > 0) {
          const v = s.getPropertyValue(`border-${side}-color`);
          if (!seen.has(v)) {
            seen.add(v);
            colour(el, 'border', `border-${side}-color`, v);
          }
        }
    }
    if (kinds.has('space')) {
      for (const side of ['top', 'right', 'bottom', 'left']) {
        const v = px(s.getPropertyValue(`padding-${side}`));
        if (v <= 0) continue;
        // some libraries (Tamagui) take the border out of the padding: padding and border together on a step is fine
        const m = matchNumber(sys.tokens, 'space', v);
        const withBorder = px(s.getPropertyValue(`border-${side}-width`));
        size(el, 'padding', `padding-${side}`, 'space', v, m.level !== 'ok' && withBorder > 0 && matchNumber(sys.tokens, 'space', v + withBorder).level === 'ok' ? { level: 'ok' } : m);
      }
      // equal side margins on a centred box are "auto" (centring), not spacing
      const ml = px(s.marginLeft);
      const mr = px(s.marginRight);
      const centred = ml > 0 && Math.abs(ml - mr) < 1;
      for (const side of ['top', 'right', 'bottom', 'left']) {
        if (centred && (side === 'left' || side === 'right')) continue;
        const v = px(s.getPropertyValue(`margin-${side}`));
        if (v > 0 && !isAuto(el, `margin-${side}`)) size(el, 'margin', `margin-${side}`, 'space', v);
      }
      if (/flex|grid/.test(s.display))
        for (const g of ['row-gap', 'column-gap']) {
          const v = px(s.getPropertyValue(g));
          if (v > 0) size(el, 'gap', g, 'space', v);
        }
    }
    if (kinds.has('radius') && !s.borderTopLeftRadius.includes('%')) {
      const v = px(s.borderTopLeftRadius);
      // a pill or a circle is the shape, not a radius step
      if (v > 0 && v < Math.min(r.width, r.height) / 2 - 1) size(el, 'radius', 'border-top-left-radius', 'radius', v);
    }
    if (text) {
      const fs = px(s.fontSize);
      if (kinds.has('fontSize')) size(el, 'fontSize', 'font-size', 'fontSize', fs);
      if (kinds.has('lineHeight') && s.lineHeight !== 'normal') size(el, 'lineHeight', 'line-height', 'lineHeight', px(s.lineHeight), matchLineHeight(sys.tokens, px(s.lineHeight), fs));
      if (kinds.has('fontWeight')) {
        const w = Number(s.fontWeight) || 400;
        judge(el, 'fontWeight', 'font-weight', String(w), matchNumber(sys.tokens, 'fontWeight', w, { exactOnly: true }));
      }
      if (kinds.has('fontFamily')) judge(el, 'fontFamily', 'font-family', firstFamily(s.fontFamily), matchFamily(sys.tokens, s.fontFamily));
    }
  }
  return [...groups.values()];
};

// ---- icons ----

// icon libraries by the class they put on their svg
const ICON_SETS: [RegExp, string][] = [
  [/(^|\s)lucide(\s|-|$)/, 'Lucide'],
  [/(^|\s)feather(\s|-|$)/, 'Feather'],
  [/(^|\s)tabler-icon/, 'Tabler'],
  [/(^|\s)svg-inline--fa/, 'Font Awesome'],
  [/MuiSvgIcon/, 'Material'],
  [/(^|\s)bi(\s|-)/, 'Bootstrap'],
  [/(^|\s)(ph|phosphor)(\s|-)/, 'Phosphor'],
  [/(^|\s)remixicon|(^|\s)ri-/, 'Remix'],
  [/(^|\s)iconify/, 'Iconify']
];
/** The icon library an svg comes from, by its class (null when it doesn't say). Material Symbols and icon fonts by their class too. */
export const iconSetOf = (el: Element): string | null => {
  const cls = `${el.getAttribute('class') ?? ''} ${el.parentElement?.getAttribute('class') ?? ''}`;
  if (el.tagName.toLowerCase() !== 'svg') return /material-(symbols|icons)/.test(el.getAttribute('class') ?? '') ? 'Material' : null;
  for (const [re, name] of ICON_SETS) if (re.test(cls)) return name;
  return null;
};

/**
 * Icons on the screen: more than one icon library is an issue (the fewer ones outlined), and, when the system names icon
 * sizes (tokens with "icon" in the name), a size off them. Icons that don't say their library are left out of the mix check.
 */
export const iconIssues = (sys: System, root: Element): Found[] => {
  const sets = new Map<string, Element[]>();
  const sizes = sys.tokens.filter((t) => t.kind === 'space' && /icon/i.test(t.name));
  const out: Found[] = [];
  const bySize = new Map<string, Found>();
  for (const el of Array.from(root.querySelectorAll('svg, .material-symbols-outlined, .material-icons, .material-symbols-rounded'))) {
    if (isNotApp(el) || el.parentElement?.closest('svg')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8 || r.width > 96 || Math.abs(r.width - r.height) > 2) continue;
    const set = iconSetOf(el);
    if (set) (sets.get(set) ?? sets.set(set, []).get(set))?.push(el);
    if (sizes.length) {
      const m = matchNumber(sizes, 'space', Math.round(r.width));
      if (m.level !== 'ok') {
        const value = `${Math.round(r.width)}px`;
        const id = `${m.level}|iconSize|${value}`;
        const g = bySize.get(id) ?? { id, level: m.level, prop: 'iconSize' as Prop, value, token: m.token?.name, tokenValue: `${m.tokenValue}px`, els: [] };
        g.els.push(el);
        bySize.set(id, g);
      }
    }
  }
  if (sets.size > 1) {
    const ranked = [...sets.entries()].sort((a, b) => b[1].length - a[1].length);
    const [main] = ranked[0] as [string, Element[]];
    for (const [name, els] of ranked.slice(1))
      out.push({ id: `off|iconSet|${name}`, level: 'off', prop: 'iconSet', value: name, token: main, tokenValue: String((sets.get(main) ?? []).length), els });
  }
  return [...out, ...bySize.values()];
};

// ---- states ----

const STATE = /:(hover|focus-visible|focus-within|focus|active)\b/g;
const STATE_PROPS = ['color', 'background-color', 'background', 'border-color', 'border-top-color', 'border-bottom-color', 'outline-color', 'fill', 'stroke'];
const PROP_OF: Record<string, Prop> = { color: 'text', 'background-color': 'background', background: 'background', 'outline-color': 'border', fill: 'icon', stroke: 'icon' };

/**
 * Hover, focus and pressed looks, read from the page's own CSS rules (a state the screen isn't in can't be measured):
 * for the elements on the screen that a state rule reaches, its colours against the tokens. var(--token) is fine; a colour
 * typed by hand is judged like any other. A rule for a test id is a tool's (an app styles its own classes): skipped. Looks set by script (React Native for web, Tamagui) are not in the CSS: not seen.
 */
export const stateIssues = (sys: System, root: Element, cssSystem: boolean): Found[] => {
  if (!sys.tokens.some((t) => t.kind === 'colour')) return [];
  const groups = new Map<string, Found>();
  let budget = MAX_MATCHES / 3;
  const walk = (list: CSSRuleList) => {
    for (const r of Array.from(list)) {
      if (r instanceof CSSStyleRule) {
        if (!/:(hover|focus|active)/.test(r.selectorText) || /data-kit|data-testid|#storybook|\.sb-/.test(r.selectorText)) continue;
        const decls = STATE_PROPS.map((p) => [p, r.style.getPropertyValue(p)] as const).filter(([, v]) => v);
        if (!decls.length) continue;
        for (const part of r.selectorText.split(',')) {
          const states = [...part.matchAll(STATE)].map((m) => (m[1] ?? '').replace(/-.*/, ''));
          if (!states.length) continue;
          const state = states[0] === 'active' ? 'pressed' : (states[0] as string);
          const base = part.replace(STATE, '').replace(/:not\(\s*\)/g, '').trim() || '*';
          let els: Element[] = [];
          try {
            if (budget-- <= 0) return;
            els = Array.from(root.querySelectorAll(base)).filter((e) => !isNotApp(e)).slice(0, 40);
          } catch {
            continue;
          }
          if (!els.length) continue;
          for (const [prop, raw] of decls) {
            if (/var\(/.test(raw) || /^(inherit|currentcolor|transparent|initial|unset|none)$/i.test(raw.trim())) continue;
            const colourText = prop === 'background' ? (raw.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|oklch\([^)]*\)/i)?.[0] ?? '') : raw;
            const c = colourOf(colourText);
            if (!c || c[3] === 0) continue;
            const value = hexOf(c);
            const m = matchColour(sys.tokens, value);
            const level: IssueLevel | null = m.level !== 'ok' ? m.level : cssSystem && m.token ? (themesWhereDifferent(m.token, m.tokenValue ?? value).length ? 'theme' : null) : null;
            if (!level) continue;
            const where = PROP_OF[prop] ?? 'border';
            const id = `${level}|${state}|${where}|${value}`;
            const g = groups.get(id) ?? {
              id,
              level,
              prop: where,
              state,
              value,
              ...(m.token ? { token: m.token.name, tokenValue: String(m.tokenValue ?? '') } : {}),
              ...(level === 'theme' && m.token ? { themes: themesWhereDifferent(m.token, m.tokenValue ?? value) } : {}),
              els: []
            };
            for (const e of els) if (!g.els.includes(e)) g.els.push(e);
            groups.set(id, g);
          }
        }
      } else if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules);
    }
  };
  for (const sheet of pageSheets()) walk(sheet.cssRules);
  return [...groups.values()];
};

const isComponent = (f: Found) => f.prop === 'copy' || f.prop === 'look' || f.prop === 'drawn';
/** Loudest first, components before values, then the most used; numbered 1, 2, 3 in that order. */
export const ordered = (found: Found[]): (Issue & { els: Element[] })[] =>
  [...found]
    .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || Number(isComponent(b)) - Number(isComponent(a)) || b.els.length - a.els.length || a.id.localeCompare(b.id))
    .map((f, i) => ({ ...f, n: i + 1, count: f.els.length }));
