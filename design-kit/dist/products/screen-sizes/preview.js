// src/products/screen-sizes/preview.ts
import { addons } from "storybook/preview-api";

// src/products/screen-sizes/adapter.ts
var STORYBOOK_OWN_SELECTOR = /(^|[\s>+~(])(\.sb-|#storybook-)/;
var PREVIEW_PADDED = "body.sb-main-padded";
var PREVIEW_BACKGROUND = "style#addon-backgrounds-color";

// src/products/screen-sizes/device.ts
var KINDS = ["phone", "tablet", "desktop"];
var PRESETS = [
  { key: "phone", kind: "phone", label: "Phone 390 \xD7 844", w: 390, h: 844 },
  { key: "phone-island", kind: "phone", label: "Phone 393 \xD7 852", w: 393, h: 852 },
  { key: "phone-large", kind: "phone", label: "Large phone 430 \xD7 932", w: 430, h: 932 },
  { key: "tablet", kind: "tablet", label: "Tablet 820 \xD7 1180", w: 820, h: 1180 },
  { key: "tablet-small", kind: "tablet", label: "Tablet 768 \xD7 1024", w: 768, h: 1024 },
  { key: "desktop", kind: "desktop", label: "Desktop 1440 \xD7 900", w: 1440, h: 900 },
  { key: "laptop", kind: "desktop", label: "Laptop 1280 \xD7 800", w: 1280, h: 800 },
  { key: "desktop-wide", kind: "desktop", label: "Wide desktop 1920 \xD7 1080", w: 1920, h: 1080 }
];
var presetsOf = (kind) => PRESETS.filter((p) => p.kind === kind);
var defaultPreset = (kind) => presetsOf(kind)[0];
var presetByKey = (key) => PRESETS.find((p) => p.key === key);
var G_SIZE = "screenSize";
var G_DEVICE = "screenDevice";
var G_FRAME = "screenFrame";
var G_PLATFORM = "screenPlatform";
var G_ORIENTATION = "screenOrientation";
var G_STYLE = "screenStyle";
var G_CAMERA = "screenCamera";
var G_BAR = "screenBrowserBar";
var G_W = "screenWidth";
var G_H = "screenHeight";
var G_THREE = "screenThree";
var G_LENGTH = "screenLength";
var INITIAL_GLOBALS = {
  [G_SIZE]: "phone",
  [G_DEVICE]: "auto",
  [G_FRAME]: "off",
  [G_PLATFORM]: "web",
  [G_ORIENTATION]: "auto",
  [G_STYLE]: "home",
  [G_CAMERA]: "left",
  [G_BAR]: "top",
  [G_W]: 390,
  [G_H]: 844,
  [G_THREE]: "off",
  [G_LENGTH]: "full"
};
var CUSTOM_MIN = 320;
var CUSTOM_MAX = 2560;
var clampCustom = (n) => {
  const v = typeof n === "string" ? Number(n) : n;
  return Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, Math.round(typeof v === "number" && Number.isFinite(v) ? v : CUSTOM_MIN)));
};
var kindOfCustom = (w, h) => w >= 1024 ? "desktop" : Math.min(w, h) < 600 ? "phone" : "tablet";
var customPreset = (w, h) => {
  const cw = clampCustom(w);
  const ch = clampCustom(h);
  return { key: "custom", kind: kindOfCustom(cw, ch), label: `Custom ${cw} \xD7 ${ch}`, w: cw, h: ch };
};
var sizeIsOn = (value) => value === "custom" || KINDS.some((k) => k === value);
var STYLES = { phone: ["home", "gesture", "buttons"], tablet: ["home", "taskbar"], desktop: [] };
var isSized = (state) => state.kind !== "off" && state.preset !== void 0;
var pickOf = (value, allowed, fallback) => allowed.find((a) => a === value) ?? fallback;
var readState = (globals) => {
  const g = globals ?? {};
  const kind = KINDS.find((k2) => k2 === g[G_SIZE]);
  const frameValue = pickOf(g[G_FRAME], ["off", "on", "keyboard"], "off");
  const common = { frame: frameValue !== "off", fullLength: frameValue === "off" && pickOf(g[G_LENGTH], ["full", "cropped"], "full") === "full", camera: pickOf(g[G_CAMERA], ["left", "right"], "left"), browserBar: pickOf(g[G_BAR], ["top", "bottom"], "top") };
  const custom = g[G_SIZE] === "custom";
  if (!kind && !custom) return { ...common, kind: "off", preset: void 0, custom: false, keyboard: false, landscape: false, platform: "web", style: "home" };
  if (custom) {
    const preset2 = customPreset(g[G_W], g[G_H]);
    return { ...common, ...sizedRest(g, preset2.kind, frameValue), kind: preset2.kind, preset: preset2, custom: true, landscape: preset2.w > preset2.h };
  }
  const k = kind;
  const picked = presetByKey(g[G_DEVICE]);
  const preset = picked && picked.kind === k ? picked : defaultPreset(k);
  const orientation = pickOf(g[G_ORIENTATION], ["auto", "portrait", "landscape"], "auto");
  return {
    ...common,
    ...sizedRest(g, k, frameValue),
    kind: k,
    preset,
    custom: false,
    landscape: orientation === "auto" ? preset.w > preset.h : orientation === "landscape"
  };
};
var sizedRest = (g, kind, frameValue) => ({
  keyboard: frameValue === "keyboard" && kind !== "desktop",
  // A desktop is always a web page.
  platform: kind === "desktop" ? "web" : pickOf(g[G_PLATFORM], ["web", "native"], "web"),
  style: pickOf(g[G_STYLE], STYLES[kind], STYLES[kind][0] ?? "home")
});
var orientedSize = (preset, landscape) => {
  const long = Math.max(preset.w, preset.h);
  const short = Math.min(preset.w, preset.h);
  return landscape ? { w: long, h: short } : { w: short, h: long };
};
var STATUS_NOTCH = 47;
var STATUS_ISLAND = 59;
var STATUS_HOLE = 24;
var STATUS_TABLET = 32;
var HOME_PHONE = 34;
var HOME_PHONE_SIDE = 21;
var HOME_TABLET = 20;
var GESTURE = 24;
var BUTTONS = 48;
var TASKBAR = 56;
var WINDOW_BAR = 40;
var BROWSER_PHONE = 44;
var BROWSER_PHONE_SIDE = 36;
var BROWSER_TABLET = 36 + 44;
var KEYBOARD = 300;
var KEYBOARD_SIDE = 200;
var SHELL = {
  phone: { bezel: 12, radius: 56 },
  tablet: { bezel: 10, radius: 36 },
  desktop: { bezel: 0, radius: 10 }
};
var hasNotch = (w, h) => Math.min(w, h) >= 380 && Math.min(w, h) < 393;
var layoutOf = (state) => {
  const { kind, preset, frame: framed, landscape, platform, style, camera } = state;
  const { w, h } = orientedSize(preset, landscape);
  const empty = { status: null, nav: null, bottom: null, browser: null, window: null, keyboard: null };
  const base = { kind, framed, platform, style, landscape, camera };
  if (!framed) {
    return {
      ...base,
      cutout: null,
      outer: { w, h },
      bezel: 0,
      radius: 0,
      device: { x: 0, y: 0, w, h },
      status: 0,
      bar: 0,
      bottom: 0,
      parts: empty,
      screen: { x: 0, y: 0, w, h }
    };
  }
  const { bezel, radius } = SHELL[kind];
  const outer = { w: w + 2 * bezel, h: h + 2 * bezel };
  const device = { x: bezel, y: bezel, w, h };
  if (kind === "desktop") {
    return {
      ...base,
      cutout: null,
      outer,
      bezel,
      radius,
      device,
      status: 0,
      bar: WINDOW_BAR,
      bottom: 0,
      parts: { ...empty, window: { x: 0, y: 0, w, h: WINDOW_BAR } },
      screen: { x: bezel, y: bezel + WINDOW_BAR, w, h: h - WINDOW_BAR }
    };
  }
  let cutout = null;
  let status = 0;
  let bottom = 0;
  let navSide = null;
  if (kind === "tablet") {
    status = STATUS_TABLET;
    bottom = style === "taskbar" ? TASKBAR : HOME_TABLET;
  } else if (style === "home") {
    cutout = hasNotch(w, h) ? "notch" : "island";
    status = landscape ? 0 : cutout === "notch" ? STATUS_NOTCH : STATUS_ISLAND;
    bottom = landscape ? HOME_PHONE_SIDE : HOME_PHONE;
  } else {
    cutout = "hole";
    status = STATUS_HOLE;
    bottom = style === "buttons" ? BUTTONS : GESTURE;
    if (style === "buttons" && landscape) {
      navSide = camera === "left" ? "right" : "left";
      bottom = 0;
    }
  }
  const x0 = navSide === "left" ? BUTTONS : 0;
  const x1 = navSide === "right" ? w - BUTTONS : w;
  const keyboard = state.keyboard;
  const homeInside = keyboard && style === "home";
  const keyboardH = keyboard ? Math.min(landscape && kind === "phone" ? KEYBOARD_SIDE : KEYBOARD, Math.floor(h * 0.55)) : 0;
  const browserH = platform === "web" ? (kind === "tablet" ? BROWSER_TABLET : landscape ? BROWSER_PHONE_SIDE : BROWSER_PHONE) + 1 : 0;
  const position = kind === "tablet" ? "top" : state.browserBar;
  let floor = h - (homeInside ? 0 : bottom);
  const keyboardRect = keyboard ? { x: x0, y: floor - keyboardH, w: x1 - x0, h: keyboardH, homeInside } : null;
  if (keyboardRect) floor = keyboardRect.y;
  let ceiling = status;
  const browser = browserH ? { rect: { x: x0, y: position === "top" ? ceiling : floor - browserH, w: x1 - x0, h: browserH }, position } : null;
  if (browser) position === "top" ? ceiling += browserH : floor -= browserH;
  return {
    ...base,
    cutout,
    outer,
    bezel,
    radius,
    device,
    status,
    bar: 0,
    bottom,
    parts: {
      status: status ? { x: 0, y: 0, w, h: status } : null,
      nav: navSide ? { rect: { x: navSide === "left" ? 0 : w - BUTTONS, y: status, w: BUTTONS, h: h - status }, side: navSide } : null,
      bottom: bottom && !homeInside ? { x: 0, y: h - bottom, w, h: bottom } : null,
      browser,
      window: null,
      keyboard: keyboardRect
    },
    screen: { x: bezel + x0, y: bezel + ceiling, w: x1 - x0, h: floor - ceiling }
  };
};

