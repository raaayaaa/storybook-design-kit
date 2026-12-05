// Screen sizes: what a device is, and where its parts sit. Pure numbers, no DOM, no Storybook: the tests load this file alone.
// One rule for every part: the device's size (390 × 844) never changes. The status bar, the home line, a browser bar and the
// bezel are INSIDE it (the bezel is drawn around it), and the page gets what is left. That left-over box is `screen`: the
// preview iframe is given exactly that size, so media queries, vw / vh and the app's own fixed bars are right by themselves.
// Everything a person can set (orientation, platform, system bar, camera side, browser bar position, keyboard) only changes the
// numbers `layoutOf` returns; the drawing (frame.ts) and the stage (stage.ts) just follow the rectangles.


export type DeviceKind = 'phone' | 'tablet' | 'desktop';
export const KINDS: readonly DeviceKind[] = ['phone', 'tablet', 'desktop'];

/** One entry of the Device dropdown. `w` and `h` are the device's size in CSS px, upright. */
export type Preset = { key: string; kind: DeviceKind; label: string; w: number; h: number };

// A few common sizes per kind. The first of each kind is its default.
export const PRESETS: readonly Preset[] = [
  { key: 'phone', kind: 'phone', label: 'Phone 390 × 844', w: 390, h: 844 },
  { key: 'phone-island', kind: 'phone', label: 'Phone 393 × 852', w: 393, h: 852 },
  { key: 'phone-large', kind: 'phone', label: 'Large phone 430 × 932', w: 430, h: 932 },
  { key: 'tablet', kind: 'tablet', label: 'Tablet 820 × 1180', w: 820, h: 1180 },
  { key: 'tablet-small', kind: 'tablet', label: 'Tablet 768 × 1024', w: 768, h: 1024 },
  { key: 'desktop', kind: 'desktop', label: 'Desktop 1440 × 900', w: 1440, h: 900 },
  { key: 'laptop', kind: 'desktop', label: 'Laptop 1280 × 800', w: 1280, h: 800 },
  { key: 'desktop-wide', kind: 'desktop', label: 'Wide desktop 1920 × 1080', w: 1920, h: 1080 }
];

export const presetsOf = (kind: DeviceKind): Preset[] => PRESETS.filter((p) => p.kind === kind);
export const defaultPreset = (kind: DeviceKind): Preset => presetsOf(kind)[0] as Preset;
export const presetByKey = (key: unknown): Preset | undefined => PRESETS.find((p) => p.key === key);

// ---- the setting (Storybook globals: they travel in the address and in Share's link) ----

export const G_SIZE = 'screenSize'; // 'off' | 'phone' | 'tablet' | 'desktop' | 'custom'
export const G_DEVICE = 'screenDevice'; // a preset key, or 'auto' (the first preset of the size)
export const G_FRAME = 'screenFrame'; // 'off' | 'on' | 'keyboard' (on, with the keyboard open)
export const G_PLATFORM = 'screenPlatform'; // 'web' | 'native'
export const G_ORIENTATION = 'screenOrientation'; // 'auto' (the preset's own) | 'portrait' | 'landscape'
export const G_STYLE = 'screenStyle'; // the system bar: 'home' | 'gesture' | 'buttons' | 'taskbar'
export const G_CAMERA = 'screenCamera'; // 'left' | 'right': the side of a phone on its side the camera is on
export const G_BAR = 'screenBrowserBar'; // 'top' | 'bottom': a phone's browser bar
export const G_W = 'screenWidth'; // a custom size's device width, px
export const G_H = 'screenHeight'; // a custom size's device height, px
export const G_THREE = 'screenThree'; // 'off' | 'on': 3 sizes (three.ts)
export const G_LENGTH = 'screenLength'; // 'full' | 'cropped': with the frame off, the whole page or one screen
export const INITIAL_GLOBALS = {
  [G_SIZE]: 'phone',
  [G_DEVICE]: 'auto',
  [G_FRAME]: 'off',
  [G_PLATFORM]: 'web',
  [G_ORIENTATION]: 'auto',
  [G_STYLE]: 'home',
  [G_CAMERA]: 'left',
  [G_BAR]: 'top',
  [G_W]: 390,
  [G_H]: 844,
  [G_THREE]: 'off',
  [G_LENGTH]: 'full'
};

