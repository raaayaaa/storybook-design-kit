// Where the drawing sits on the canvas, and how zoom moves it. Pure numbers: the stage draws, this decides where.

export type Size = { w: number; h: number };
/** The person's view: a picked scale (null: Fit) and how far the drawing is moved from its resting place, in canvas px. */
export type View = { zoom: number | null; pan: { x: number; y: number } };
/** Where the drawing is: its scale and its top left corner on the canvas. */
export type Placed = { s: number; ox: number; oy: number };

export const MARGIN = 20;
export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 4;
export const ZOOM_STEP = 1.25;
export const FIT: View = { zoom: null, pan: { x: 0, y: 0 } };

/** The scale that fits `outer` in `area` with MARGIN round it: 1 when it fits, never more. */
export const fitScale = (outer: Size, area: Size): number => {
  const s = Math.min((area.w - 2 * MARGIN) / outer.w, (area.h - 2 * MARGIN) / outer.h, 1);
  return Number.isFinite(s) && s > 0 ? s : 1;
};

/**
 * Places a drawing of size `outer` in `area` below `top` px of room. At Fit it is centred; taller than the canvas at Fit (a
 * full-length page) it starts at the top and scrolls; zoomed it is centred and moved by the pan.
 */
export const place = (outer: Size, area: Size, top: number, fit: number, view: View): Placed & { view: View; scrollRoom: number } => {
  const s = view.zoom ?? fit;
  const room = { w: area.w, h: area.h - top };
  const scrollRoom = view.zoom === null ? Math.max(0, outer.h * s - (room.h - 2 * MARGIN)) : 0;
  if (scrollRoom > 0) {
    const pan = { x: 0, y: Math.min(0, Math.max(-scrollRoom, view.pan.y)) };
    return { s, ox: Math.max(0, (room.w - outer.w * s) / 2), oy: top + MARGIN + pan.y, view: { zoom: null, pan }, scrollRoom };
  }
  const cx = (room.w - outer.w * s) / 2;
  const cy = (room.h - outer.h * s) / 2;
  if (view.zoom === null) return { s, ox: Math.max(0, cx), oy: top + Math.max(0, cy), view: FIT, scrollRoom };
  return { s, ox: cx + view.pan.x, oy: top + cy + view.pan.y, view, scrollRoom };
};

/** Zooms to `next`, keeping the canvas point `at` (canvas px) still. Returns the new view and where the drawing now is. */
export const zoomAround = (from: Placed, next: number, at: { x: number; y: number }, outer: Size, area: Size, top: number): { view: View; placed: Placed } => {
  const s = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, next));
  const ux = (at.x - from.ox) / from.s;
  const uy = (at.y - from.oy) / from.s;
  const placed = { s, ox: at.x - ux * s, oy: at.y - uy * s };
  const pan = { x: placed.ox - (area.w - outer.w * s) / 2, y: placed.oy - top - (area.h - top - outer.h * s) / 2 };
  return { view: { zoom: s, pan }, placed };
};