// src/products/screen-sizes/events.ts
var EVT_CSS_WIDTHS = `${"storybook-design-kit"}/screen-size-css-widths`;
var EVT_ZOOM = `${"storybook-design-kit"}/screen-size-zoom`;
var EVT_PAGE_EDGES = `${"storybook-design-kit"}/screen-size-page-edges`;
var EVT_PAGE_HEIGHT = `${"storybook-design-kit"}/screen-size-page-height`;
var EVT_CAN_PAN = `${"storybook-design-kit"}/screen-size-can-pan`;

// src/products/screen-sizes/zoom.ts
var wheelFactor = (e, clamp = 25) => {
  const dy = Math.max(-clamp, Math.min(clamp, e.deltaY * (e.deltaMode === 1 ? 16 : 1)));
  return Math.exp(-dy * 0.01);
};
var closest = (t, selector) => typeof t === "object" && t !== null && "closest" in t && typeof t.closest === "function" && Boolean(t.closest(selector));
var isTyping = (t) => closest(t, 'input, textarea, select, [contenteditable=""], [contenteditable="true"]');
var usesSpace = (t) => isTyping(t) || closest(t, 'button, a[href], summary, [role="button"], [role="switch"], [role="checkbox"], [role="tab"], [role="slider"]');
var zoomKey = (e) => !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey ? void 0 : e.code === "Digit1" ? "fit" : e.code === "Digit0" ? "actual" : void 0;

