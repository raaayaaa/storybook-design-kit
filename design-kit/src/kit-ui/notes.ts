// How notes look on a screen: numbered pins and the box beside one. Plain CSS, for a shadow root: the app's own styles stay out.
import { KIT } from './colours.ts';
import { SCREEN_FONT } from './font.ts';
import { CORNER, SPACE, TEXT } from './sizes.ts';

const N = KIT.note;
const B = KIT.band;
export const NOTES_CSS = `
* { box-sizing: border-box; }
button, textarea, select { font: inherit; color: inherit; margin: 0; }
:focus-visible { outline: 2px solid ${B.focus}; outline-offset: 1px; }
.pin { position: absolute; width: 26px; height: 26px; margin: -13px; padding: 0; display: flex; align-items: center; justify-content: center; border: 2px solid ${N.ring}; border-radius: 50% 50% 50% 0; background: ${N.pin}; color: ${N.text}; font: 700 ${TEXT.small}px/1 ${SCREEN_FONT}; cursor: pointer; box-shadow: 0 1px 4px color-mix(in srgb, ${B.bg} 40%, transparent); }
.pin.done { background: ${N.done}; }
.pin svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
.box { position: fixed; width: 260px; padding: ${SPACE.row}px ${SPACE.card}px; border: 1px solid ${B.line}; border-radius: ${CORNER.card}px; background: ${B.bg}; color: ${B.text}; font: 400 ${TEXT.body}px/20px ${SCREEN_FONT}; overflow-wrap: anywhere; white-space: pre-wrap; box-shadow: 0 4px 16px color-mix(in srgb, ${B.bg} 35%, transparent); }
.box.peek { pointer-events: none; }
.box small { display: block; color: ${B.quiet}; font-size: ${TEXT.small}px; }
.box textarea { display: block; width: 100%; min-height: 32px; max-height: 160px; field-sizing: content; resize: none; padding: ${SPACE.tiny}px ${SPACE.medium}px; background: transparent; border: 1px solid ${B.line}; border-radius: ${CORNER.small}px; }
.box textarea::placeholder { color: ${B.quiet}; opacity: 1; }
.acts { display: flex; align-items: center; gap: ${SPACE.hair}px; margin-top: ${SPACE.medium}px; }
.acts select { height: 28px; margin-right: auto; background: ${B.bg}; border: 0; border-radius: ${CORNER.small}px; cursor: pointer; }
.acts button { height: 28px; padding: 0 ${SPACE.row}px; border: 0; border-radius: ${CORNER.pill}px; background: transparent; font-weight: 700; cursor: pointer; }
.acts button:hover { background: color-mix(in srgb, currentColor 12%, transparent); }
.acts button.go, .acts button.go:hover { background: ${B.accent}; color: ${B.bg}; }
`;
