// Design check, preview side: reads the design system while the card is open and tells the card what it found. First found
// wins: the tokens the kit found in the project (the page's head), the story's own (parameters.designKit.tokens, any
// tokens tree or theme object), the page's CSS variables by theme, else the values this screen uses (house style).
// Then every element of the screen against it (scan.ts), with the issues outlined when the card asks.
// Plain DOM, so it works whatever framework draws the stories. Reads only. Added only when the product is on.
import { addons } from 'storybook/preview-api';
import { STORY_RENDERED } from 'storybook/internal/core-events';
import { KIT } from '../../kit-ui/colours.ts';
import { commonValues, RARE_SHARE } from './house.ts';
import { readSystem, unsetUses, type Used } from '../../design-system/page.ts';
import { iconIssues, ordered, readRules, scanScreen, stateIssues, type Found } from './scan.ts';
import { componentHits, systemOf, type Fiber } from './components.ts';
import { KIT_PARTS } from '../../kit-ui/parts.ts';
import { fiberOf } from '../../kit-ui/react.ts';
import { addIssueCheck } from '../../kit-ui/issues.ts';
import { EVT_CLOSE, EVT_OPEN, EVT_SHOW, EVT_SYSTEM, type Issue, type Show, type Summary } from './shared.ts';
import { W } from './words.ts';
import { SPACE, TEXT } from '../../kit-ui/sizes.ts';
import { SCREEN_FONT } from '../../kit-ui/font.ts';

let open = false;
type Given = { tokens?: unknown; components?: () => Record<string, unknown> };
let story: { id: string } & Given = { id: '' };

// ---- the marks on the screen ----

const MARK = 'data-design-kit-ui';
const H = 18;
let layer: HTMLElement | null = null;
let found: (Issue & { els: Element[] })[] = [];
let show: Show = { outline: false, pick: null };