// src/products/screen-sizes/options.ts
var cleanWidths = (value) => Array.isArray(value) ? [...new Set(value.filter((n) => typeof n === "number" && Number.isFinite(n) && n > 0).map((n) => Math.round(n)))].sort((a, b) => a - b) : [];
var isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var readConfig = (option) => {
  const given = isObject(option) ? option : {};
  return { breakpoints: cleanWidths(given.breakpoints), start: given.start === "desktop" ? "desktop" : "phone" };
};
var widthsInMedia = (conditions) => {
  const found = [];
  const unit = (n, u) => Number(n) * (u === "px" ? 1 : 16);
  for (const text of conditions) {
    for (const m of text.matchAll(/(min|max)-width\s*:\s*([\d.]+)(px|em|rem)/g)) {
      const v = unit(m[2], m[3]);
      found.push(m[1] === "max" ? Math.ceil(v + 0.01) : v);
    }
    for (const m of text.matchAll(/width\s*(>=|>|<=|<)\s*([\d.]+)(px|em|rem)/g)) {
      const v = unit(m[2], m[3]);
      found.push(m[1] === "<=" || m[1] === ">" ? Math.ceil(v + 0.01) : v);
    }
  }
  return cleanWidths(found.filter((n) => n >= 200 && n <= 4e3)).filter((n, i, all) => n - (all[i - 1] ?? 0) > 1);
};
var onlyStorybookOwn = (selectors) => selectors.length > 0 && selectors.every((sel) => sel.split(",").every((part2) => STORYBOOK_OWN_SELECTOR.test(part2.trim())));
var atRest = (selector) => selector.replace(/(?<!\\)(::[\w-]+(\([^)]*\))?|:(before|after|hover|focus|focus-visible|focus-within|active|visited|target|checked|disabled|enabled|open|placeholder-shown)(?![\w-]))/g, ":is(*)");

