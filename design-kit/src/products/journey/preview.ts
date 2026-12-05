// Journeys, preview side: Click-through. With it on, a tap on a button or link opens the screen the journey map's line
// (read from the code) leads to; a link or the app's own navigation opens the story of that address. With it off, a tap
// that would lead to another screen says how to turn it on. Never on maps or on stories that play themselves.
// Plain DOM, so it works whatever framework draws the stories. Added only when Journeys is on.
import { addons } from 'storybook/preview-api';
import { SELECT_STORY } from 'storybook/internal/core-events';
import { KIT } from '../../kit-ui/colours.ts';
import { lum, parseRgba } from '../../kit-ui/contrast.ts';
import { clickData, linkFor, routeFor, type ClickData, type ModelLike } from './click/match.ts';
import { EVT_CLICK_ASK, EVT_CLICK_DATA, EVT_CLICK_TRAIL, G_CLICK, PUBLISHED_DIR, type Published } from './shared.ts';
import { SCREEN_FONT } from '../../kit-ui/font.ts';

const NOWHERE = "This doesn't lead to another screen yet.";
const FIRST = 'This is the first screen.';
const TURN_ON = 'Turn on Click-through to navigate.';
// what a person taps that normally leads somewhere
const TAPPABLE = 'a[href], button, [role="button"], [role="link"], [role="tab"], [role="menuitem"], summary';
const C = KIT.click;

// the screen on its own (isolation, Screen only, an embed): no Storybook around it to switch screens or answer for its
// lines. Click-through is then always on (there is no toolbar), reads the lines from a published Storybook's saved map,
// and opens each next screen's own page.
const ALONE = (() => {
  try {
    return window.parent === window || !window.parent.document.getElementById('storybook-preview-iframe');
  } catch {
    return true;
  }
})();
const PUBLISHED = (globalThis as { CONFIG_TYPE?: string }).CONFIG_TYPE === 'PRODUCTION';
let savedModel: Promise<ModelLike | undefined> | undefined;
const modelAlone = () =>
  (savedModel ??= fetch(`${PUBLISHED_DIR}/journeys.json`)
    .then((r) => (r.ok ? (r.json() as Promise<Published>) : undefined))
    .then((p) => (p?.result.ok ? (p.result.model as unknown as ModelLike) : undefined))
    .catch(() => undefined));
const pageOf = (id: string) => {
  const u = new URL(location.href);
  u.searchParams.set('id', id);
  u.searchParams.set('viewMode', 'story');
  return u.toString();
};
const historyBack = () => (ALONE ? window.history : window.parent.history).back();

const channel = () => {
  try {
    return addons.getChannel();
  } catch {
    return undefined;
  }
};

// ---- the note next to what was tapped ----
// the canvas may be zoomed out: sizes are divided by the zoom, so the note reads at 14 px on screen
const canvasScale = () => {
  const frame = window.frameElement as HTMLElement | null;
  const w = frame?.getBoundingClientRect().width;
  return frame && w && frame.offsetWidth ? Math.min(1, Math.max(0.2, w / frame.offsetWidth)) : 1;
};
// dark screen behind: the first painted background up the tree decides (light when none)
const isDark = (from: Element) => {
  for (let e: Element | null = from; e; e = e.parentElement) {
    const c = parseRgba(getComputedStyle(e).backgroundColor);
    if (c && c[3] > 0) return lum([c[0], c[1], c[2]]) < 0.4;
  }
  return false;
};
const toast = (text: string, near: Element | null) => {
  document.getElementById('kit-click-toast')?.remove();
  const el = document.createElement('div');
  el.id = 'kit-click-toast';
  el.setAttribute('role', 'status');
  el.textContent = text;
  const dark = isDark(near ?? document.body);
  const u = (n: number) => `${n / canvasScale()}px`;
  el.style.cssText = `position:fixed;left:0;top:0;z-index:2147483647;box-sizing:border-box;max-width:${innerWidth - 16}px;padding:${u(8)} ${u(14)};border-radius:${u(8)};background:${dark ? C.toastLight : C.toastDark};color:${dark ? C.toastDark : C.toastLight};font:${u(14)}/${u(20)} ${SCREEN_FONT};box-shadow:0 ${u(2)} ${u(8)} ${C.shadow};pointer-events:none`;
  document.body.append(el);
  // over what was tapped (never covering a tab bar under the finger), under it only when there is no room
  const at = near?.isConnected ? near.getBoundingClientRect() : null;
  const box = el.getBoundingClientRect();
  const gap = 8 / canvasScale();
  let left = (innerWidth - box.width) / 2;
  let top = 56 / canvasScale();
  if (at && (at.width || at.height)) {
    left = at.left + at.width / 2 - box.width / 2;
    top = at.top - gap - box.height >= 8 ? at.top - gap - box.height : at.bottom + gap + box.height <= innerHeight - 8 ? at.bottom + gap : Math.max(8, at.top - gap - box.height);
  }
  el.style.left = `${Math.max(8, Math.min(left, innerWidth - box.width - 8))}px`;
  el.style.top = `${Math.max(8, Math.min(top, innerHeight - box.height - 8))}px`;
  // long enough to read a short line, short enough not to cover the next tap
  setTimeout(() => el.remove(), 2600);
};

// ---- the way back: the screens the person tapped through ----
const trail: string[] = [];
let pending: { from: string; to: string } | undefined;

// ---- one screen at a time ----
let story = '';
let on = false;
let data: ClickData | undefined;
let lastTap: Element | null = null;
let gesture = 0;
let led = false;

