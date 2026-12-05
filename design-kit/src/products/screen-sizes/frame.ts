// The drawing of a device around the preview. It is built as one HTML string from a Layout (device.ts) and a few colours, in the
// device's own pixels (the stage scales the whole thing). Plain strings, not React: the manager of Storybook has no react-dom
// types to build against, the pieces stay small pure functions the tests can call, and the same pieces can be drawn
// by anything else. Each piece is placed by one rectangle of `layout.parts`, so the geometry (device.ts) decides where
// things are and this file only decides how they look. Only fixed text and numbers go into the string: nothing from the page.
import type { Layout, Rect, Side } from './device.ts';
import { BATTERY, LOCK, SIGNAL, WIFI, type Icon } from './icons.ts';
import { KIT } from '../../kit-ui/colours.ts';
import { contrast } from '../../kit-ui/contrast.ts';

/** What the drawing needs from the look of the manager. */
export type FrameLook = { dark: boolean; /** The app's colours at the screen's top and bottom (#rrggbb), when known. */ app?: { top: string; bottom: string } };

/** The made-up address every browser bar shows. Never a real site. */
export const ADDRESS = 'app.example';
const CLOCK = '9:41';

const tone = (look: FrameLook) => (look.dark ? KIT.device.dark : KIT.device.light);
const ink = (look: FrameLook) => tone(look).ink;
const barBg = (look: FrameLook) => tone(look).bar;
/** What the device draws at one edge of the screen: the app's colour there, with ink that reads on it. */
const atEdge = (look: FrameLook, side: 'top' | 'bottom'): FrameLook & { bg: string } => {
  const bg = look.app?.[side];
  return bg ? { ...look, dark: contrast(bg, KIT.device.screen) >= 3, bg } : { ...look, bg: barBg(look) };
};
const browser = (look: FrameLook) => tone(look).browser;
const font = "font:600 15px/18px -apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;";
const small = (size: number) => `font:400 ${size}px/${size + 4}px system-ui,sans-serif;`;

const px = (n: number) => `${Math.round(n * 100) / 100}px`;
const at = (r: Rect) => `left:${px(r.x)};top:${px(r.y)};width:${px(r.w)};height:${px(r.h)};`;
const box = (style: string, inner = '') => `<div style="position:absolute;${style}">${inner}</div>`;
const svg = (icon: Icon, k = 1) =>
  `<svg width="${px(icon.w * k)}" height="${px(icon.h * k)}" viewBox="${icon.viewBox}" fill="none" style="display:block;flex:none" aria-hidden="true">${icon.body}</svg>`;
const line = (d: string, size: number, colour: string, extra = '') =>
  `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="${colour}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none" aria-hidden="true"${extra}><path d="${d}"/></svg>`;
const dots = (colour: string, size = 16) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="${colour}" style="display:block;flex:none" aria-hidden="true"><circle cx="8" cy="3" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="8" cy="13" r="1.4"/></svg>`;

// How far in from the side a box that starts `top` px down must start to clear a rounded corner of radius r, plus a margin.
export const cornerInset = (r: number, top: number, pad: number): number =>
  r <= 0 || top >= r ? pad : Math.max(pad, Math.ceil(r - Math.sqrt(r * r - (r - top) ** 2) + 6));

// ---- the camera ----

// The notch of a 390 wide phone: 184 × 30, flush with the edge, rounded corners (hyp: from published outlines).
const NOTCH_W = 184;
const NOTCH_H = 30;
const ISLAND_W = 122;
const ISLAND_H = 36;
const ISLAND_TOP = 12;
const HOLE = 14;
const SIDE_HOLE_INSET = 32;

const notchPath = (edge: 'top' | Side): { d: string; w: number; h: number } => {
  const pts: [string, number, number][] = [
    ['M', 0, 0], ['Q', 10, 0], ['', 10, 10], ['L', 10, 12], ['Q', 10, 30], ['', 28, 30], ['L', NOTCH_W - 28, 30],
    ['Q', NOTCH_W - 10, 30], ['', NOTCH_W - 10, 12], ['L', NOTCH_W - 10, 10], ['Q', NOTCH_W - 10, 0], ['', NOTCH_W, 0]
  ];
  // Drawn upright (x along the edge, y into the screen); turned for the sides.
  const map = (x: number, y: number) => (edge === 'top' ? `${x} ${y}` : edge === 'left' ? `${y} ${x}` : `${NOTCH_H - y} ${x}`);
  return { d: `${pts.map(([c, x, y]) => `${c} ${map(x, y)}`).join(' ')} Z`, w: edge === 'top' ? NOTCH_W : NOTCH_H, h: edge === 'top' ? NOTCH_H : NOTCH_W };
};
const notch = (left: number, top: number, edge: 'top' | Side) => {
  const { d, w, h } = notchPath(edge);
  return box(`left:${px(left)};top:${px(top)};width:${w}px;height:${h}px`, `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block"><path d="${d}" fill="${KIT.device.camera}"/></svg>`);
};

