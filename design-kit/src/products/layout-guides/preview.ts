// Layout guides, preview side: the screen's margins, top and bottom padding and content column, read from the app's CSS
// (find.ts) and drawn over it. Plain DOM, so it works whatever framework draws the stories. Added only when the product is on.
import { addons } from 'storybook/preview-api';
import { STORY_RENDERED } from 'storybook/internal/core-events';
import { KIT } from '../../kit-ui/colours.ts';
import { findLayout, found, type Box, type Layout, type Node, type Style } from './find.ts';
import { EVT_FOUND, GLOBAL_KEY } from './shared.ts';
import { CORNER, SPACE, TEXT } from '../../kit-ui/sizes.ts';
import { SCREEN_FONT } from '../../kit-ui/font.ts';
import { screenOf } from '../../kit-ui/react.ts';

const MARK = 'data-kit-layout-guides';
const G = KIT.guides;
let on = false;

// the screen, without the boxes the story or Storybook's settings put round it
const page = (): Element | null => {
  const root = document.getElementById('storybook-root');
  return root && screenOf(root);
};
const read = (): Layout => {
  const root = page();
  return root ? findLayout(root as unknown as Node, (n) => getComputedStyle(n as unknown as Element) as unknown as Style) : {};
};

const clear = () => document.querySelectorAll(`[${MARK}]`).forEach((n) => n.remove());

const draw = (l: Layout) => {
  clear();
  const root = page();
  if (!root || !found(l)) return;
  const a = root.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.setAttribute(MARK, '');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = `position:absolute;left:${a.left + scrollX}px;top:${a.top + scrollY}px;width:${a.width}px;height:${a.height}px;overflow:hidden;pointer-events:none;z-index:2147483646`;
  const box = (b: Box, css: string) => {
    if (b.width <= 0 || b.height <= 0) return;
    const el = document.createElement('div');
    el.style.cssText = `position:absolute;box-sizing:border-box;left:${b.left - a.left}px;top:${b.top - a.top}px;width:${b.width}px;height:${b.height}px;${css}`;
    layer.append(el);
  };
  const { cap, pad } = l;
  // outside a capped content column
  if (cap) {
    box({ left: a.left, top: a.top, width: cap.left - a.left, height: a.height }, `background:${G.capTint};border-right:1px dashed ${G.cap}`);
    box({ left: cap.left + cap.width, top: a.top, width: a.left + a.width - cap.left - cap.width, height: a.height }, `background:${G.capTint};border-left:1px dashed ${G.cap}`);
  }
  // the margins (padding of the page's own element)
  if (pad) {
    const p = pad.box;
    box({ left: p.left, top: p.top, width: pad.left, height: p.height }, `background:${G.tint};border-right:1px solid ${G.line}`);
    box({ left: p.left + p.width - pad.right, top: p.top, width: pad.right, height: p.height }, `background:${G.tint};border-left:1px solid ${G.line}`);
    const colL = p.left + pad.left, colW = p.width - pad.left - pad.right;
    box({ left: colL, top: p.top, width: colW, height: pad.top }, `background:${G.tint};border-bottom:1px solid ${G.line}`);
    box({ left: colL, top: p.top + p.height - pad.bottom, width: colW, height: pad.bottom }, `background:${G.tint};border-top:1px solid ${G.line}`);
  }
  const col = pad ? pad.box.width - pad.left - pad.right : (cap?.width ?? a.width);
  const lines = [
    `${Math.round(a.width)} px wide`,
    ...(pad ? [`Margins ${pad.left === pad.right ? pad.left : `${pad.left} / ${pad.right}`} · top ${pad.top} · bottom ${pad.bottom}`] : []),
    `Column ${Math.round(col)} px${cap ? ` (up to ${cap.maxWidth})` : ''}`
  ];
  const label = document.createElement('div');
  lines.forEach((t, i) => {
    const line = document.createElement('div');
    line.textContent = t;
    if (i === 0) line.style.fontWeight = '700';
    label.append(line);
  });
  const left = Math.max(8, (pad ? pad.box.left + pad.left : (cap?.left ?? a.left)) - a.left);
  label.style.cssText = `position:absolute;left:${left}px;bottom:8px;max-width:${a.width - 16}px;padding:${SPACE.small}px ${SPACE.row}px;border-radius:${CORNER.medium}px;background:${G.labelBg};color:${G.labelInk};font:500 ${TEXT.small}px/1.45 ${SCREEN_FONT}`;
  layer.append(label);
  document.body.append(layer);
};

// the channel may not be there yet when this file loads: asked for when first needed
let listening = false;
const channel = () => {
  try {
    const ch = addons.getChannel();
    if (!listening) {
      listening = true;
      ch.on(STORY_RENDERED, update);
    }
    return ch;
  } catch {
    return undefined;
  }
};

let frame = 0;
function update() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const l = read();
    channel()?.emit(EVT_FOUND, { found: found(l) });
    if (on) draw(l);
    else clear();
  });
}

// runs on every render of a story, and again when a setting changes: the switch is read from the story's globals
export const decorators = [
  (story: () => unknown, context: { globals?: Record<string, unknown> }) => {
    on = context.globals?.[GLOBAL_KEY] === 'on';
    update();
    return story();
  }
];

addEventListener('resize', update);
addEventListener('scroll', update, { passive: true });

// Storybook ignores a setting it was not told about: declared here, off by default
export const initialGlobals = { [GLOBAL_KEY]: 'off' };