// ---- a custom size (any width and height; the width bar and the screen's edges set it) ----

export const CUSTOM_MIN = 320;
export const CUSTOM_MAX = 2560;
export const clampCustom = (n: unknown): number => {
  const v = typeof n === 'string' ? Number(n) : n;
  return Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, Math.round(typeof v === 'number' && Number.isFinite(v) ? v : CUSTOM_MIN)));
};
/** What a custom size is drawn as: a desktop from 1024 wide, else a phone when its shorter side is under 600, else a tablet. */
export const kindOfCustom = (w: number, h: number): DeviceKind => (w >= 1024 ? 'desktop' : Math.min(w, h) < 600 ? 'phone' : 'tablet');
export const customPreset = (w: unknown, h: unknown): Preset => {
  const cw = clampCustom(w);
  const ch = clampCustom(h);
  return { key: 'custom', kind: kindOfCustom(cw, ch), label: `Custom ${cw} × ${ch}`, w: cw, h: ch };
};
/** Is a size on (a preset kind or a custom size)? What the preview checks. */
export const sizeIsOn = (value: unknown): boolean => value === 'custom' || KINDS.some((k) => k === value);

export type Platform = 'web' | 'native';
/** The bar at the bottom edge: a line (home), a thin handle (gesture), back / home / overview (buttons), a row of apps (taskbar). */
export type Style = 'home' | 'gesture' | 'buttons' | 'taskbar';
const STYLES: Record<DeviceKind, readonly Style[]> = { phone: ['home', 'gesture', 'buttons'], tablet: ['home', 'taskbar'], desktop: [] };
export type Side = 'left' | 'right';
export type BarPosition = 'top' | 'bottom';

export type State = {
  kind: DeviceKind | 'off';
  preset: Preset | undefined;
  /** A custom size: preset.w and preset.h are the device's size as it stands (not turned by orientation). */
  custom: boolean;
  /** With the frame off: the whole page (its own height, at least the screen's) or one screen. A frame always shows one screen. */
  fullLength: boolean;
  /** The frame is drawn (On, or On + keyboard). */
  frame: boolean;
  /** The keyboard is open (only on a phone or tablet, with the frame on). */
  keyboard: boolean;
  /** The device lies on its side: w is the longer side. */
  landscape: boolean;
  platform: Platform;
  style: Style;
  camera: Side;
  browserBar: BarPosition;
};

/** A state with a size picked: what `layoutOf` takes. */
export type Sized = State & { kind: DeviceKind; preset: Preset };
export const isSized = (state: State): state is Sized => state.kind !== 'off' && state.preset !== undefined;

const pickOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T => (allowed.find((a) => a === value) ?? fallback);

/** What the globals say, with anything unknown (an old link, a typo) read as the safe value, and anything the device cannot do dropped. */
export const readState = (globals: Record<string, unknown> | undefined): State => {
  const g = globals ?? {};
  const kind = KINDS.find((k) => k === g[G_SIZE]);
  const frameValue = pickOf(g[G_FRAME], ['off', 'on', 'keyboard'] as const, 'off');
  const common = { frame: frameValue !== 'off', fullLength: frameValue === 'off' && pickOf(g[G_LENGTH], ['full', 'cropped'] as const, 'full') === 'full', camera: pickOf(g[G_CAMERA], ['left', 'right'] as const, 'left'), browserBar: pickOf(g[G_BAR], ['top', 'bottom'] as const, 'top') };
  const custom = g[G_SIZE] === 'custom';
  if (!kind && !custom) return { ...common, kind: 'off', preset: undefined, custom: false, keyboard: false, landscape: false, platform: 'web', style: 'home' };
  if (custom) {
    const preset = customPreset(g[G_W], g[G_H]);
    return { ...common, ...sizedRest(g, preset.kind, frameValue), kind: preset.kind, preset, custom: true, landscape: preset.w > preset.h };
  }
  const k = kind as DeviceKind;
  const picked = presetByKey(g[G_DEVICE]);
  const preset = picked && picked.kind === k ? picked : defaultPreset(k);
  const orientation = pickOf(g[G_ORIENTATION], ['auto', 'portrait', 'landscape'] as const, 'auto');
  return {
    ...common,
    ...sizedRest(g, k, frameValue),
    kind: k,
    preset,
    custom: false,
    landscape: orientation === 'auto' ? preset.w > preset.h : orientation === 'landscape'
  };
};