const open = (to: string) => {
  led = true;
  if (to === story) return;
  if (ALONE) return void location.assign(pageOf(to));
  // the screen we came from is the way back, not a new step
  if (trail.at(-1) === to) historyBack();
  else {
    pending = { from: story, to };
    channel()?.emit(SELECT_STORY, { storyId: to });
  }
};
const back = () => {
  led = true;
  // on its own each screen is a page: the browser's own history is the trail
  if (ALONE ? document.referrer.startsWith(location.origin) && history.length > 1 : trail.length) historyBack();
  else toast(FIRST, lastTap);
};
const address = (href: string) => {
  try {
    const u = new URL(href, location.href);
    // '#' and the like stay on this page: no address of the app
    return u.origin === location.origin && u.pathname !== location.pathname ? decodeURI(u.pathname) : undefined;
  } catch {
    return undefined;
  }
};
// the app's own navigation to an address: true when Click-through took it (the app must not navigate itself)
const goTo = (href: string): boolean => {
  const a = address(href);
  if (a === undefined || !data) return false;
  const to = routeFor(data.routes, a);
  if (!to) return false;
  open(to);
  return true;
};
const wordsOf = (el: Element) => (el.getAttribute('aria-label') ?? (el as HTMLElement).innerText ?? el.textContent ?? '').trim();

const testIdOf = (el: Element) => el.closest('[data-testid]')?.getAttribute('data-testid') ?? '';

const onTap = (e: MouseEvent) => {
  const tapped = (e.target as Element | null)?.closest?.(TAPPABLE) ?? null;
  lastTap = (e.target as Element | null) ?? null;
  gesture = Date.now();
  if (!tapped || !data) return;
  const link = linkFor(data.links, wordsOf(tapped)) ?? linkFor(data.links, testIdOf(tapped));
  const href = tapped.closest('a[href]')?.getAttribute('href') ?? '';
  const leads = Boolean(link || (href && address(href) !== undefined && routeFor(data.routes, address(href)!)));
  if (!on) {
    // off: a tap that would lead to another screen stays put and says how to turn it on
    if (leads) {
      e.preventDefault();
      e.stopPropagation();
      toast(TURN_ON, tapped);
    }
    return;
  }
  if (link) {
    e.preventDefault();
    e.stopPropagation();
    if (link.to === 'back') back();
    else open(link.to);
    return;
  }
  const a = tapped.closest('a[href]') as HTMLAnchorElement | null;
  if (a && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && (!a.target || a.target === '_self') && goTo(href)) {
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  // a story on no journey: a tap does what the app does
  if (!data.known) return;
  // a tap on a way forward that goes nowhere: if the app does not move on within a moment, say so
  led = false;
  setTimeout(() => {
    if (!led && !pending) toast(NOWHERE, tapped);
  }, 120);
};

// a plain link to an address of the app, when the app does not take the tap itself: followed, it would replace the whole Storybook
let live = false;
const stay = (e: MouseEvent) => {
  const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!live || !a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (a.hasAttribute('download') || (a.target && a.target !== '_self') || address(a.getAttribute('href') ?? '') === undefined) return;
  // a page of Storybook, or a file
  if (/[?&](path|id)=/.test(a.search) || /\.\w+$/.test(a.pathname)) return;
  e.preventDefault();
  toast(NOWHERE, a);
};

// history calls right after a tap are the person's own navigation (not the app's start-up redirects)
const h = window.history;
const original = { push: h.pushState, replace: h.replaceState, go: h.go, back: h.back };
const recent = () => Date.now() - gesture < 1000;
const take = (url: unknown) => on && recent() && url != null && goTo(String(url));
const leave = (n: number) => {
  if (!on || n >= 0 || !recent()) return false;
  back();
  return true;
};
let patched = false;
const patch = () => {
  if (patched) return;
  patched = true;
  h.pushState = function (this: History, ...a: Parameters<History['pushState']>) {
    if (!take(a[2])) original.push.apply(this, a);
  };
  h.replaceState = function (this: History, ...a: Parameters<History['replaceState']>) {
    if (!take(a[2])) original.replace.apply(this, a);
  };
  h.go = function (this: History, n?: number) {
    if (!leave(n ?? 0)) original.go.call(this, n);
  };
  h.back = function (this: History) {
    if (!leave(-1)) original.back.call(this);
  };
};

let listening = false;
const listen = () => {
  if (listening) return;
  const ch = channel();
  if (!ch) return;
  listening = true;
  ch.on(EVT_CLICK_DATA, (d: ClickData) => {
    if (d?.story === story) data = d;
  });
  document.addEventListener('click', onTap, true);
  window.addEventListener('click', stay);
  patch();
};

type Context = { id: string; viewMode?: string; tags?: string[]; globals?: Record<string, unknown>; playFunction?: unknown };
export const decorators = [
  (storyFn: () => unknown, ctx: Context) => {
    const active = ctx.viewMode === 'story' && !ctx.tags?.includes('kind:map') && !ctx.playFunction;
    on = active && (ALONE || ctx.globals?.[G_CLICK] === 'on');
    live = active;
    if (ctx.id !== story) {
      // trail: a tap adds where it came from; arriving on the previous screen removes it; anything else starts again
      if (pending?.to === ctx.id) trail.push(pending.from);
      else if (trail.at(-1) === ctx.id) trail.pop();
      else trail.length = 0;
      pending = undefined;
      story = ctx.id;
      data = undefined;
      if (active) {
        listen();
        const id = ctx.id;
        if (ALONE && PUBLISHED) void modelAlone().then((m) => m && story === id && (data = clickData(m, id)));
        else channel()?.emit(EVT_CLICK_ASK, id);
      }
    }
    channel()?.emit(EVT_CLICK_TRAIL, on ? trail.length : 0);
    return storyFn();
  }
];

// Storybook ignores a setting it was not told about: declared here, off by default
export const initialGlobals = { [G_CLICK]: 'off' };
