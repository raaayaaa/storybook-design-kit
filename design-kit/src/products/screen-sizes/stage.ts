// The stage: in the manager, sizes Storybook's canvas box to the device's screen and draws the device round it, or draws the 3 sizes
// board. Where things go is camera.ts, the marks and grips overlay.ts, the board board.ts; this file ties them together.
//
// Why not Storybook's own Viewport (checked on 10.6): it clamps the box to the canvas height, has no fit-to-canvas and cannot carry a
// frame round the box. So while a size is on the kit sizes the box itself (CSS on marks it puts on the elements); the iframe is never
// moved or reloaded.
import { findParts, findWrapper, MARK, SELECTORS, type Parts } from './adapter.ts';
import { buildBoard } from './board.ts';
import { onTopRoom, topRoom } from '../../kit-ui/room.ts';
import { FIT, fitScale, MARGIN, place, zoomAround, type Placed, type Size, type View } from './camera.ts';
import { isSized, layoutOf, screenCorners, type Layout, type Sized, type State } from './device.ts';
import { frameHtml, type FrameLook } from './frame.ts';
import { createOverlay, type OverlayLook } from './overlay.ts';
import { boardOf, type Board } from './three.ts';
import { wheelFactor } from './zoom.ts';
import { CORNER } from '../../kit-ui/sizes';

type StageLook = FrameLook & OverlayLook & { canvas: string; dot: string; focus: string };
export type StageInput = {
  state: State;
  look: StageLook;
  /** A story is shown (not docs). */
  active: boolean;
  story: string;
  /** Breakpoints (page widths) marked over the screen. */
  marks: readonly number[];
  /** The page's own height, for Full length (0: not known yet). */
  pageHeight: number;
  /** 3 sizes: the three states and what each frame's address carries; null when off. */
  three: { states: Sized[]; globals: string; args: string } | null;
  /** The whole state a custom size of w x h would have. */
  stateFor: (w: number, h: number) => State;
  /** Apply a custom size (a drag or a grip key). */
  commit: (w: number, h: number) => void;
};
type StageReport = { note: string | undefined; scale: number; live: Size | null; zoomed: boolean; canPan: boolean };

const SIZED = 'kit-sizes-on';
const SPACE = 'kit-sizes-space';
const STYLE_ID = 'design-kit-screen-sizes-css';
// Room above the drawing for the breakpoint numbers.
const MARK_ROOM = 30;
const OWN = `[${MARK.stage}], [${MARK.overlay}], [${MARK.board}]`;
const PROPS = ['--kit-sizes-canvas', '--kit-sizes-dot', '--kit-sizes-focus', '--kit-sizes-x', '--kit-sizes-y', '--kit-sizes-w', '--kit-sizes-h', '--kit-sizes-s', '--kit-sizes-round'];
const CSS = `
html.${SIZED} [${MARK.area}] { position: relative !important; display: block !important; overflow: hidden !important; padding: 0 !important; background: radial-gradient(var(--kit-sizes-dot) 1px, transparent 1px) 0 0 / 24px 24px var(--kit-sizes-canvas) !important; }
html.${SIZED} [${MARK.area}] > :not([${MARK.box}], ${OWN}) { display: none !important; }
html.${SIZED} [${MARK.box}] { position: absolute !important; left: var(--kit-sizes-x) !important; top: var(--kit-sizes-y) !important; width: var(--kit-sizes-w) !important; height: var(--kit-sizes-h) !important; max-width: none !important; max-height: none !important; margin: 0 !important; border: none !important; box-shadow: none !important; transform: scale(var(--kit-sizes-s)) !important; transform-origin: 0 0 !important; overflow: hidden !important; border-radius: var(--kit-sizes-round) !important; }
html.${SIZED} [${MARK.box}] :is(${SELECTORS.handles}) { display: none !important; }
html.${SIZED} [${MARK.area}] ${SELECTORS.iframe} { margin-top: 0 !important; height: 100% !important; }
[${MARK.stage}], [${MARK.board}] { position: absolute; left: 0; top: 0; transform-origin: 0 0; z-index: 2; }
[${MARK.stage}] { pointer-events: none; }
[${MARK.overlay}] { position: absolute; inset: 0; pointer-events: none; z-index: 3; }
[${MARK.overlay}] [data-grip] { position: absolute; pointer-events: auto; touch-action: none; }
[${MARK.overlay}] [data-grip] > span { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); border-radius: ${CORNER.small}px; }
[${MARK.overlay}] [data-grip]:focus-visible { outline: 2px solid var(--kit-sizes-focus); outline-offset: 1px; }
html.${SPACE} [${MARK.area}] { cursor: grab; }
`;

