// The 3 sizes board: each size's name, its device drawing and its own preview frame, with a cover so a drag or the wheel moves the
// board. Plain DOM in the manager; the numbers come from three.ts.
import { MARK } from './adapter.ts';
import { KIT } from '../../kit-ui/colours.ts';
import { screenCorners } from './device.ts';
import { frameHtml, type FrameLook } from './frame.ts';
import { frameSrc, LABEL, type Board } from './three.ts';
import { TEXT } from '../../kit-ui/sizes.ts';
import { SCREEN_FONT } from '../../kit-ui/font.ts';

type BoardSource = { story: string; globals: string; args: string; previewSrc: string };

export const buildBoard = (plan: Board, from: BoardSource, look: FrameLook & { ink: string }): HTMLElement => {
  const root = document.createElement('div');
  root.setAttribute(MARK.board, '');
  for (const item of plan.items) {
    const { layout } = item;
    const name = document.createElement('div');
    name.style.cssText = `position:absolute;left:${item.x}px;top:${item.y - LABEL}px;font:600 ${TEXT.board}px/36px ${SCREEN_FONT};color:${look.ink};white-space:nowrap`;
    name.textContent = item.name;
    const holder = document.createElement('div');
    holder.style.cssText = `position:absolute;left:${item.x}px;top:${item.y}px;width:${layout.outer.w}px;height:${layout.outer.h}px`;
    holder.setAttribute('data-three', item.state.kind);
    holder.innerHTML = frameHtml(layout, look);
    const frame = document.createElement('iframe');
    frame.title = item.name;
    frame.src = frameSrc(from.previewSrc, from.story, from.globals, document.location.href, from.args);
    const [tl, tr, br, bl] = screenCorners(layout);
    const { x, y, w, h } = layout.screen;
    frame.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;border:0;display:block;background:${KIT.device.screen};border-radius:${tl}px ${tr}px ${br}px ${bl}px`;
    const cover = document.createElement('div');
    cover.style.cssText = 'position:absolute;inset:0';
    holder.append(frame, cover);
    root.append(name, holder);
  }
  return root;
};