/** A phone upright: the cut-out in the middle of the status bar (a notch, an island or a punch hole). */
const topCamera = (layout: Layout): string => {
  const w = layout.device.w;
  if (layout.cutout === 'notch') return notch((w - NOTCH_W) / 2, 0, 'top');
  if (layout.cutout === 'island') return box(`left:${px((w - ISLAND_W) / 2)};top:${ISLAND_TOP}px;width:${ISLAND_W}px;height:${ISLAND_H}px;border-radius:${ISLAND_H / 2}px;background:${KIT.device.camera}`);
  if (layout.cutout === 'hole') return box(`left:${px((w - HOLE) / 2)};top:${px((layout.status - HOLE) / 2)};width:${HOLE}px;height:${HOLE}px;border-radius:50%;background:${KIT.device.camera}`);
  return '';
};

/** A phone on its side: the cut-out sits on the camera's short side and overlays the screen; the page is not narrowed for it. */
export const sideCamera = (layout: Layout): string => {
  if (!layout.cutout || !layout.landscape || layout.kind !== 'phone') return '';
  const { w, h } = layout.device;
  const left = layout.camera === 'left';
  const edge = (len: number, inset: number) => (left ? `left:${px(inset)}` : `left:${px(w - len - inset)}`);
  if (layout.cutout === 'notch') return notch(left ? 0 : w - NOTCH_H, (h - NOTCH_W) / 2, layout.camera);
  if (layout.cutout === 'island') return box(`${edge(ISLAND_H, ISLAND_TOP)};top:${px((h - ISLAND_W) / 2)};width:${ISLAND_H}px;height:${ISLAND_W}px;border-radius:${ISLAND_H / 2}px;background:${KIT.device.camera}`);
  return box(`${edge(HOLE, (SIDE_HOLE_INSET - HOLE) / 2)};top:${px((h - HOLE) / 2)};width:${HOLE}px;height:${HOLE}px;border-radius:50%;background:${KIT.device.camera}`);
};

// ---- the status bar ----

// The three status icons and the gaps between them, scaled by k (a narrow space shrinks them).
const ICON_GAP = 6;
const ICONS_W = SIGNAL.w + WIFI.w + BATTERY.w + 2 * ICON_GAP;
const icons = (k: number) =>
  `<div style="display:flex;align-items:center;gap:${px(ICON_GAP * k)}">${svg(SIGNAL, k)}${svg(WIFI, k)}${svg(BATTERY, k)}</div>`;