// What a sized state takes from the globals, the same for a preset and a custom size.
const sizedRest = (g: Record<string, unknown>, kind: DeviceKind, frameValue: 'off' | 'on' | 'keyboard') => ({
  keyboard: frameValue === 'keyboard' && kind !== 'desktop',
  // A desktop is always a web page.
  platform: kind === 'desktop' ? ('web' as const) : pickOf(g[G_PLATFORM], ['web', 'native'] as const, 'web'),
  style: pickOf(g[G_STYLE], STYLES[kind], STYLES[kind][0] ?? 'home')
});

/** The device's size as it stands: the longer side is the width when it lies on its side. */
export const orientedSize = (preset: Preset, landscape: boolean): { w: number; h: number } => {
  const long = Math.max(preset.w, preset.h);
  const short = Math.min(preset.w, preset.h);
  return landscape ? { w: long, h: short } : { w: short, h: long };
};

// ---- which settings apply, and why not ----

// the rules: a row that cannot apply to this size is not shown (Camera: a phone on its side; Browser bar: a phone on the
// web); a row that applies but needs the frame is greyed out with "Turn Frame on"; the Device row says "Not on desktop".
export type Row = 'style' | 'camera' | 'browserBar';
type RowReason = 'turnFrameOn' | 'notOnDesktop';
/** Is the row there at all for this state? */
export const rowShown = (row: Row, state: State): boolean => {
  if (state.kind === 'off') return row === 'style';
  if (row === 'camera') return state.kind === 'phone' && state.landscape;
  if (row === 'browserBar') return state.kind === 'phone' && state.platform === 'web';
  return true;
};
/** Why a shown row cannot be used right now (a key into WORDS.reasons), or undefined when it can. */
export const reasonOff = (row: Row, state: State): RowReason | undefined => {
  if (row === 'style' && state.kind === 'desktop') return 'notOnDesktop';
  if (!state.frame) return 'turnFrameOn';
  return undefined;
};

// ---- the geometry ----

export type Cutout = 'island' | 'notch' | 'hole' | null;
export type Rect = { x: number; y: number; w: number; h: number };

export type Layout = {
  kind: DeviceKind;
  framed: boolean;
  platform: Platform;
  style: Style;
  landscape: boolean;
  camera: Side;
  /** The camera cut-out of a phone: in the status bar when upright, on the camera's short side when on its side. */
  cutout: Cutout;
  /** Everything that is drawn: the device plus its bezel. The frame is drawn at this size. */
  outer: { w: number; h: number };
  /** The bezel around the device (0 for a desktop window and with the frame off) and the outer corner radius. */
  bezel: number;
  radius: number;
  /** The device itself, inside the bezel (its size is the preset's, turned if it lies on its side). */
  device: Rect;
  /** Heights of the status bar, the desktop window bar and the system bar at the bottom (0 where there is none). */
  status: number;
  bar: number;
  bottom: number;
  /** The parts, in the device's own coordinates (0, 0 is its top left corner). null where a part is not there. */
  parts: {
    status: Rect | null;
    /** The 3 buttons on a short side (a phone on its side). */
    nav: { rect: Rect; side: Side } | null;
    bottom: Rect | null;
    browser: { rect: Rect; position: BarPosition } | null;
    window: Rect | null;
    keyboard: (Rect & { homeInside: boolean }) | null;
  };
  /** Where the page goes, in outer coordinates; its size is the iframe's CSS size. */
  screen: Rect;
};

