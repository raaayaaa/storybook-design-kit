// Mode, preview side: the app's own light and dark when it has them (host.ts), else a rough dark, dimmed or high contrast from
// its own colours (rough.ts). Plain DOM, so it works whatever framework draws the stories. Added only when the product is on.
import { addons } from 'storybook/preview-api';
import { detectGlobal, detectStyle, detectSystem, mediaAs, themeSwitch } from './host.ts';
import { lookCss, lookOf, palette, type Look, type Rule } from './rough.ts';
import { EVT_HOST, G_CONTRAST, G_THEME, type HostInfo, type HostMode, type HostStyle } from './shared.ts';
import { pageSheets } from '../../kit-ui/sheets.ts';

const MARK_ATTR = 'data-kit-mode';
const LOOK_ID = 'kit-mode-look';
// Storybook's own rules and the kit's are not the app's colours
const NOT_APP = /(^|[^\w-])\.?sb-|#storybook-|\[data-(kit|dk)-|\.dk-|sbdocs|docs-story/;

// the media rules changed for a pick, with their own text
const ownMedia = new Map<CSSMediaRule, string>();

const eachRule = (visit: (rule: CSSRule, wrap: string[]) => void) => {
  const walk = (list: CSSRuleList, wrap: string[]) => {
    for (const rule of Array.from(list)) {
      if (rule instanceof CSSMediaRule) walk(rule.cssRules, [...wrap, `@media ${rule.conditionText}`]);
      else if (rule instanceof CSSSupportsRule) walk(rule.cssRules, [...wrap, `@supports ${rule.conditionText}`]);
      else if (typeof CSSLayerBlockRule !== 'undefined' && rule instanceof CSSLayerBlockRule) walk(rule.cssRules, wrap);
      else visit(rule, wrap);
    }
  };
  for (const sheet of pageSheets()) walk(sheet.cssRules, []);
};

// the app's rules, read again only when the page's sheets change
let cache: { key: string; rules: Rule[]; style: HostStyle | null } | undefined;
const readPage = () => {
  const key = pageSheets().map((s) => s.cssRules.length).join(',');
  if (cache?.key === key) return cache;
  const rules: Rule[] = [];
  const selectors: string[] = [];
  const medias: string[] = [...ownMedia.values()];
  eachRule((rule, wrap) => {
    medias.push(...wrap);
    if (!(rule instanceof CSSStyleRule) || NOT_APP.test(rule.selectorText)) return;
    selectors.push(rule.selectorText);
    const decls: [string, string][] = [];
    for (const p of Array.from(rule.style)) decls.push([p, rule.style.getPropertyValue(p) + (rule.style.getPropertyPriority(p) ? ' !important' : '')]);
    rules.push({ sel: rule.selectorText, decls, wrap });
  });
  cache = { key, rules, style: detectStyle(selectors, medias) };
  return cache;
};

// an app that follows the computer's setting: its media rules follow the pick instead, and are put back when nothing is picked
let colorScheme: string | undefined;
const setMedia = (pick: 'light' | 'dark' | null) => {
  const html = document.documentElement;
  if (pick) {
    eachRule((rule) => {
      for (let r = rule.parentRule; r; r = r.parentRule)
        if (r instanceof CSSMediaRule && /prefers-color-scheme/i.test(r.conditionText) && !ownMedia.has(r)) ownMedia.set(r, r.conditionText);
    });
    if (colorScheme === undefined && getComputedStyle(html).colorScheme !== 'normal') colorScheme = html.style.colorScheme;
    if (colorScheme !== undefined) html.style.colorScheme = pick;
  } else if (colorScheme !== undefined) {
    html.style.colorScheme = colorScheme;
    colorScheme = undefined;
  }
  for (const [rule, text] of ownMedia) {
    const next = pick ? mediaAs(text, pick) : text;
    if (rule.conditionText === next) continue;
    rule.media.mediaText = next;
    cache = undefined;
  }
  if (!pick) ownMedia.clear();
};

const sheet = (id: string, text: string) => {
  let el = document.getElementById(id);
  if (!text) return el?.remove();
  if (!el) {
    el = document.createElement('style');
    el.id = id;
    document.head.append(el);
  }
  if (el.textContent !== text) el.textContent = text;
};

const appTheme = themeSwitch(() => [document.documentElement, document.body]);

let channel: ReturnType<typeof addons.getChannel> | undefined;
let told = '';
const tell = (info: HostInfo) => {
  const text = JSON.stringify(info);
  if (text === told) return;
  try {
    channel ??= addons.getChannel();
    channel.emit(EVT_HOST, info);
    told = text;
  } catch {
    // the channel is not there yet: told on the next render
  }
};

type Ctx = { globals?: Record<string, unknown>; globalTypes?: Record<string, unknown> };
const apply = (ctx: Ctx) => {
  const g = ctx.globals ?? {};
  const page = readPage();
  const own = detectGlobal(ctx.globalTypes, [G_THEME, G_CONTRAST]);
  const host: HostMode | null = own ?? (page.style ? { via: 'style', style: page.style } : null);
  // the app's own theme, by its style; a global the app owns is switched by the manager and drawn by the app
  const style = host?.via === 'style' ? host.style : null;
  const pick = style && (g[G_THEME] === 'dark' || g[G_THEME] === 'light') ? g[G_THEME] : null;
  appTheme.set(style, pick);
  const media = style?.kind === 'media';
  setMedia(media ? pick : null);
  const appDark = pick === 'dark' || (media ? !pick && matchMedia('(prefers-color-scheme: dark)').matches : appTheme.isDark(style));
  const appLight = host?.via === 'global' ? g[host.global] !== host.values.dark : !appDark;
  // rough contrast on the app's light only; the app's own contrast, when it has one, is drawn by the app
  const roughHigh = g[G_CONTRAST] === 'high' && !(host?.via === 'global' && host.contrast);
  const look: Look = host ? (roughHigh && appLight ? 'hc' : '') : lookOf(g[G_THEME], g[G_CONTRAST]);
  const css = lookCss(readPage().rules, look, `[${MARK_ATTR}="${look}"]`);
  if (css) document.documentElement.setAttribute(MARK_ATTR, look);
  else document.documentElement.removeAttribute(MARK_ATTR);
  sheet(LOOK_ID, css);
  tell({ host, rough: palette(page.rules).length >= 2, system: detectSystem(ctx.globalTypes, [G_THEME, G_CONTRAST]), dark: appDark });
};

// runs on every render of a story, and again when a setting changes
export const decorators = [
  (story: () => unknown, context: Ctx) => {
    apply(context);
    // the app's sheets may still be loading: looked at again once the screen is drawn
    requestAnimationFrame(() => apply(context));
    return story();
  }
];

// Storybook ignores a setting it was not told about: declared here, the app's own theme and normal by default
export const initialGlobals = { [G_THEME]: 'app', [G_CONTRAST]: 'normal' };