/** The status bar: clock on one side, icons on the other, kept clear of the rounded corners and of the camera in the middle. */
export const statusBar = (layout: Layout, shell: FrameLook): string => {
  const look = atEdge(shell, 'top');
  const rect = layout.parts.status;
  if (!rect) return '';
  const w = rect.w;
  const inner = Math.max(0, layout.radius - layout.bezel); // the screen's own corner radius
  const inkTop = (rect.h - 18) / 2;
  const base = `${at(rect)}background:${look.bg};color:${ink(look)};${font}`;
  const row = (side: 'left' | 'right', inset: number, content: string, top = inkTop) =>
    `<div style="position:absolute;top:${px(top)};height:18px;${side}:${px(inset)};display:flex;align-items:center">${content}</div>`;
  if (layout.kind === 'phone' && !layout.landscape && (layout.cutout === 'notch' || layout.cutout === 'island')) {
    // Centred in the space beside the cut-out, kept 30 in from the corners.
    const cutW = layout.cutout === 'notch' ? NOTCH_W : ISLAND_W;
    const edge = 30;
    const room = (w - cutW) / 2 - edge - 6;
    const k = Math.min(1, room / ICONS_W);
    const middle = layout.cutout === 'notch' ? 17 : ISLAND_TOP + ISLAND_H / 2;
    const cell = (side: 'left' | 'right', content: string) =>
      `<div style="position:absolute;${side}:${edge}px;width:${px(room)};top:${px(middle - 9)};height:18px;display:flex;align-items:center;justify-content:center">${content}</div>`;
    return box(base, cell('left', CLOCK) + cell('right', icons(k)) + topCamera(layout));
  }
  // A tablet, or a phone with a punch hole or on its side: clock and icons at the two ends, inset from the corners.
  const pad = layout.kind === 'tablet' ? 20 : 16;
  const inset = cornerInset(inner, inkTop, pad);
  return box(base, row('left', inset, CLOCK) + row('right', inset, icons(1)) + (layout.landscape ? '' : topCamera(layout)));
};

// ---- the bar at the bottom edge ----

const glyph = (kind: 'back' | 'home' | 'overview', colour: string) =>
  `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="${colour}" stroke-width="1.8" style="display:block;flex:none" aria-hidden="true">${
    kind === 'back' ? '<path d="M13 4L6 10l7 6z" stroke-linejoin="round"/>' : kind === 'home' ? '<circle cx="10" cy="10" r="5.5"/>' : '<rect x="4.5" y="4.5" width="11" height="11" rx="2"/>'
  }</svg>`;
const buttons = (colour: string, side: Side | null) =>
  `<div style="position:absolute;inset:0;display:flex;flex-direction:${side === 'left' ? 'column' : side === 'right' ? 'column-reverse' : 'row'};align-items:center;justify-content:center;gap:${side ? 56 : 72}px">${glyph('back', colour)}${glyph('home', colour)}${glyph('overview', colour)}</div>`;
const taskbar = (colour: string) =>
  `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:14px">${[0, 1, 2, 3, 4]
    .map((i) => `<div style="width:28px;height:28px;border-radius:8px;background:${colour};opacity:${i === 1 ? 0.55 : 0.22}"></div>`)
    .join('')}</div>`;
const homeIndicator = (look: FrameLook, up = 8) =>
  box(`left:50%;margin-left:-67px;bottom:${up}px;width:134px;height:5px;border-radius:3px;background:${ink(look)}`);

/** The system bar at the bottom: a home line, a gesture handle, 3 buttons or a taskbar. */
export const bottomBar = (layout: Layout, shell: FrameLook): string => {
  const look = atEdge(shell, 'bottom');
  const rect = layout.parts.bottom;
  if (!rect) return '';
  const c = ink(look);
  const content =
    layout.style === 'gesture'
      ? box(`left:50%;margin-left:-54px;bottom:8px;width:108px;height:4px;border-radius:2px;background:${c}`)
      : layout.style === 'buttons'
        ? buttons(c, null)
        : layout.style === 'taskbar'
          ? taskbar(c)
          : homeIndicator(look, layout.kind === 'phone' ? 8 : 7);
  return box(`${at(rect)}background:${look.bg}`, content);
};

/** The 3 buttons on a short side (a phone on its side). */
export const navColumn = (layout: Layout, shell: FrameLook): string => {
  const look = atEdge(shell, 'bottom');
  const nav = layout.parts.nav;
  return nav ? box(`${at(nav.rect)}background:${look.bg}`, buttons(ink(look), nav.side)) : '';
};

// ---- browser bars ----

const pillContent = (look: FrameLook, size: number) =>
  `<span style="display:flex;color:${browser(look).text}">${svg(LOCK, 0.75)}</span><span style="color:${browser(look).text};${small(size)}">${ADDRESS}</span>`;

