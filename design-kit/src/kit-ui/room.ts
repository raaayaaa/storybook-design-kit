// The room an editing bar takes at the top of the canvas: the screen is drawn below it.
const NAME = '--dk-top-room';
const CHANGED = 'dk-top-room';

export const setTopRoom = (px: number) => {
  if (px === topRoom()) return;
  document.documentElement.style.setProperty(NAME, `${px}px`);
  window.dispatchEvent(new Event(CHANGED));
};
export const topRoom = () => parseFloat(document.documentElement.style.getPropertyValue(NAME)) || 0;
/** Told when the room changes. */
export const onTopRoom = (f: () => void) => window.addEventListener(CHANGED, f);