// Phone and tablet status bar and bottom bars (hyp: measured on common devices, check against a real one).
// A 390 wide phone has a notch (flush with the top); a wider one has an island; a phone with gesture bar or 3 buttons has a punch hole.
const STATUS_NOTCH = 47;
const STATUS_ISLAND = 59;
const STATUS_HOLE = 24;
const STATUS_TABLET = 32;
const HOME_PHONE = 34;
const HOME_PHONE_SIDE = 21;
const HOME_TABLET = 20;
const GESTURE = 24;
const BUTTONS = 48;
const TASKBAR = 56;
const WINDOW_BAR = 40;
const BROWSER_PHONE = 44; // 36 when on its side; plus a 1px line
const BROWSER_PHONE_SIDE = 36;
const BROWSER_TABLET = 36 + 44; // a tab strip and a toolbar, plus a 1px line
const KEYBOARD = 300;
const KEYBOARD_SIDE = 200;
const SHELL = {
  phone: { bezel: 12, radius: 56 },
  tablet: { bezel: 10, radius: 36 },
  desktop: { bezel: 0, radius: 10 }
} as const;

export const hasNotch = (w: number, h: number): boolean => Math.min(w, h) >= 380 && Math.min(w, h) < 393;

/** Where everything is for a state with a size picked. */
export const layoutOf = (state: Sized): Layout => {
  const { kind, preset, frame: framed, landscape, platform, style, camera } = state;
  const { w, h } = orientedSize(preset, landscape);
  const empty = { status: null, nav: null, bottom: null, browser: null, window: null, keyboard: null };
  const base = { kind, framed, platform, style, landscape, camera };
  if (!framed) {
    return {
      ...base, cutout: null, outer: { w, h }, bezel: 0, radius: 0, device: { x: 0, y: 0, w, h },
      status: 0, bar: 0, bottom: 0, parts: empty, screen: { x: 0, y: 0, w, h }
    };
  }
  const { bezel, radius } = SHELL[kind];
  const outer = { w: w + 2 * bezel, h: h + 2 * bezel };
  const device = { x: bezel, y: bezel, w, h };
  if (kind === 'desktop') {
    return {
      ...base, cutout: null, outer, bezel, radius, device, status: 0, bar: WINDOW_BAR, bottom: 0,
      parts: { ...empty, window: { x: 0, y: 0, w, h: WINDOW_BAR } },
      screen: { x: bezel, y: bezel + WINDOW_BAR, w, h: h - WINDOW_BAR }
    };
  }
  let cutout: Cutout = null;
  let status = 0;
  let bottom = 0;
  let navSide: Side | null = null;
  if (kind === 'tablet') {
    status = STATUS_TABLET;
    bottom = style === 'taskbar' ? TASKBAR : HOME_TABLET;
  } else if (style === 'home') {
    cutout = hasNotch(w, h) ? 'notch' : 'island';
    // On its side the status bar goes and the camera overlays the screen's edge (the page is not narrowed for it).
    status = landscape ? 0 : cutout === 'notch' ? STATUS_NOTCH : STATUS_ISLAND;
    bottom = landscape ? HOME_PHONE_SIDE : HOME_PHONE;
  } else {
    cutout = 'hole';
    status = STATUS_HOLE;
    bottom = style === 'buttons' ? BUTTONS : GESTURE;
    // 3 buttons on a phone on its side move to the short side away from the camera.
    if (style === 'buttons' && landscape) {
      navSide = camera === 'left' ? 'right' : 'left';
      bottom = 0;
    }
  }
  const x0 = navSide === 'left' ? BUTTONS : 0;
  const x1 = navSide === 'right' ? w - BUTTONS : w;
  const keyboard = state.keyboard;
  const homeInside = keyboard && style === 'home';
  // A small device (a custom size, the smallest phone on its side) keeps some page: the keyboard is never over 55% of it.
  const keyboardH = keyboard ? Math.min(landscape && kind === 'phone' ? KEYBOARD_SIDE : KEYBOARD, Math.floor(h * 0.55)) : 0;
  const browserH = platform === 'web' ? (kind === 'tablet' ? BROWSER_TABLET : landscape ? BROWSER_PHONE_SIDE : BROWSER_PHONE) + 1 : 0;
  const position: BarPosition = kind === 'tablet' ? 'top' : state.browserBar;
  // From the bottom up: the system bar, the keyboard (which takes a home line's room with it), the browser bar at the bottom.
  let floor = h - (homeInside ? 0 : bottom);
  const keyboardRect = keyboard ? { x: x0, y: floor - keyboardH, w: x1 - x0, h: keyboardH, homeInside } : null;
  if (keyboardRect) floor = keyboardRect.y;
  let ceiling = status;
  const browser = browserH ? { rect: { x: x0, y: position === 'top' ? ceiling : floor - browserH, w: x1 - x0, h: browserH }, position } : null;
  if (browser) position === 'top' ? (ceiling += browserH) : (floor -= browserH);
  return {
    ...base, cutout, outer, bezel, radius, device, status, bar: 0, bottom,
    parts: {
      status: status ? { x: 0, y: 0, w, h: status } : null,
      nav: navSide ? { rect: { x: navSide === 'left' ? 0 : w - BUTTONS, y: status, w: BUTTONS, h: h - status }, side: navSide } : null,
      bottom: bottom && !homeInside ? { x: 0, y: h - bottom, w, h: bottom } : null,
      browser,
      window: null,
      keyboard: keyboardRect
    },
    screen: { x: bezel + x0, y: bezel + ceiling, w: x1 - x0, h: floor - ceiling }
  };
};