/** A phone's browser bar, at the top under the status bar or at the bottom above the system bar: address pill, tab count, menu. */
export const phoneBrowserBar = (layout: Layout, shell: FrameLook): string => {
  const look = atEdge(shell, 'top');
  const b = layout.parts.browser;
  if (!b || layout.kind !== 'phone') return '';
  const c = browser(look);
  const pillH = layout.landscape ? 28 : 36;
  const tabs = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="${c.ink}" stroke-width="1.6" style="display:block;flex:none" aria-hidden="true"><rect x="3.5" y="3.5" width="13" height="13" rx="3"/><text x="10" y="13.6" text-anchor="middle" font-size="9" font-weight="700" fill="${c.ink}" stroke="none">1</text></svg>`;
  const row = `<div style="position:absolute;left:0;right:0;${b.position === 'top' ? 'top:0' : 'bottom:0'};height:${b.rect.h - 1}px;display:flex;align-items:center;gap:12px;padding:0 12px;box-sizing:border-box">
<div style="flex:1;max-width:${layout.landscape ? 520 : 9999}px;margin:0 auto;height:${pillH}px;border-radius:${pillH / 2}px;background:${c.pill};display:flex;align-items:center;justify-content:center;gap:6px">${pillContent(look, 14)}</div>${tabs}${dots(c.ink, 20)}</div>`;
  const edge = b.position === 'top' ? `border-bottom:1px solid ${c.line}` : `border-top:1px solid ${c.line}`;
  return box(`${at(b.rect)}background:${c.bg};box-sizing:border-box;${edge}`, row);
};

/** A tablet's browser bar: a tab strip and a toolbar with back, forward, reload, address and a few buttons. */
export const tabletBrowserBar = (layout: Layout, shell: FrameLook): string => {
  const look = atEdge(shell, 'top');
  const b = layout.parts.browser;
  if (!b || layout.kind !== 'tablet') return '';
  const c = browser(look);
  const tab = (title: string, active: boolean) =>
    `<div style="display:flex;align-items:center;gap:8px;width:168px;height:28px;padding:0 12px;box-sizing:border-box;border-radius:14px;background:${active ? c.tab : 'transparent'};flex-shrink:1;min-width:0"><span style="width:12px;height:12px;border-radius:50%;border:1.5px solid ${c.ink};box-sizing:border-box;flex:none"></span><span style="color:${c.text};${small(12)}white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${title}</span></div>`;
  const strip = `<div style="display:flex;align-items:center;height:36px;padding:0 12px"><div style="display:flex;align-items:center;gap:4px;height:32px;padding:0 2px;border-radius:16px;background:${c.strip}">${tab(ADDRESS, true)}${tab('New tab', false)}${line('M8 3.5v9M3.5 8h9', 14, c.ink)}</div></div>`;
  const toolbar = `<div style="display:flex;align-items:center;gap:14px;height:44px;padding:0 16px">${line('M10 3.5L5.5 8l4.5 4.5', 16, c.ink)}${line('M6 3.5L10.5 8 6 12.5', 16, c.ink)}${line('M12.5 8a4.5 4.5 0 11-1.4-3.3M12.5 3v2.5H10', 16, c.ink)}<div style="flex:1;min-width:0;height:32px;border-radius:16px;background:${c.pill};display:flex;align-items:center;justify-content:center;gap:6px">${pillContent(look, 13)}</div>${line('M8 10V2.5M5 5l3-3 3 3M3.5 8v5.5h9V8', 16, c.ink)}${line('M3.5 3.5h9v9h-9z', 16, c.ink)}${dots(c.ink)}</div>`;
  return box(`${at(b.rect)}background:${c.bg};box-sizing:border-box;border-bottom:1px solid ${c.line}`, strip + toolbar);
};

const dot = (left: number) => box(`left:${left}px;top:14px;width:12px;height:12px;border-radius:50%;background:${KIT.device.windowDot}`);

/** A desktop browser window's bar: three dots, and the made-up address in a pill. */
export const windowBar = (layout: Layout, look: FrameLook): string => {
  const rect = layout.parts.window;
  if (!rect) return '';
  const c = tone(look).window;
  const pillW = Math.min(520, Math.max(160, rect.w - 240));
  const pill = box(
    `left:${px((rect.w - pillW) / 2)};top:6px;width:${px(pillW)};height:${rect.h - 12}px;border-radius:${(rect.h - 12) / 2}px;background:${c.pill};display:flex;align-items:center;justify-content:center;gap:6px;color:${c.text};${small(13)}`,
    `<span style="display:flex;color:${c.text}">${svg(LOCK, 0.75)}</span><span>${ADDRESS}</span>`
  );
  return box(
    `${at(rect)}box-sizing:border-box;background:${c.bg};border-bottom:1px solid ${c.edge}`,
    dot(14) + dot(34) + dot(54) + pill
  );
};