// src/products/screen-sizes/settings.ts
var WINDOW_KEY = "__designKitScreenSizes";
var pageConfig = () => readConfig(window[WINDOW_KEY]);

// src/kit-ui/sheets.ts
var pageSheets = (adopted = false) => [...Array.from(document.styleSheets), ...adopted ? document.adoptedStyleSheets : []].filter((s) => {
  if (s.ownerNode?.id?.startsWith("kit-")) return false;
  try {
    return Boolean(s.cssRules);
  } catch {
    return false;
  }
});

// src/kit-ui/contrast.ts
var NAMES = {
  black: "#000000",
  white: "#ffffff",
  gray: "#808080",
  grey: "#808080",
  silver: "#c0c0c0",
  red: "#ff0000",
  maroon: "#800000",
  orange: "#ffa500",
  yellow: "#ffff00",
  olive: "#808000",
  lime: "#00ff00",
  green: "#008000",
  aqua: "#00ffff",
  cyan: "#00ffff",
  teal: "#008080",
  blue: "#0000ff",
  navy: "#000080",
  fuchsia: "#ff00ff",
  magenta: "#ff00ff",
  purple: "#800080"
};
var hslToRgb = (h, s, l) => {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
};
var part = (v, whole) => {
  const t = (v ?? "").trim();
  return t.endsWith("%") ? Number(t.slice(0, -1)) / 100 * whole : Number(t);
};
var times = (m, v) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
var gamma = (x) => Math.max(0, Math.min(255, 255 * (x <= 31308e-7 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)));
var OKLAB = [[1, 0.3963377774, 0.2158037573], [1, -0.1055613458, -0.0638541728], [1, -0.0894841775, -1.291485548]];
var LMS = [[4.0767416621, -3.3077115913, 0.2309699292], [-1.2684380046, 2.6097574011, -0.3413193965], [-0.0041960863, -0.7034186147, 1.707614701]];
var XYZ50 = [[3.1338561, -1.6168667, -0.4906146], [-0.9787684, 1.9161415, 0.033454], [0.0719453, -0.2289914, 1.4052427]];
var P3 = [[1.2249402, -0.2249402, 0], [-0.0420569, 1.0420569, 0], [-0.0196376, -0.0786361, 1.0982736]];
var modern = (s) => {
  const m = /^(oklch|oklab|lch|lab|color)\(\s*(?:(srgb|srgb-linear|display-p3)\s+)?([^()]*)\)$/.exec(s);
  if (!m || m[1] === "color" !== Boolean(m[2])) return null;
  const v = (m[3] ?? "").split(/[\s/]+/).filter(Boolean).map((x) => x === "none" ? "0" : x);
  if (v.length < 3) return null;
  const ok = m[1]?.startsWith("ok");
  const alpha = v[3] === void 0 ? 1 : part(v[3], 1);
  let rgb;
  if (m[2]) {
    const c = [part(v[0], 1), part(v[1], 1), part(v[2], 1)];
    rgb = m[2] === "srgb" ? c.map((x) => Math.max(0, Math.min(255, x * 255))) : (m[2] === "display-p3" ? times(P3, c.map((x) => lin(x * 255))) : c).map(gamma);
  } else {
    const L = part(v[0], ok ? 1 : 100);
    let a = part(v[1], ok ? 0.4 : m[1] === "lch" ? 150 : 125);
    let b = part(v[2]?.replace("deg", ""), ok ? 0.4 : 125);
    if (m[1]?.endsWith("lch")) [a, b] = [a * Math.cos(b * Math.PI / 180), a * Math.sin(b * Math.PI / 180)];
    if (ok) rgb = times(LMS, times(OKLAB, [L, a, b]).map((x) => x ** 3)).map(gamma);
    else {
      const y = (L + 16) / 116;
      const f = (t) => t > 6 / 29 ? t ** 3 : (t - 4 / 29) * 3 * (6 / 29) ** 2;
      rgb = times(XYZ50, [0.96422 * f(y + a / 500), f(y), 0.82521 * f(y - b / 200)]).map(gamma);
    }
  }
  return [...rgb, alpha].some(Number.isNaN) ? null : [rgb[0], rgb[1], rgb[2], Math.max(0, Math.min(1, alpha))];
};
var parseRgba = (c) => {
  let s = c.trim().toLowerCase();
  s = NAMES[s] ?? s;
  const hex = /^#([0-9a-f]{3,8})$/.exec(s);
  if (hex) {
    let h = hex[1] ?? "";
    if (h.length === 3 || h.length === 4) h = [...h].map((x) => x + x).join("");
    if (h.length !== 6 && h.length !== 8) return null;
    const n = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
  }
  const fn = /^(rgba?|hsla?)\(\s*([^)]*)\)$/.exec(s);
  if (!fn) return modern(s);
  const v = (fn[2] ?? "").split(/[\s,/]+/).filter(Boolean);
  if (v.length < 3) return null;
  const alpha = v[3] === void 0 ? 1 : Math.max(0, Math.min(1, part(v[3], 1)));
  let rgb;
  if (fn[1]?.startsWith("rgb")) rgb = [part(v[0], 255), part(v[1], 255), part(v[2], 255)];
  else rgb = hslToRgb((Number((v[0] ?? "").replace("deg", "")) % 360 + 360) % 360, part(v[1], 1), part(v[2], 1));
  if (rgb.some((x) => Number.isNaN(x)) || Number.isNaN(alpha)) return null;
  return [rgb[0], rgb[1], rgb[2], alpha];
};
var lin = (x) => {
  const v = x / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
var EVEN = Math.sqrt(1.05 * 0.05) - 0.05;

// src/design-system/tokens.ts
var colourOf = parseRgba;
var hex2 = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0");
var hexOf = (c) => `#${hex2(c[0])}${hex2(c[1])}${hex2(c[2])}${c[3] < 1 ? hex2(c[3] * 255) : ""}`;

// src/products/screen-sizes/preview.ts
var initialGlobals = { ...INITIAL_GLOBALS, [G_SIZE]: pageConfig().start };
var TAG_ATTR = "data-kit-screen-sizes";
var CSS = `${PREVIEW_PADDED} { padding: 0 !important; }
html { scrollbar-width: none; }
html::-webkit-scrollbar { display: none; }
html:hover { scrollbar-width: thin; }`;
var apply = (globals) => {
  const on = sizeIsOn(globals?.[G_SIZE]) || globals?.[G_THREE] === "frame";
  const tag = document.querySelector(`style[${TAG_ATTR}]`);
  if (on && !tag) {
    const style = document.createElement("style");
    style.setAttribute(TAG_ATTR, "");
    style.textContent = CSS;
    document.head.append(style);
  } else if (!on && tag) tag.remove();
  keepBackground(on);
};
var paints = (el) => {
  const s = getComputedStyle(el);
  return s.backgroundImage !== "none" || !/^(transparent|rgba\(.*, 0\))$/.test(s.backgroundColor);
};
var keepBackground = (on) => {
  const picked = document.querySelector(PREVIEW_BACKGROUND);
  if (!picked) return;
  picked.media = "not all";
  if (!on || ![document.documentElement, document.body].some(paints)) picked.media = "";
};
new MutationObserver(() => apply(docs ? void 0 : lastGlobals)).observe(document.head, { childList: true });
var selectorsIn = (rules) => Array.from(rules).flatMap((r) => r instanceof CSSStyleRule ? [r.selectorText] : r.cssRules ? selectorsIn(r.cssRules) : []);
var inUse = (selector) => {
  try {
    return Array.from(document.querySelectorAll(atRest(selector))).some((el) => !el.closest("[data-kit-around]"));
  } catch {
    return true;
  }
};
var mediaTexts = () => {
  const out = /* @__PURE__ */ new Set();
  const walk = (rules, parent = "") => {
    if (!rules) return;
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSMediaRule) {
        const text = rule.conditionText ?? rule.media.mediaText;
        const selectors = /width/.test(text) && !out.has(text) ? selectorsIn(rule.cssRules) : [];
        if (!onlyStorybookOwn(selectors) && (selectors.length ? selectors.some(inUse) : parent && /width/.test(text) && inUse(parent))) out.add(text);
      }
      const inner = rule.cssRules;
      if (inner?.length) walk(inner, rule instanceof CSSStyleRule ? rule.selectorText : parent);
    }
  };
  for (const sheet of pageSheets()) walk(sheet.cssRules);
  return [...out];
};
var colourAt = (y) => {
  let out = [0, 0, 0];
  let left = 1;
  const add = (c, a) => {
    out = out.map((v, i) => v + (c[i] ?? 0) * a * left);
    left *= 1 - a;
  };
  for (const el of document.elementsFromPoint(4, y)) {
    const c = colourOf(getComputedStyle(el).backgroundColor);
    if (c) add(c, c[3]);
    if (left < 0.01) break;
  }
  add([255, 255, 255], 1);
  return hexOf([...out, 1]);
};
var docs = false;
var lastGlobals;
var decorators = [
  (story, context) => {
    docs = context.viewMode === "docs";
    lastGlobals = context.globals;
    apply(docs ? void 0 : context.globals);
    return story();
  }
];
try {
  const channel = addons.getChannel();
  const UNSENT = "unsent";
  let sentWidths = UNSENT;
  const tellWidths = () => {
    const widths = widthsInMedia(mediaTexts());
    const text = widths.join(",");
    if (text === sentWidths) return;
    sentWidths = text;
    channel.emit(EVT_CSS_WIDTHS, widths);
  };
  const sized = () => !docs && sizeIsOn(lastGlobals?.[G_SIZE]);
  const send = (a) => channel.emit(EVT_ZOOM, a);
  window.addEventListener(
    "wheel",
    (e) => {
      if (!sized()) return;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        send({ kind: "zoom", factor: wheelFactor(e), x: e.clientX, y: e.clientY });
        return;
      }
      const el = document.scrollingElement ?? document.documentElement;
      if (el.scrollHeight <= el.clientHeight + 1) send({ kind: "pan", dx: e.deltaX, dy: e.deltaY });
    },
    { passive: false, capture: true }
  );
  let canPan = false;
  let space = false;
  let drag;
  const letGo = () => {
    if (space) send({ kind: "space", on: false });
    space = false;
    drag = void 0;
  };
  channel.on(EVT_CAN_PAN, (on) => {
    canPan = Boolean(on);
    if (!canPan) letGo();
  });
  window.addEventListener("keydown", (e) => {
    const at = e.composedPath()[0] ?? null;
    if (!sized() || isTyping(at)) return;
    const k = zoomKey(e);
    if (k) {
      e.preventDefault();
      send({ kind: k });
    } else if (e.code === "Space" && canPan && !e.repeat && !usesSpace(at) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      space = true;
      send({ kind: "space", on: true });
    }
  });
  window.addEventListener("keyup", (e) => e.code === "Space" && letGo());
  window.addEventListener("blur", letGo);
  window.addEventListener(
    "mousedown",
    (e) => {
      if (!sized() || !canPan || !(e.button === 1 || space && e.button === 0)) return;
      e.preventDefault();
      drag = { x: e.screenX, y: e.screenY };
    },
    true
  );
  window.addEventListener("mousemove", (e) => {
    if (!drag) return;
    if (e.buttons === 0) return void (drag = void 0);
    send({ kind: "pan", dx: drag.x - e.screenX, dy: drag.y - e.screenY });
    drag = { x: e.screenX, y: e.screenY };
  });
  window.addEventListener("mouseup", () => drag = void 0);
  let sentHeight = -1;
  const pageHeight = () => {
    const state = readState(lastGlobals);
    const own = isSized(state) ? layoutOf(state).screen.h : 0;
    const frame = window.frameElement;
    if (!own || !frame || window.innerHeight <= own) return document.documentElement.scrollHeight;
    const was = frame.getAttribute("style");
    frame.style.setProperty("height", `${own}px`, "important");
    const h = document.documentElement.scrollHeight;
    if (was === null) frame.removeAttribute("style");
    else frame.setAttribute("style", was);
    return h;
  };
  const tellHeight = () => {
    if (docs || !sizeIsOn(lastGlobals?.[G_SIZE])) return;
    const h = Math.ceil(pageHeight());
    if (h === sentHeight) return;
    sentHeight = h;
    channel.emit(EVT_PAGE_HEIGHT, h);
  };
  try {
    const watch = new ResizeObserver(() => tellHeight());
    watch.observe(document.documentElement);
    if (document.body) watch.observe(document.body);
  } catch {
  }
  let sentEdges = "";
  let edgesTimer = 0;
  const tellEdges = () => {
    if (docs || !sizeIsOn(lastGlobals?.[G_SIZE])) return;
    const edges = { top: colourAt(1), bottom: colourAt(window.innerHeight - 2) };
    if (JSON.stringify(edges) === sentEdges) return;
    sentEdges = JSON.stringify(edges);
    channel.emit(EVT_PAGE_EDGES, edges);
  };
  const edgesLater = () => {
    window.clearTimeout(edgesTimer);
    edgesTimer = window.setTimeout(tellEdges, 150);
  };
  new MutationObserver(edgesLater).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "style", "data-theme", "data-kit-mode"] });
  window.addEventListener("scroll", edgesLater, { passive: true, capture: true });
  window.addEventListener("resize", edgesLater);
  document.addEventListener("transitionend", edgesLater);
  channel.on("globalsUpdated", (e) => {
    if (e?.globals) lastGlobals = e.globals;
    apply(docs ? void 0 : lastGlobals);
  });
  channel.on("docsRendered", () => (docs = true, apply(void 0)));
  channel.on("storyRendered", () => {
    docs = false;
    apply(lastGlobals);
    sentWidths = UNSENT;
    tellWidths();
    window.setTimeout(tellWidths, 500);
    sentEdges = "";
    edgesLater();
    sentHeight = -1;
    tellHeight();
    window.setTimeout(tellHeight, 300);
  });
} catch {
}
export {
  decorators,
  initialGlobals
};
