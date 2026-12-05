// Screen sizes, preview side (plain DOM, any framework). It declares the settings (Storybook drops undeclared globals), takes the
// padded layout's padding away, keeps the page's own background (Storybook's Background button colours the canvas) and hides the scroll bar while a size is on, and tells the manager three things: the widths the
// story's CSS switches at, the page's height (Full length), and zoom gestures made over the page.
import { addons } from 'storybook/preview-api';
import { PREVIEW_BACKGROUND, PREVIEW_PADDED } from './adapter.ts';
import { G_SIZE, G_THREE, INITIAL_GLOBALS, isSized, layoutOf, readState, sizeIsOn } from './device.ts';
import { EVT_CAN_PAN, EVT_CSS_WIDTHS, EVT_PAGE_EDGES, EVT_PAGE_HEIGHT, EVT_ZOOM } from './events.ts';
import { isTyping, usesSpace, wheelFactor, zoomKey, type ZoomAction } from './zoom.ts';
import { atRest, onlyStorybookOwn, widthsInMedia } from './options.ts';
import { pageConfig } from './settings.ts';
import { pageSheets } from '../../kit-ui/sheets.ts';
import { colourOf, hexOf } from '../../design-system/tokens.ts';

export const initialGlobals = { ...INITIAL_GLOBALS, [G_SIZE]: pageConfig().start };

const TAG_ATTR = 'data-kit-screen-sizes';
// While a size is on: no padding (the page is already the device's size), and the page's scroll bar hidden like on a phone,
// a thin one only while the pointer is over the page. Widths for media queries are the same either way.
const CSS = `${PREVIEW_PADDED} { padding: 0 !important; }
html { scrollbar-width: none; }
html::-webkit-scrollbar { display: none; }
html:hover { scrollbar-width: thin; }`;

const apply = (globals: Record<string, unknown> | undefined) => {
  // A size, or one of 3 sizes' frames.
  const on = sizeIsOn(globals?.[G_SIZE]) || globals?.[G_THREE] === 'frame';
  const tag = document.querySelector(`style[${TAG_ATTR}]`);
  if (on && !tag) {
    const style = document.createElement('style');
    style.setAttribute(TAG_ATTR, '');
    style.textContent = CSS;
    document.head.append(style);
  } else if (!on && tag) tag.remove();
  keepBackground(on);
};

// A page with a background in its code keeps it; one without takes the picked colour.
const paints = (el: Element) => {
  const s = getComputedStyle(el);
  return s.backgroundImage !== 'none' || !/^(transparent|rgba\(.*, 0\))$/.test(s.backgroundColor);
};
const keepBackground = (on: boolean) => {
  const picked = document.querySelector<HTMLStyleElement>(PREVIEW_BACKGROUND);
  if (!picked) return;
  picked.media = 'not all';
  if (!on || ![document.documentElement, document.body].some(paints)) picked.media = '';
};
// Storybook adds its style after the story has drawn.
new MutationObserver(() => apply(docs ? undefined : lastGlobals)).observe(document.head, { childList: true });

// The media conditions that style something in the story now, nested ones too. A sheet from another site cannot be read: it is
// skipped. Styles of the story before this one stay in the page (CSS-in-JS), and a whole utility sheet holds widths no screen uses:
// neither counts. Storybook's own preview page is skipped, and so is what a project draws round its stories (`data-kit-around`).
const selectorsIn = (rules: CSSRuleList): string[] =>
  Array.from(rules).flatMap((r) => (r instanceof CSSStyleRule ? [r.selectorText] : (r as CSSGroupingRule).cssRules ? selectorsIn((r as CSSGroupingRule).cssRules) : []));
