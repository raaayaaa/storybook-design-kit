// 3 sizes: the story at a phone, a tablet and a desktop size side by side, each in its own preview frame so its breakpoints switch
// for real. Pure numbers and text; board.ts draws it.
// The frames are safe: Storybook's manager only listens to iframes marked data-is-storybook (checked on 10.6), and these are not,
// so each frame just draws its story from its address.
import { G_SIZE, G_THREE, isSized, KINDS, layoutOf, orientedSize, readState, type Layout, type Sized } from './device.ts';
import { encodeGlobals } from '../../kit-ui/address.ts';
import { WORDS } from './words.ts';

export const threeIsOn = (globals: Record<string, unknown> | undefined): boolean => globals?.[G_THREE] === 'on';

export const GAP = 48;
export const PAD = 40;
export const LABEL = 44;

type BoardItem = { state: Sized; layout: Layout; name: string; x: number; y: number };
export type Board = { items: BoardItem[]; w: number; h: number };

/** The three states: each kind's first device, the person's frame, platform and system bar where that kind has it. */
export const threeStates = (globals: Record<string, unknown> | undefined): Sized[] =>
  KINDS.map((kind) => readState({ ...(globals ?? {}), [G_SIZE]: kind, screenDevice: 'auto', screenOrientation: 'auto' })).filter(isSized);

export const boardOf = (states: readonly Sized[]): Board => {
  let x = PAD;
  const items = states.map((state) => {
    const layout = layoutOf(state);
    const { w, h } = orientedSize(state.preset, state.landscape);
    const item = { state, layout, name: `${WORDS.values[state.kind]} ${w} × ${h}`, x, y: PAD + LABEL };
    x += layout.outer.w + GAP;
    return item;
  });
  return { items, w: x - GAP + PAD, h: PAD * 2 + LABEL + Math.max(0, ...items.map((i) => i.layout.outer.h)) };
};

const KIT_OWN = /^screen[A-Z]/;
/** The settings each frame's address carries: the person's own (language, theme ...), not the kit's size settings or Storybook's viewport. */
export const frameGlobals = (globals: Record<string, unknown> | undefined): string => {
  const own = encodeGlobals(Object.fromEntries(Object.entries(globals ?? {}).filter(([k]) => !KIT_OWN.test(k) && k !== 'viewport')));
  // Inside a frame the kit's size is off (the frame is already the size) and 3 sizes says "frame", so the preview still takes the
  // padded layout's padding away and hides the scroll bar, as in one size.
  return [...(own ? [own] : []), `${G_SIZE}:off`, `${G_THREE}:frame`].join(';');
};

/**
 * A frame's address: the main preview's own page (same place, same Storybook) with the story, the globals and the args the person
 * changed (Storybook's own `args` text from the manager's address, so Controls show in every frame).
 */
export const frameSrc = (previewSrc: string, story: string, globals: string, base: string, args = ''): string => {
  const url = new URL(previewSrc, base);
  url.search = '';
  url.hash = '';
  return `${url.toString()}?id=${encodeURIComponent(story)}&viewMode=story&globals=${globals}${args ? `&args=${args}` : ''}`;
};
