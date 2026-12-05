import { pageSheets } from '../kit-ui/sheets.ts';
// The page's own CSS rules (preview side, plain DOM): which rule sets a property on an element, as written (var(--token) or
// typed by hand), and in which sheet. Shared by Design check (typed by hand or a token) and Edit mode (where a change would
// have to be written, and how far it reaches).

/** How many rule checks one read may make; past it the rest are taken as not known. */
export const MAX_MATCHES = 150_000;

// the shorthands that can also set a property
const SHORT: Record<string, string[]> = {
  color: ['color'],
  'background-color': ['background-color', 'background'],
  'font-size': ['font-size', 'font'],
  'line-height': ['line-height', 'font'],
  'font-weight': ['font-weight', 'font'],
  'font-family': ['font-family', 'font'],
  'row-gap': ['row-gap', 'gap'],
  'column-gap': ['column-gap', 'gap'],
  'border-top-left-radius': ['border-top-left-radius', 'border-radius']
};
for (const side of ['top', 'right', 'bottom', 'left']) {
  const axis = side === 'top' || side === 'bottom' ? 'block' : 'inline';
  const at = side === 'top' || side === 'left' ? 'start' : 'end';
  SHORT[`padding-${side}`] = [`padding-${side}`, `padding-${axis}-${at}`, `padding-${axis}`, 'padding'];
  SHORT[`margin-${side}`] = [`margin-${side}`, `margin-${axis}-${at}`, `margin-${axis}`, 'margin'];
  SHORT[`border-${side}-color`] = [`border-${side}-color`, `border-${side}`, 'border-color', 'border'];
}
const WANTED = new Set(Object.values(SHORT).flat());
const SHORTHANDS = [...WANTED].filter((p) => /^(background|font|gap|border-radius|border|border-color|(padding|margin)(-(block|inline))?|border-(top|right|bottom|left))$/.test(p));
const INHERITED = new Set(['color', 'font-size', 'line-height', 'font-weight', 'font-family']);

/** One declaration in the page's CSS: its rule's selector, the value as written, and the sheet it is in. */
export type Decl = { sel: string; value: string; important: boolean; /** its cascade layer (none: above them all) */ layer: number; order: number; sheet: CSSStyleSheet | null };
export type Rules = { byProp: Map<string, Decl[]>; budget: number };

/** The page's rules that set the properties the check reads (the kit's own sheets left out). */
export const readRules = (): Rules => {
  const byProp = new Map<string, Decl[]>();
  let order = 0;
  const layers = new Map<string, number>();
  const layerOf = (name: string) => layers.get(name) ?? (layers.set(name, layers.size), layers.size - 1);
  const walk = (list: CSSRuleList, layer = Infinity, names = '') => {
    for (const r of Array.from(list)) {
      if (r instanceof CSSLayerStatementRule) r.nameList.forEach((n) => layerOf(names + n));
      else if (r instanceof CSSLayerBlockRule) walk(r.cssRules, layerOf(names + r.name), `${names}${r.name}.`);
      else if (r instanceof CSSMediaRule && !matchMedia(r.conditionText).matches) continue;
      else if (r instanceof CSSStyleRule) {
        order++;
        for (let i = 0; i < r.style.length; i++) {
          const prop = r.style[i] ?? '';
          const value = r.style.getPropertyValue(prop);
          // '' when a shorthand with var() sets it: read below, as written
          if (!WANTED.has(prop) || !value) continue;
          const d = { sel: r.selectorText, value, important: r.style.getPropertyPriority(prop) === 'important', layer, order, sheet: r.parentStyleSheet };
          (byProp.get(prop) ?? byProp.set(prop, []).get(prop))?.push(d);
        }
        // shorthands are expanded by the browser; keep the written text too, so var() in a shorthand is seen
        for (const short of SHORTHANDS) {
          const v = r.style.getPropertyValue(short);
          if (v) (byProp.get(short) ?? byProp.set(short, []).get(short))?.push({ sel: r.selectorText, value: v, important: r.style.getPropertyPriority(short) === 'important', layer, order, sheet: r.parentStyleSheet });
        }
      } else if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules, layer, names);
    }
  };
  for (const sheet of pageSheets()) walk(sheet.cssRules);
  return { byProp, budget: MAX_MATCHES };
};

/** How specific a selector is: ids, then classes, attributes and states, then tags. The strongest of a list's parts that this element fits. */
const weights = new Map<string, number>();
const weightOf = (part: string): number => {
  const hit = weights.get(part);
  if (hit !== undefined) return hit;
  const s = part.replace(/:where\((?:[^()]|\([^()]*\))*\)/g, '').replace(/:(is|not|has)\(/g, ' ');
  const n = (re: RegExp) => (s.match(re) ?? []).length;
  const w = n(/#[\w-]/g) * 1e6 + (n(/\.[\w-]|\[/g) + n(/(^|[^:]):[\w-]/g)) * 1e3 + n(/(^|[\s>+~(])[a-z]/gi) + n(/::[\w-]/g);
  weights.set(part, w);
  return w;
};
const strength = (el: Element, sel: string): number => {
  const parts = sel.split(/,(?![^()]*\))/);
  return parts.length === 1 ? weightOf(sel) : Math.max(...parts.filter((p) => el.matches(p)).map(weightOf));
};

/** The declaration that sets a property on this element ('inline' for its style attribute), or null when none sets it here. */
export const winning = (el: Element, prop: string, rules: Rules): Decl | 'inline' | null => {
  const style = (el as HTMLElement).style;
  for (const p of SHORT[prop] ?? [prop]) if (style?.getPropertyValue(p)) return 'inline';
  let best: Decl | null = null;
  let held = 0;
  for (const p of SHORT[prop] ?? [prop])
    for (const d of rules.byProp.get(p) ?? []) {
      if (best?.important && !d.important) continue;
      if (rules.budget-- <= 0) return null;
      try {
        if (!el.matches(d.sel)) continue;
        const w = strength(el, d.sel);
        // as the browser decides: !important, then the layer, then the stronger selector, then the later rule
        const wins = !best || d.important !== best.important ? !best || d.important : d.layer !== best.layer ? d.layer > best.layer !== d.important : w !== held ? w > held : d.order >= best.order;
        if (wins) [best, held] = [d, w];
      } catch {
        // a selector this browser can't test
      }
    }
  return best;
};
/** How this element's own rules write a property, or null when none sets it here (inherited or the browser's own). */
const declared = (el: Element, prop: string, rules: Rules): string | null => {
  const w = winning(el, prop, rules);
  if (w === 'inline') {
    const style = (el as HTMLElement).style;
    for (const p of SHORT[prop] ?? [prop]) if (style.getPropertyValue(p)) return style.getPropertyValue(p);
    return null;
  }
  return w ? w.value : null;
};

/** Written as a token (var(--...)), typed by hand, or not known (no rule sets it). Inherited ones: the nearest that sets it, up to the page's body. */
export const writtenAs = (el: Element, prop: string, rules: Rules): 'token' | 'typed' | null => {
  for (let at: Element | null = el; at; at = at.parentElement) {
    const v = declared(at, prop, rules);
    if (v !== null) return /var\(/.test(v) ? 'token' : /^(inherit|currentcolor|initial|unset|revert)/i.test(v.trim()) ? null : 'typed';
    if (!INHERITED.has(prop)) return null;
  }
  return null;
};

