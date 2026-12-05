// Zoom, shared by the manager and the preview: the action the preview sends, and the small rules both use.

/** What the preview sends while the pointer is over the page: a zoom at a point (page px), a move, Fit or 100%. */
export type ZoomAction =
  | { kind: 'zoom'; factor: number; x: number; y: number }
  | { kind: 'pan'; dx: number; dy: number }
  | { kind: 'fit' }
  | { kind: 'actual' }
  | { kind: 'space'; on: boolean };

/** A wheel step to a zoom factor, clamped so a mouse notch (~100) is not wild. */
export const wheelFactor = (e: { deltaY: number; deltaMode: number }, clamp = 25): number => {
  const dy = Math.max(-clamp, Math.min(clamp, e.deltaY * (e.deltaMode === 1 ? 16 : 1)));
  return Math.exp(-dy * 0.01);
};

const closest = (t: EventTarget | null, selector: string): boolean =>
  typeof t === 'object' && t !== null && 'closest' in t && typeof (t as Element).closest === 'function' && Boolean((t as Element).closest(selector));
/** Typing, or a control that uses the key itself: the zoom keys and Space leave it alone. */
export const isTyping = (t: EventTarget | null): boolean => closest(t, 'input, textarea, select, [contenteditable=""], [contenteditable="true"]');
export const usesSpace = (t: EventTarget | null): boolean =>
  isTyping(t) || closest(t, 'button, a[href], summary, [role="button"], [role="switch"], [role="checkbox"], [role="tab"], [role="slider"]');

/** Shift+1 is Fit, Shift+0 is 100% (by key position, so any keyboard layout). */
export const zoomKey = (e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean; code: string }): 'fit' | 'actual' | undefined =>
  !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey ? undefined : e.code === 'Digit1' ? 'fit' : e.code === 'Digit0' ? 'actual' : undefined;