/** A layout whose screen runs on to the page's own height (Full length). */
const stretched = (l: Layout, h: number): Layout => ({ ...l, outer: { ...l.outer, h }, device: { ...l.device, h }, screen: { ...l.screen, h } });

/** What is drawn this time: a device, or the 3 sizes board. */
type Scene = { key: string; outer: Size; fitOuter: Size; top: number; draw: (parts: Found, at: Placed) => void };
type Found = Extract<Parts, { ok: true }>;

export const createStage = (report: (r: StageReport) => void) => {
  let input: StageInput | undefined;
  let parts: Found | undefined;
  let frameRequest = 0;
  let retries = 0;
  let retryTimer = 0;
  let lastReport = '';
  // The person's view, reset to Fit when the story or the size changes (viewKey).
  let view: View = FIT;
  let viewKey = '';
  let placed: (Placed & { outer: Size; top: number; fit: number }) | undefined;
  let scrollable = false;
  // A grip or the width bar being dragged: the size shown now, and where the drawing was when it started (it stays there).
  let live: Size | null = null;
  let frozen: Placed | null = null;
  let space = false;
  let device: { el: HTMLElement; html: string } | undefined;
  let board: { el: HTMLElement; key: string } | undefined;
  let watched: { area: HTMLElement; stop: () => void } | undefined;

  const overlay = createOverlay({
    stateFor: (w, h) => input?.stateFor(w, h),
    drag: (size) => {
      if (!frozen && placed) frozen = { s: placed.s, ox: placed.ox, oy: placed.oy };
      live = size;
      schedule();
    },
    drop: (size) => {
      if (size) return input?.commit(size.w, size.h); // live stays until the globals have it (update)
      live = frozen = null;
      schedule();
    },
    step: (size) => input?.commit(size.w, size.h)
  });

  const say = (r: StageReport) => {
    const key = JSON.stringify(r);
    if (key === lastReport) return;
    lastReport = key;
    report(r);
  };
  const sayOff = (note?: string) => say({ note, scale: 1, live: null, zoomed: false, canPan: false });

  const setSpace = (on: boolean) => {
    space = on;
    document.documentElement.classList.toggle(SPACE, on && (view.zoom !== null || scrollable));
  };

  const removeDevice = () => {
    device?.el.remove();
    device = undefined;
    overlay.remove();
  };
  const removeBoard = () => {
    board?.el.remove();
    board = undefined;
  };

  // Back to Storybook as it was: marks, variables, class, drawings and listeners all go.
  const clear = () => {
    watched?.stop();
    watched = undefined;
    window.clearTimeout(retryTimer);
    removeDevice();
    removeBoard();
    setSpace(false);
    document.documentElement.classList.remove(SIZED);
    document.querySelectorAll(`[${MARK.area}]`).forEach((n) => {
      n.removeAttribute(MARK.area);
      PROPS.forEach((p) => (n as HTMLElement).style.removeProperty(p));
    });
    document.querySelectorAll(`[${MARK.box}]`).forEach((n) => n.removeAttribute(MARK.box));
    placed = undefined;
    parts = undefined;
  };

  const ensureStyle = () => {
    let tag = document.getElementById(STYLE_ID);
    if (!tag) {
      tag = document.createElement('style');
      tag.id = STYLE_ID;
      document.head.append(tag);
    }
    if (tag.textContent !== CSS) tag.textContent = CSS;
  };

  // ---- the two scenes ----

  const deviceScene = (inp: StageInput): Scene | undefined => {
    // A drag shows its size at once, with everything that size brings (bars, keyboard).
    const state = live && inp.state.custom ? inp.stateFor(live.w, live.h) : inp.state;
    if (!isSized(state)) return undefined;
    const base = layoutOf(state);
    const long = !state.frame && state.fullLength && inp.pageHeight > base.screen.h;
    const layout = long ? stretched(base, inp.pageHeight) : base;
    return {
      key: `${inp.story}|${base.outer.w}x${base.outer.h}|${long}`,
      outer: layout.outer,
      // Fitted by the device's own size, so Full length keeps the scale of one screen.
      fitOuter: base.outer,
      top: inp.marks.length ? MARK_ROOM : 0,
      draw: (found, at) => {
        removeBoard();
        const set = (name: string, value: string) => found.area.style.setProperty(name, value);
        set('--kit-sizes-x', `${at.ox + layout.screen.x * at.s}px`);
        set('--kit-sizes-y', `${at.oy + layout.screen.y * at.s}px`);
        set('--kit-sizes-w', `${layout.screen.w}px`);
        set('--kit-sizes-h', `${layout.screen.h}px`);
        set('--kit-sizes-s', String(at.s));
        // The page keeps the device's rounded corners where it touches two of its edges.
        set('--kit-sizes-round', screenCorners(layout).map((r) => `${r}px`).join(' '));
        found.box.setAttribute(MARK.box, '');
        if (!device || device.el.parentElement !== found.area) {
          device?.el.remove();
          const el = document.createElement('div');
          el.setAttribute(MARK.stage, '');
          el.setAttribute('aria-hidden', 'true');
          found.area.append(el);
          device = { el, html: '' };
        }
        Object.assign(device.el.style, { left: `${at.ox}px`, top: `${at.oy}px`, width: `${layout.outer.w}px`, height: `${layout.outer.h}px`, transform: `scale(${at.s})` });
        const html = frameHtml(layout, inp.look);
        if (html !== device.html) device.el.innerHTML = device.html = html;
        overlay.draw(found.area, state, layout, at, inp.marks, inp.look);
      }
    };
  };

  const boardScene = (inp: StageInput, three: NonNullable<StageInput['three']>): Scene => {
    const plan: Board = boardOf(three.states);
    const outer = { w: plan.w, h: plan.h };
    return {
      key: `three|${inp.story}|${plan.w}x${plan.h}`,
      outer,
      fitOuter: outer,
      top: 0,
      draw: (found, at) => {
        removeDevice();
        found.box.removeAttribute(MARK.box); // the box hides with the rest of the area
        // The frames load the main preview's page; while it is still blank, Storybook's iframe.html.
        const src = found.iframe.getAttribute('src') ?? '';
        const from = { story: inp.story, globals: three.globals, args: three.args, previewSrc: /iframe\.html/.test(src) ? src : 'iframe.html' };
        const key = `${JSON.stringify(from)}|${JSON.stringify(plan.items.map((i) => [i.layout.outer, i.layout.screen]))}|${inp.look.dark}`;
        if (!board || board.key !== key || board.el.parentElement !== found.area) {
          board?.el.remove();
          board = { el: buildBoard(plan, from, inp.look), key };
          found.area.append(board.el);
        }
        Object.assign(board.el.style, { left: `${at.ox}px`, top: `${at.oy}px`, width: `${plan.w}px`, height: `${plan.h}px`, transform: `scale(${at.s})` });
      }
    };
  };

  // ---- drawing ----

  const render = () => {
    frameRequest = 0;
    if (!input || !input.active || (!input.three && !isSized(input.state))) {
      if (parts || document.documentElement.classList.contains(SIZED)) clear();
      live = frozen = null;
      view = FIT;
      return sayOff();
    }
    const found = findParts();
    if (!found.ok) {
      clear();
      sayOff(found.reason);
      // The canvas may not be there yet (a story is opening): look again a few times.
      if (retries++ < 20) retryTimer = window.setTimeout(schedule, 300);
      return;
    }
    retries = 0;
    if (parts && (parts.area !== found.area || parts.box !== found.box)) clear(); // Storybook built a new canvas
    parts = found;
    ensureStyle();
    const scene = input.three ? boardScene(input, input.three) : deviceScene(input);
    if (!scene) return;
    if (scene.key !== viewKey && !live) {
      viewKey = scene.key;
      view = FIT;
      setSpace(false);
    }
    const rect = found.area.getBoundingClientRect();
    const area = { w: rect.width, h: rect.height };
    const top = scene.top + topRoom();
    const fit = fitScale(scene.fitOuter, { w: area.w, h: area.h - top });
    const p = place(scene.outer, area, top, fit, view);
    view = p.view;
    scrollable = p.scrollRoom > 0;
    const at = frozen ?? p;
    placed = { s: at.s, ox: at.ox, oy: at.oy, outer: scene.outer, top, fit };
    found.area.setAttribute(MARK.area, '');
    found.area.style.setProperty('--kit-sizes-canvas', input.look.canvas);
    found.area.style.setProperty('--kit-sizes-dot', input.look.dot);
    found.area.style.setProperty('--kit-sizes-focus', input.look.focus);
    document.documentElement.classList.add(SIZED);
    scene.draw(found, at);
    watch(found.area);
    say({ note: undefined, scale: at.s, live, zoomed: view.zoom !== null, canPan: view.zoom !== null || scrollable });
  };

  const schedule = () => {
    if (!frameRequest) frameRequest = requestAnimationFrame(render);
  };

  onTopRoom(schedule);

  // ---- zoom and moving the view ----

  const zoomTo = (next: number, at?: { x: number; y: number }) => {
    if (!placed || !parts || live) return;
    const rect = parts.area.getBoundingClientRect();
    const point = at ? { x: at.x - rect.left, y: at.y - rect.top } : { x: rect.width / 2, y: rect.height / 2 };
    const r = zoomAround(placed, next, point, placed.outer, { w: rect.width, h: rect.height }, placed.top);
    view = r.view;
    // Placed at once, so the next wheel step in the same frame starts from here.
    placed = { ...placed, ...r.placed };
    schedule();
  };
  const zoomBy = (factor: number, x?: number, y?: number) => placed && zoomTo(placed.s * factor, x === undefined || y === undefined ? undefined : { x, y });
  const panBy = (dx: number, dy: number) => {
    if (view.zoom === null && !scrollable) return;
    view = { zoom: view.zoom, pan: { x: scrollable ? 0 : view.pan.x - dx, y: view.pan.y - dy } };
    schedule();
  };

  // While drawing: a resize or Storybook replacing the canvas draws again (never the kit's own drawing, or every draw would start the
  // next); on the canvas, Cmd/Ctrl + wheel or a pinch zooms, a plain wheel, Space + drag or the middle button moves the view.
  const watch = (area: HTMLElement) => {
    if (watched?.area === area) return;
    watched?.stop();
    const resize = new ResizeObserver(() => schedule());
    resize.observe(area);
    const own = (n: Node) => n instanceof Element && Boolean(n.closest(OWN));
    const mutations = new MutationObserver((records) => {
      if (records.some((r) => !own(r.target) && [...r.addedNodes, ...r.removedNodes].some((n) => !own(n)))) schedule();
    });
    const wrapper = findWrapper();
    if (wrapper) mutations.observe(wrapper, { childList: true, subtree: true });
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        zoomBy(wheelFactor(e), e.clientX, e.clientY);
      } else if (view.zoom !== null || scrollable) {
        e.preventDefault();
        panBy(e.deltaX, e.deltaY);
      }
    };
    let drag: { x: number; y: number } | undefined;
    const down = (e: MouseEvent) => {
      if (!(e.button === 1 || (space && e.button === 0)) || (view.zoom === null && !scrollable)) return;
      e.preventDefault();
      drag = { x: e.clientX, y: e.clientY };
    };
    const move = (e: MouseEvent) => {
      if (!drag) return;
      if (e.buttons === 0) return void (drag = undefined); // let go over the page
      panBy(drag.x - e.clientX, drag.y - e.clientY);
      drag = { x: e.clientX, y: e.clientY };
    };
    const up = () => (drag = undefined);
    area.addEventListener('wheel', wheel, { passive: false });
    area.addEventListener('mousedown', down);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    watched = {
      area,
      stop: () => {
        resize.disconnect();
        mutations.disconnect();
        area.removeEventListener('wheel', wheel);
        area.removeEventListener('mousedown', down);
        window.removeEventListener('mousemove', move);
        window.removeEventListener('mouseup', up);
      }
    };
  };

  return {
    update(next: StageInput) {
      input = next;
      // A dragged size stays until the globals have it (or the size is no longer custom).
      const p = next.state.preset;
      if (live && (!next.state.custom || (p && p.w === live.w && p.h === live.h))) live = frozen = null;
      retries = 0;
      schedule();
    },
    /** The panel's width bar while held: show this size now (null: back to the applied one). */
    preview(size: Size | null) {
      if (!input?.state.custom) return;
      if (size === null ? live === null : live?.w === size.w && live?.h === size.h) return;
      live = size;
      frozen = null;
      schedule();
    },
    zoomBy,
    panBy,
    fit() {
      view = FIT;
      setSpace(false);
      schedule();
    },
    actual() {
      if (!placed || !parts) return;
      if (Math.abs(placed.fit - 1) < 0.005) return this.fit();
      // At 100% the drawing's top stays in view.
      const free = parts.area.getBoundingClientRect().height - placed.top - placed.outer.h;
      view = { zoom: 1, pan: { x: 0, y: free < 0 ? -free / 2 + MARGIN : 0 } };
      schedule();
    },
    /** A point in the page's own px (from the preview) as a manager window point. */
    fromPage(x: number, y: number): { x: number; y: number } | undefined {
      const f = parts?.iframe.getBoundingClientRect();
      return f && placed ? { x: f.left + x * placed.s, y: f.top + y * placed.s } : undefined;
    },
    setSpace,
    destroy() {
      if (frameRequest) cancelAnimationFrame(frameRequest);
      frameRequest = 0;
      input = undefined;
      clear();
    }
  };
};