const inUse = (selector: string): boolean => {
  try {
    return Array.from(document.querySelectorAll(atRest(selector))).some((el) => !el.closest('[data-kit-around]'));
  } catch {
    return true; // a selector that cannot be asked for counts
  }
};
const mediaTexts = (): string[] => {
  const out = new Set<string>();
  const walk = (rules: CSSRuleList | undefined, parent = '') => {
    if (!rules) return;
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSMediaRule) {
        const text = rule.conditionText ?? rule.media.mediaText;
        const selectors = /width/.test(text) && !out.has(text) ? selectorsIn(rule.cssRules) : [];
        // a media rule nested in a style rule has no selector of its own: it styles what its parent does
        if (!onlyStorybookOwn(selectors) && (selectors.length ? selectors.some(inUse) : parent && /width/.test(text) && inUse(parent))) out.add(text);
      }
      const inner = (rule as CSSGroupingRule).cssRules;
      if (inner?.length) walk(inner, rule instanceof CSSStyleRule ? rule.selectorText : parent);
    }
  };
  for (const sheet of pageSheets()) walk(sheet.cssRules);
  return [...out];
};

// The colour seen at a spot near the page's edge: every see-through layer over the first solid one (white when there is none).
const colourAt = (y: number): string => {
  let out: [number, number, number] = [0, 0, 0];
  let left = 1;
  const add = (c: readonly number[], a: number) => {
    out = out.map((v, i) => v + (c[i] ?? 0) * a * left) as typeof out;
    left *= 1 - a;
  };
  for (const el of document.elementsFromPoint(4, y)) {
    const c = colourOf(getComputedStyle(el).backgroundColor);
    if (c) add(c, c[3]);
    if (left < 0.01) break;
  }
  add([255, 255, 255], 1);
  return hexOf([...out, 1]);
};

type Context = { globals: Record<string, unknown>; viewMode?: string };

// Docs pages never get the change: only a story does. The last globals seen are kept for when a story shows again.
let docs = false;
let lastGlobals: Record<string, unknown> | undefined;

// A decorator with no framework in it: it reads the settings and returns the story untouched.
export const decorators = [
  (story: () => unknown, context: Context) => {
    docs = context.viewMode === 'docs';
    lastGlobals = context.globals;
    apply(docs ? undefined : context.globals);
    return story();
  }
];