// ---- the keyboard ----

const KEY_ROWS = [[...'qwertyuiop'], [...'asdfghjkl'], ['⇧', ...'zxcvbnm', '⌫'], ['123', ',', 'space', '.', '↵']];

/** A generic keyboard. On a home-line device it takes the home line's room and draws the line inside. */
export const keyboard = (layout: Layout, shell: FrameLook): string => {
  const look = atEdge(shell, 'bottom');
  const k = layout.parts.keyboard;
  if (!k) return '';
  const c = tone(look).keys;
  const gap = layout.landscape ? 6 : 10;
  const bottomPad = k.homeInside ? Math.max(layout.bottom, layout.landscape ? 16 : 24) : 8;
  // A phone on its side: the keys keep clear of the camera, on both sides as a real phone does (iOS safe area 47 notch, 59 island).
  const side = layout.landscape && layout.kind === 'phone' && layout.cutout ? (layout.cutout === 'notch' ? 47 : layout.cutout === 'island' ? 59 : SIDE_HOLE_INSET) : 3;
  const rows = KEY_ROWS.map((row, i) => {
    const keys = row
      .map((key) => {
        const fn = key !== 'space' && (key.length > 1 || '⇧⌫↵'.includes(key));
        return `<div style="flex:${key === 'space' ? 5 : fn ? 1.4 : 1} 1 0;display:flex;align-items:center;justify-content:center;border-radius:6px;background:${fn ? c.fn : c.key};color:${c.text};font:400 ${fn ? 15 : 20}px/1 system-ui,sans-serif">${key === 'space' ? '' : key}</div>`;
      })
      .join('');
    return `<div style="flex:1;display:flex;gap:6px;padding:0 ${i === 1 ? '5%' : '0'}">${keys}</div>`;
  }).join('');
  return box(
    `${at(k)}box-sizing:border-box;background:${c.bg};padding:${Math.round(gap * 0.7)}px ${side}px ${bottomPad}px;display:flex;flex-direction:column;gap:${gap}px`,
    rows + (k.homeInside ? homeIndicator(look) : '')
  );
};

// ---- the whole drawing ----

/** The whole drawing for a layout. With the frame off only a thin edge, so the screen reads as a screen on the canvas. */
export const frameHtml = (layout: Layout, look: FrameLook): string => {
  const { outer, bezel, radius, device } = layout;
  if (!layout.framed) {
    return box(`left:0;top:0;width:${outer.w}px;height:${outer.h}px;box-shadow:${tone(look).unframed}`);
  }
  // The body: a ring (a border round a hole), so the screen shows through it. A desktop window has a 1px edge instead of a bezel.
  const body =
    layout.kind === 'desktop'
      ? box(`left:0;top:0;width:${outer.w}px;height:${outer.h}px;box-sizing:border-box;border-radius:${radius}px;box-shadow:${tone(look).desktop}`)
      : box(`left:0;top:0;width:${outer.w}px;height:${outer.h}px;box-sizing:border-box;border:${bezel}px solid ${KIT.device.shell};border-radius:${radius}px;box-shadow:${tone(look).phone}`);
  // The device: clipped to the screen's own rounded corners; the bars inside it, the page's own area left empty. The camera is last (on top).
  const inner =
    statusBar(layout, look) + windowBar(layout, look) + phoneBrowserBar(layout, look) + tabletBrowserBar(layout, look) +
    navColumn(layout, look) + bottomBar(layout, look) + keyboard(layout, look) + sideCamera(layout);
  const clip = box(`${at(device)}border-radius:${px(Math.max(0, radius - bezel))};overflow:hidden`, inner);
  return `<div style="position:absolute;inset:0;direction:ltr">${body}${clip}</div>`;
};