/** The corner radii (top left, top right, bottom right, bottom left) the page needs: the device's own screen radius where the page touches two edges of the device. */
export const screenCorners = (layout: Layout): [number, number, number, number] => {
  if (!layout.framed) return [0, 0, 0, 0];
  const r = Math.max(0, layout.radius - layout.bezel);
  const { screen, device } = layout;
  const left = screen.x === device.x;
  const top = screen.y === device.y;
  const right = screen.x + screen.w === device.x + device.w;
  const bottom = screen.y + screen.h === device.y + device.h;
  return [top && left ? r : 0, top && right ? r : 0, bottom && right ? r : 0, bottom && left ? r : 0];
};


/** What the public event carries (see ScreenSizeEvent in index.ts). `w` and `h` are what the app sees: the iframe's CSS size. */
export const eventOf = (state: State): { w: number | null; h: number | null; kind: DeviceKind | 'off'; landscape: boolean; frame: boolean; device: string | null } => {
  if (!isSized(state)) return { w: null, h: null, kind: 'off', landscape: false, frame: state.frame, device: null };
  const { screen } = layoutOf(state);
  return { w: screen.w, h: screen.h, kind: state.kind, landscape: state.landscape, frame: state.frame, device: state.preset.key };
};

// ---- snap points (the width bar and the right edge stick to a breakpoint) ----

/** How far, in px on screen, a drag sticks to a breakpoint. */
export const SNAP_PX = 8;

/**
 * The device width to use for a dragged device width `w`: when the page it gives (the device width less `inset`, the room the bars
 * take at the sides) is within `tolerance` page px of a breakpoint, the device width that puts the page exactly on it. Else `w`.
 */
export const snapWidth = (w: number, marks: readonly number[], inset: number, tolerance: number): number => {
  const page = w - inset;
  let best: number | undefined;
  for (const bp of marks) if (Math.abs(page - bp) <= tolerance && (best === undefined || Math.abs(page - bp) < Math.abs(page - best))) best = bp;
  return best === undefined ? w : clampCustom(best + inset);
};
