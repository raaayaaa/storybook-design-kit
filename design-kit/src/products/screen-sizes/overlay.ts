// Over the canvas, above the drawing: the breakpoint marks over the screen's top edge, and at a custom size the grips on its right and
// bottom edge. Plain DOM in the manager.
import { MARK } from './adapter.ts';
import type { Placed } from './camera.ts';
import { clampCustom, CUSTOM_MAX, CUSTOM_MIN, isSized, layoutOf, SNAP_PX, snapWidth, type Layout, type State } from './device.ts';
import { TEXT } from '../../kit-ui/sizes';
import { SCREEN_FONT } from '../../kit-ui/font';

export type OverlayLook = { ink: string; grip: string };
type Size = { w: number; h: number };

/** What the overlay asks of the stage while a grip is used. */
type OverlayHooks = {
  /** The whole state a custom size would have (its bars decide where the page's edge is). */
  stateFor: (w: number, h: number) => State | undefined;
  /** A drag moved: draw this size now. */
  drag: (size: Size) => void;
  /** The drag ended: apply this size (null: nothing changed, go back). */
  drop: (size: Size | null) => void;
  /** A grip's arrow key: apply this size at once. */
  step: (size: Size) => void;
};

const el = (tag: string, css: string, parent: HTMLElement) => {
  const e = document.createElement(tag);
  e.style.cssText = css;
  parent.append(e);
  return e;
};

export const createOverlay = (hooks: OverlayHooks) => {
  let root: HTMLElement | undefined;
  let grips: { w: HTMLElement; h: HTMLElement } | undefined;
  let marksDrawn = '';
  // What the last draw showed, for a grip that is taken.
  let shown: { state: State; at: Placed; marks: readonly number[] } | undefined;

  // The page is this much narrower than the device at a custom size (3 buttons on a side).
  const insetFor = (w: number, h: number): number => {
    const st = hooks.stateFor(w, h);
    if (!st || !isSized(st)) return 0;
    const l = layoutOf(st);
    return l.device.w - l.screen.w;
  };

  const drag = (ev: PointerEvent, grip: HTMLElement, axis: 'w' | 'h') => {
    const now = shown;
    if (!now || !isSized(now.state)) return;
    ev.preventDefault();
    grip.setPointerCapture(ev.pointerId);
    grip.focus();
    const start = { w: now.state.preset.w, h: now.state.preset.h };
    const { s } = now.at;
    const x0 = ev.clientX;
    const y0 = ev.clientY;
    let last: Size | null = null;
    const move = (e: PointerEvent) => {
      const w = axis === 'w' ? clampCustom(start.w + (e.clientX - x0) / s) : start.w;
      const h = axis === 'h' ? clampCustom(start.h + (e.clientY - y0) / s) : start.h;
      // The right edge sticks to a breakpoint, by the bars of the size it lands on.
      const size = { w: axis === 'w' ? snapWidth(w, now.marks, insetFor(w, h), SNAP_PX / s) : w, h };
      if (last && last.w === size.w && last.h === size.h) return;
      last = size;
      hooks.drag(size);
    };
    const end = (apply: boolean) => () => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', up);
      grip.removeEventListener('pointercancel', cancel);
      hooks.drop(apply && last && (last.w !== start.w || last.h !== start.h) ? last : null);
    };
    const up = end(true);
    const cancel = end(false);
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', cancel);
  };

  const makeGrip = (axis: 'w' | 'h') => {
    const g = document.createElement('div');
    g.setAttribute('data-grip', axis);
    g.setAttribute('role', 'slider');
    g.setAttribute('aria-label', axis === 'w' ? 'Screen width' : 'Screen height');
    g.setAttribute('aria-valuemin', String(CUSTOM_MIN));
    g.setAttribute('aria-valuemax', String(CUSTOM_MAX));
    g.tabIndex = 0;
    g.style.cursor = axis === 'w' ? 'ew-resize' : 'ns-resize';
    g.append(document.createElement('span'));
    g.addEventListener('pointerdown', (ev) => drag(ev, g, axis));
    g.addEventListener('keydown', (e) => {
      const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      const st = shown?.state;
      if (!dir || !st || !isSized(st)) return;
      e.preventDefault();
      const d = dir * (e.shiftKey ? 50 : 10);
      hooks.step({ w: axis === 'w' ? clampCustom(st.preset.w + d) : st.preset.w, h: axis === 'h' ? clampCustom(st.preset.h + d) : st.preset.h });
    });
    return g;
  };

  return {
    /** Draws the marks (only when they changed) and, at a custom size, places the grips. */
    draw(area: HTMLElement, state: State, layout: Layout, at: Placed, marks: readonly number[], look: OverlayLook) {
      shown = { state, at, marks };
      if (!root || root.parentElement !== area) {
        root?.remove();
        root = el('div', '', area);
        root.setAttribute(MARK.overlay, '');
        grips = undefined;
        marksDrawn = '';
      }
      const { s, ox, oy } = at;
      const left = ox + layout.screen.x * s;
      const key = `${marks.join()}|${left.toFixed(1)}|${s.toFixed(4)}|${oy.toFixed(1)}|${look.ink}`;
      if (key !== marksDrawn) {
        marksDrawn = key;
        root.querySelectorAll('[data-mark]').forEach((n) => n.remove());
        for (const bp of marks) {
          const x = left + bp * s;
          el('span', `position:absolute;left:${x}px;top:${oy - 12}px;width:2px;height:10px;margin-left:-1px;background:${look.ink}`, root).setAttribute('data-mark', '');
          const label = el('span', `position:absolute;left:${x}px;top:${oy - 30}px;transform:translateX(-50%);font:700 ${TEXT.small}px/16px ${SCREEN_FONT};color:${look.ink};white-space:nowrap`, root);
          label.setAttribute('data-mark', '');
          label.textContent = String(bp);
        }
      }
      if (!state.custom || !isSized(state)) {
        grips?.w.remove();
        grips?.h.remove();
        grips = undefined;
        return;
      }
      if (!grips) {
        grips = { w: makeGrip('w'), h: makeGrip('h') };
        root.append(grips.w, grips.h);
      }
      const right = (layout.device.x + layout.device.w) * s;
      const bottom = (layout.device.y + layout.device.h) * s;
      Object.assign(grips.w.style, { left: `${ox + right - 8}px`, top: `${oy}px`, width: '16px', height: `${Math.max(16, layout.outer.h * s)}px` });
      Object.assign(grips.h.style, { left: `${ox}px`, top: `${oy + bottom - 8}px`, width: `${Math.max(16, layout.outer.w * s)}px`, height: '16px' });
      (grips.w.firstChild as HTMLElement).style.cssText = `width:5px;height:40px;background:${look.grip}`;
      (grips.h.firstChild as HTMLElement).style.cssText = `width:40px;height:5px;background:${look.grip}`;
      grips.w.setAttribute('aria-valuenow', String(state.preset.w));
      grips.h.setAttribute('aria-valuenow', String(state.preset.h));
    },
    remove() {
      root?.remove();
      root = grips = shown = undefined;
      marksDrawn = '';
    }
  };
};