const clearMarks = () => {
  layer?.remove();
  layer = null;
};
// a box round each element and, at its top-right corner, the number of its first issue (Design check's corner)
const drawMarks = () => {
  clearMarks();
  if (!open) return;
  // outline on: every issue; a picked one stands out and the rest fade. Outline off: only the picked one.
  const picked = show.outline ? found : show.pick ? found.filter((f) => f.id === show.pick) : [];
  if (!picked.length) return;
  const isPicked = (n: number) => !show.pick || found.find((f) => f.id === show.pick)?.n === n;
  const c = KIT.design;
  const on = document.createElement('div');
  on.setAttribute(MARK, 'design-check');
  Object.assign(on.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
  // each element once, with the number of its first issue (the picked one's when it has it)
  const first = new Map<Element, number>();
  const chosen = show.pick ? found.find((f) => f.id === show.pick) : undefined;
  for (const el of chosen?.els ?? []) first.set(el, chosen?.n ?? 0);
  for (const f of picked) for (const el of f.els) if (!first.has(el)) first.set(el, f.n);
  const sx = window.scrollX;
  const sy = window.scrollY;
  const maxX = sx + document.documentElement.clientWidth;
  const tags: { l: number; t: number; r: number; b: number }[] = [];
  for (const [el, n] of first) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const box = document.createElement('div');
    Object.assign(box.style, {
      position: 'absolute',
      left: `${r.left + sx}px`,
      top: `${r.top + sy}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      outline: `2px solid ${c.issue}`,
      outlineOffset: '1px',
      zIndex: '2147483646'
    });
    const tag = document.createElement('div');
    tag.textContent = String(n);
    const w = 8 + String(n).length * 8;
    // the top-right corner, else just under it: never on another tag, never off the screen
    let x = Math.min(maxX - w - 4, r.right + sx - w + 4);
    let y = Math.max(sy + 4, r.top + sy - H / 2);
    for (let i = 0; i < 6 && tags.some((o) => x < o.r && x + w > o.l && y < o.b && y + H > o.t); i++) y += H + 2;
    tags.push({ l: x, t: y, r: x + w, b: y + H });
    x = Math.max(sx + 4, x);
    Object.assign(tag.style, {
      position: 'absolute',
      left: `${x}px`,
      top: `${y}px`,
      minWidth: `${w}px`,
      height: `${H}px`,
      boxSizing: 'border-box',
      padding: `0 ${SPACE.tiny}px`,
      background: c.issue,
      boxShadow: `0 0 0 1.5px ${c.issueText}`,
      color: c.issueText,
      font: `700 ${TEXT.tiny}px/${H}px ${SCREEN_FONT}`,
      textAlign: 'center',
      zIndex: '2147483647'
    });
    // the others fade while one is picked
    if (!isPicked(n)) {
      box.style.opacity = '0.25';
      tag.style.opacity = '0.25';
    }
    on.append(box, tag);
  }
  document.body.append(on);
  layer = on;
};

// CSS that uses a variable set nowhere, for the elements of the screen it reaches (a library may set it while running)
const brokenIssues = (root: Element): Found[] => {
  const byName = new Map<string, Set<Element>>();
  for (const { name, sel } of unsetUses())
    try {
      for (const el of root.querySelectorAll(sel))
        if (!getComputedStyle(el).getPropertyValue(name)) (byName.get(name) ?? byName.set(name, new Set()).get(name))?.add(el);
    } catch {
      // a selector this browser can't test
    }
  return [...byName].map(([name, els]) => ({ id: `broken|css|${name}`, level: 'broken', prop: 'token', value: '', to: name.replace(/^--/, ''), els: [...els].slice(0, 60) }));
};

// with no system: a rare value close to a common one is a slip
const houseIssues = (used: Used[], root: Element): Found[] => {
  const common = commonValues(used);
  if (!common.length) return [];
  const usesOf = new Map(common.map((c) => [`${c.kind}|${c.name}`, c.uses]));
  return scanScreen({ source: 'house', from: '', themes: [], tokens: common }, root, null)
    .filter((f) => f.level === 'near')
    .flatMap((f) => {
      const kind = KIND_OF[f.prop];
      const uses = usesOf.get(`${kind}|${f.token}`) ?? 0;
      return uses && f.els.length <= uses * RARE_SHARE ? [{ ...f, common: uses }] : [];
    });
};
const KIND_OF: Record<string, string> = { icon: 'colour', text: 'colour', background: 'colour', border: 'colour', padding: 'space', margin: 'space', gap: 'space', radius: 'radius', fontSize: 'fontSize', lineHeight: 'lineHeight', fontWeight: 'fontWeight', fontFamily: 'fontFamily' };

// the part of a component on the screen: its first visible element
const elementOf = (f: Fiber): Element | null => {
  for (let c: Fiber | null | undefined = f; c; c = c.child) if (c.stateNode instanceof Element) return c.stateNode;
  return null;
};
const shortFile = (file: string) => file.split('/').slice(-2).join('/');
// looks like a card, an info box or a button: words inside, rounded, with its own background, border or shadow
const isDrawn = (el: Element): 'button' | 'box' | null => {
  const s = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  if (!el.textContent?.trim() || r.height < 32 || r.width < 80 || parseFloat(s.borderTopLeftRadius) < 4) return null;
  if (r.width >= innerWidth * 0.95 && r.height >= innerHeight * 0.8) return null;
  const filled = !/^(transparent|rgba\(.*, 0\))$/.test(s.backgroundColor);
  if (!filled && parseFloat(s.borderTopWidth) < 1 && s.boxShadow === 'none') return null;
  return el.matches('button, [role=button], a[href]') ? 'button' : 'box';
};
// copies of the system's components, and its components with a changed look (React, when the project hands over its system)
const componentIssues = (root: Element): Found[] => {
  if (typeof story.components !== 'function') return [];
  const first = [...root.querySelectorAll('*')].map(fiberOf).find(Boolean) as Fiber | undefined;
  let top = first;
  while (top?.return) top = top.return as Fiber;
  const now = (top?.stateNode as { current?: Fiber } | null)?.current ?? top;
  if (!now) return [];
  const groups = new Map<string, Found>();
  for (const h of componentHits(now, systemOf(story.components()))) {
    const el = elementOf(h.fiber);
    const r = el?.getBoundingClientRect();
    if (!el || !r?.width || !r.height || el.closest(KIT_PARTS)) continue;
    const drawn = h.prop === 'drawn' ? isDrawn(el) : null;
    if (h.prop === 'drawn' && !drawn) continue;
    // a page's own background is the screen's, not a changed component
    if (h.prop === 'look' && r.width >= innerWidth * 0.95 && r.height >= innerHeight * 0.8) continue;
    const value = drawn ?? h.name;
    const id = `off|${h.prop}|${value}|${h.file}|${h.what}`;
    const g = groups.get(id) ?? { id, level: 'off', prop: h.prop, value, token: shortFile(h.file), tokenValue: h.what, els: [] };
    if (!g.els.includes(el)) g.els.push(el);
    groups.set(id, g);
  }
  return [...groups.values()];
};

const send = () => {
  if (!open) return;
  const r = readSystem(story.tokens);
  const root = document.getElementById('storybook-root') ?? document.body;
  found = ordered([
    ...componentIssues(root),
    ...iconIssues(r, root),
    ...(r.source === 'house'
      ? houseIssues(r.used ?? [], root)
      : [...scanScreen(r, root, r.source === 'css' ? readRules() : null), ...stateIssues(r, root, r.source === 'css'), ...brokenIssues(root)])
  ]);
  const issues: Issue[] = found.map(({ els: _els, ...i }) => i);
  const summary: Summary = { storyId: story.id, source: r.source, from: r.from, issues, ...(r.note ? { note: r.note } : {}) };
  addons.getChannel().emit(EVT_SYSTEM, summary);
  drawMarks();
};

// the screen changes without a render (a menu opens, Mode switches the theme): scan again a moment later
let timer: ReturnType<typeof setTimeout> | undefined;
const later = (ms = 400) => {
  clearTimeout(timer);
  timer = setTimeout(send, ms);
};
// only the story's own area and the page's theme switches: the kit's marks (on the body) never wake it
const watcher = new MutationObserver(() => open && later());
const watch = (on: boolean) => {
  watcher.disconnect();
  if (!on) return;
  const root = document.getElementById('storybook-root');
  if (root) watcher.observe(root, { attributes: true, attributeFilter: ['class', 'style'], subtree: true, childList: true, characterData: true });
  for (const el of [document.documentElement, document.body]) watcher.observe(el, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-mode', 'data-kit-mode'] });
};
addEventListener('resize', () => open && drawMarks());
addEventListener('scroll', () => open && drawMarks(), true);

// the channel may not be there yet when this file loads: listened to from the first render
let listening = false;
const listen = () => {
  if (listening) return;
  try {
    const channel = addons.getChannel();
    channel.on(EVT_OPEN, () => {
      open = true;
      watch(true);
      requestAnimationFrame(send);
    });
    channel.on(EVT_CLOSE, () => {
      open = false;
      watch(false);
      clearMarks();
    });
    channel.on(EVT_SHOW, (s: Show) => {
      show = { outline: Boolean(s?.outline), pick: s?.pick ?? null };
      drawMarks();
    });
    // after a render the screen is drawn; fonts and late styles get a moment more
    channel.on(STORY_RENDERED, () => open && later(300));
    addIssueCheck(
      () =>
        new Promise((done) => {
          channel.once(EVT_SYSTEM, (s: Summary) => done(s.issues.map((i) => W.levels[i.level])));
          channel.emit(EVT_OPEN);
        })
    );
    listening = true;
  } catch {
    // not yet
  }
};
listen();

export const decorators = [
  (fn: () => unknown, ctx: { id: string; parameters?: { designKit?: Given } }) => {
    listen();
    story = { id: ctx.id, tokens: ctx.parameters?.designKit?.tokens, components: ctx.parameters?.designKit?.components };
    return fn();
  }
];