try {
  const channel = addons.getChannel();
  const UNSENT = 'unsent';
  let sentWidths = UNSENT;
  // The story's CSS is in the page once it has drawn; a style added a moment later (CSS-in-JS) is caught by a second look.
  const tellWidths = () => {
    const widths = widthsInMedia(mediaTexts());
    const text = widths.join(',');
    if (text === sentWidths) return;
    sentWidths = text;
    channel.emit(EVT_CSS_WIDTHS, widths);
  };
  // Zoom from inside the page, only while a size is on a story (else the page keeps every key and the browser's own zoom).
  const sized = () => !docs && sizeIsOn(lastGlobals?.[G_SIZE]);
  const send = (a: ZoomAction) => channel.emit(EVT_ZOOM, a);
  window.addEventListener(
    'wheel',
    (e) => {
      if (!sized()) return;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        send({ kind: 'zoom', factor: wheelFactor(e), x: e.clientX, y: e.clientY });
        return;
      }
      // A page that cannot scroll itself (Full length: it is all shown): the wheel moves the canvas instead.
      const el = document.scrollingElement ?? document.documentElement;
      if (el.scrollHeight <= el.clientHeight + 1) send({ kind: 'pan', dx: e.deltaX, dy: e.deltaY });
    },
    { passive: false, capture: true }
  );
  // Space and drags are only taken while the manager says the canvas can move (zoomed in, or a long page); never stuck: they let
  // go when Space comes up, the page loses focus, or a move comes with no button held.
  let canPan = false;
  let space = false;
  let drag: { x: number; y: number } | undefined;
  const letGo = () => {
    if (space) send({ kind: 'space', on: false });
    space = false;
    drag = undefined;
  };
  channel.on(EVT_CAN_PAN, (on: boolean) => {
    canPan = Boolean(on);
    if (!canPan) letGo();
  });
  window.addEventListener('keydown', (e) => {
    // inside a web component the event only names the component
    const at = e.composedPath()[0] ?? null;
    if (!sized() || isTyping(at)) return;
    const k = zoomKey(e);
    if (k) {
      e.preventDefault();
      send({ kind: k });
    } else if (e.code === 'Space' && canPan && !e.repeat && !usesSpace(at) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault(); // the page does not scroll under a Space held to move the canvas
      space = true;
      send({ kind: 'space', on: true });
    }
  });
  window.addEventListener('keyup', (e) => e.code === 'Space' && letGo());
  window.addEventListener('blur', letGo);
  window.addEventListener(
    'mousedown',
    (e) => {
      if (!sized() || !canPan || !(e.button === 1 || (space && e.button === 0))) return;
      e.preventDefault();
      drag = { x: e.screenX, y: e.screenY };
    },
    true
  );
  window.addEventListener('mousemove', (e) => {
    if (!drag) return;
    if (e.buttons === 0) return void (drag = undefined); // released outside the page
    send({ kind: 'pan', dx: drag.x - e.screenX, dy: drag.y - e.screenY });
    drag = { x: e.screenX, y: e.screenY };
  });
  window.addEventListener('mouseup', () => (drag = undefined));

  // Full length: the page's own height, sent when it changes (a story drawn, content added, a font loaded).
  let sentHeight = -1;
  // Measured at the device's own height: in the stretched frame a part as tall as the window (100vh) grows with each measure.
  const pageHeight = () => {
    const state = readState(lastGlobals);
    const own = isSized(state) ? layoutOf(state).screen.h : 0;
    const frame = window.frameElement as HTMLElement | null;
    if (!own || !frame || window.innerHeight <= own) return document.documentElement.scrollHeight;
    const was = frame.getAttribute('style');
    frame.style.setProperty('height', `${own}px`, 'important');
    const h = document.documentElement.scrollHeight;
    if (was === null) frame.removeAttribute('style');
    else frame.setAttribute('style', was);
    return h;
  };
  const tellHeight = () => {
    if (docs || !sizeIsOn(lastGlobals?.[G_SIZE])) return;
    const h = Math.ceil(pageHeight());
    if (h === sentHeight) return;
    sentHeight = h;
    channel.emit(EVT_PAGE_HEIGHT, h);
  };
  try {
    const watch = new ResizeObserver(() => tellHeight());
    watch.observe(document.documentElement);
    if (document.body) watch.observe(document.body);
  } catch {
    // no ResizeObserver: the story render still reports it
  }

  // The page's colours at its edges, sent when they change (a story drawn, the theme switched, a dialog opened, a scroll).
  let sentEdges = '';
  let edgesTimer = 0;
  const tellEdges = () => {
    if (docs || !sizeIsOn(lastGlobals?.[G_SIZE])) return;
    const edges = { top: colourAt(1), bottom: colourAt(window.innerHeight - 2) };
    if (JSON.stringify(edges) === sentEdges) return;
    sentEdges = JSON.stringify(edges);
    channel.emit(EVT_PAGE_EDGES, edges);
  };
  const edgesLater = () => {
    window.clearTimeout(edgesTimer);
    edgesTimer = window.setTimeout(tellEdges, 150);
  };
  new MutationObserver(edgesLater).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-kit-mode'] });
  window.addEventListener('scroll', edgesLater, { passive: true, capture: true });
  window.addEventListener('resize', edgesLater);
  document.addEventListener('transitionend', edgesLater);

  channel.on('globalsUpdated', (e: { globals?: Record<string, unknown> }) => {
    if (e?.globals) lastGlobals = e.globals;
    apply(docs ? undefined : lastGlobals);
  });
  // A docs page (the MDX-only kind has no decorator run) must not keep the story's change.
  channel.on('docsRendered', () => ((docs = true), apply(undefined)));
  channel.on('storyRendered', () => {
    docs = false;
    apply(lastGlobals);
    sentWidths = UNSENT; // a manager that opened later still hears it, and a story with none clears the last one's
    tellWidths();
    window.setTimeout(tellWidths, 500);
    sentEdges = '';
    edgesLater();
    sentHeight = -1;
    tellHeight();
    window.setTimeout(tellHeight, 300);
  });
} catch {
  // No channel: the decorator still does the job at each render.
}
