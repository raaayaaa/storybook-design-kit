// src/products/layout-guides/preview.ts
import { addons } from "storybook/preview-api";
import { STORY_RENDERED } from "storybook/internal/core-events";

// src/kit-ui/colours.ts
var KIT = {
  /** Storybook's own Background choices, when the project sets none. Light is the canvas until another is picked. */
  backgrounds: { light: { value: "#F8F8F8" }, dark: { value: "#333333" } },
  /** Text and marks drawn on the light canvas (breakpoint numbers, 3 sizes names). */
  inkLight: "#2E3438",
  /** The drag grips on a custom size's screen edges, in a light host. */
  gripLight: "#4A5560",
  /** Journeys map on a light canvas. On a dark one it takes the theme's colours. */
  map: {
    frame: "#FFFFFF",
    ink: "#2B2622",
    main: "#8A8580",
    back: "#B9B3AC",
    card: "#2B2622",
    cardSub: "#E8E2DB",
    shadow: "0 0 0 3px #FFFFFF, 0 6px 22px rgba(43, 38, 34, 0.18)",
    shadowDark: "0 2px 8px rgba(0, 0, 0, 0.45)",
    lift: "0 1px 3px rgba(43, 38, 34, 0.25)",
    /** Lines from a state, one colour each. */
    paths: ["#12675F", "#A84B0F", "#7A5600"],
    /** "Updating…" on an older picture. */
    updatingBg: "#FFF3E0",
    updatingInk: "#6B3D00"
  },
  /** The journey map's cards that are no screen: one colour for each kind. */
  cards: { start: "#7FD1AE", end: "#B9B3AC", outside: "#9CC3E6", decision: "#F2C261", none: "#C9C4BE", note: "#F4D94F", problem: "#F29A8E", other: "#C3A9F0" },
  /** Click-through: the short note over a screen (light or dark, the opposite of the screen behind it) and the Back chip. */
  click: { toastDark: "#1A1A1A", toastLight: "#F2F2F2", chipBg: "#FFFFFF", chipLine: "#767676", chipInk: "#1A1A1A", shadow: "rgba(0, 0, 0, 0.3)" },
  /** Layout guides over a screen: margins and padding (pink), the space outside a capped content column (blue), the label. */
  guides: { line: "#D6007A", tint: "rgba(214, 0, 122, 0.13)", cap: "#1F6FEB", capTint: "rgba(31, 111, 235, 0.08)", labelBg: "rgba(26, 26, 26, 0.9)", labelInk: "#FFFFFF" },
  /** Edit mode's notes: the numbered pins on a screen. */
  note: { pin: "#B45309", done: "#6B7280", text: "#FFFFFF", ring: "#FFFFFF" },
  /** Storybook's own outline blue, round the component under the pointer in Edit mode. */
  outline: "#2980B9",
  /** The edit band across the top while editing. */
  band: { bg: "#16213E", text: "#F2F5FB", quiet: "#B9C4DC", line: "#34446E", accent: "#8FB4FF", focus: "#FFFFFF" },
  /** Screen sizes: the drawn device round a sized screen (shell, bars, browser, keyboard). */
  device: {
    shell: "#1A1A1A",
    camera: "#000000",
    screen: "#FFFFFF",
    windowDot: "rgba(128, 128, 128, 0.55)",
    light: {
      ink: "#1A1A1A",
      bar: "#FFFFFF",
      browser: { bg: "#F1F3F4", pill: "#E3E6E9", ink: "#5F6368", text: "#3C3B3A", line: "#D6D4D2", strip: "#E3E6E9", tab: "#FFFFFF" },
      window: { bg: "#DEE1E6", edge: "#C8CBD0", pill: "#FFFFFF", text: "#3C4043" },
      keys: { bg: "#D3D6DC", key: "#FFFFFF", fn: "#AEB3BC", text: "#1A1A1A" },
      unframed: "0 0 0 1px rgba(0, 0, 0, 0.14), 0 8px 28px rgba(0, 0, 0, 0.18)",
      desktop: "0 0 0 1px #B8BCC2, 0 14px 44px rgba(0, 0, 0, 0.28)",
      phone: "0 14px 44px rgba(0, 0, 0, 0.35)"
    },
    dark: {
      ink: "#F2F2F2",
      bar: "#121214",
      browser: { bg: "#1F1F22", pill: "rgba(255, 255, 255, 0.16)", ink: "#E8EAED", text: "#E8EAED", line: "rgba(255, 255, 255, 0.12)", strip: "rgba(0, 0, 0, 0.28)", tab: "rgba(255, 255, 255, 0.16)" },
      window: { bg: "#1C1C1E", edge: "#000000", pill: "#2B2B2E", text: "#C8CBD0" },
      keys: { bg: "#2A2A2C", key: "#5B5B5F", fn: "#3D3D40", text: "#F2F2F2" },
      unframed: "0 0 0 1px rgba(255, 255, 255, 0.18), 0 8px 28px rgba(0, 0, 0, 0.18)",
      desktop: "0 0 0 1px #000000, 0 14px 44px rgba(0, 0, 0, 0.28)",
      phone: "0 0 0 1px rgba(255, 255, 255, 0.16), 0 14px 44px rgba(0, 0, 0, 0.35)"
    }
  },
  /** A small menu floating over the board. */
  menuShadow: "0 4px 16px rgba(0, 0, 0, 0.35)",
  /** Accessibility: the marks drawn on the screen. */
  a11y: {
    /** A problem outlined on the screen (tap target too small, no focus ring, can't reach), with white words on its label. */
    problem: "#BD0032",
    problemText: "#FFFFFF",
    /** Focus order: the dashed line and the numbered badge's ring and number; the badge is white. */
    focusInk: "#1F2937",
    focusBadge: "#FFFFFF",
    /** Forced colours (an approximation of a high-contrast palette): page, text, links, disabled, focus. */
    forced: { bg: "#000000", text: "#FFFFFF", link: "#FFFF00", disabled: "#3FF23F", focus: "#1AEBFF" }
  },
  /** Design check: an issue outlined on the screen, with white words on its tag (violet: apart from Accessibility's red). */
  design: { issue: "#6D28D9", issueText: "#FFFFFF" },
  /** Review mode: the note shown in place of a story. */
  noteBg: "#FFFFFF",
  noteInk: "#1A1A1A"
};

// src/products/layout-guides/find.ts
var DEPTH = 16;
var MAX_NODES = 2e3;
var px = (v) => parseFloat(v) || 0;
var kids = (n) => Array.from(n.children);
var findLayout = (page2, styleOf) => {
  const pr = page2.getBoundingClientRect();
  if (!pr.width || !pr.height) return {};
  const out = {};
  let short;
  let level = [page2];
  let seen = 0;
  for (let d = 0; d < DEPTH && level.length && !(out.cap && out.pad) && seen < MAX_NODES; d++) {
    for (const n of level) {
      if (++seen > MAX_NODES) break;
      const s = styleOf(n);
      const r = n.getBoundingClientRect();
      if (!out.cap && s.maxWidth.endsWith("px") && px(s.maxWidth) > 0 && r.width < pr.width - 1 && r.width > 0)
        out.cap = { left: r.left, top: r.top, width: r.width, height: r.height, maxWidth: px(s.maxWidth) };
      const p = { left: px(s.paddingLeft), right: px(s.paddingRight), top: px(s.paddingTop), bottom: px(s.paddingBottom) };
      if (!out.pad && (p.left || p.right || p.top || p.bottom) && r.width >= Math.min(pr.width, out.cap?.width ?? pr.width) * 0.8) {
        const pad = { box: { left: r.left, top: r.top, width: r.width, height: r.height }, ...p };
        if (r.height >= pr.height * 0.4) out.pad = pad;
        else short ??= pad;
      }
    }
    level = level.flatMap(kids);
  }
  out.pad ??= short;
  return out;
};
var found = (l) => Boolean(l.cap || l.pad);

// src/products/layout-guides/shared.ts
var GLOBAL_KEY = "layoutGuides";
var EVT_FOUND = `${"storybook-design-kit"}/layout-guides/found`;

// src/kit-ui/sizes.ts
var TEXT = { tiny: 11, small: 12, body: 13, title: 14, map: 18, page: 22, board: 28 };
var CORNER = { small: 4, medium: 6, card: 10, frame: 14, pill: 999 };
var SPACE = { hair: 2, tiny: 4, small: 6, medium: 8, row: 10, card: 12, large: 16, section: 24, page: 48 };

// src/kit-ui/font.ts
var FAMILY = "Design Kit Sans";
var SCREEN_FONT = `"${FAMILY}", system-ui, sans-serif`;
if (typeof document !== "undefined" && document.fonts && ![...document.fonts].some((f) => f.family.includes(FAMILY)))
  for (const [weight, file] of [["400", "regular"], ["700", "bold"]])
    document.fonts.add(new FontFace(FAMILY, `url(./sb-common-assets/nunito-sans-${file}.woff2)`, { weight }));

// src/kit-ui/react.ts
var fiberOf = (el) => {
  try {
    const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
    return key ? el[key] ?? null : null;
  } catch {
    return null;
  }
};
var FRAME = /\((?:https?:\/\/[^/\s)]+)?(\/[^\s?):]+)(?:\?[^\s:)]*)?:\d+:\d+\)|at (?:https?:\/\/[^/\s]+)?(\/[^\s?:]+)(?:\?[^\s:]*)?:\d+:\d+$/;
var NOT_OURS = /node_modules|\/@fs\/|react-dom|react\.development|jsx-dev-runtime|\.vite\/deps/;
var fileOfFiber = (f, skip = NOT_OURS) => {
  const stack = f._debugStack?.stack;
  if (typeof stack === "string")
    for (const line of stack.split("\n").slice(1)) {
      const m = FRAME.exec(line.trim());
      const file = m?.[1] ?? m?.[2] ?? "";
      if (file && !skip.test(file)) return file;
    }
  return f._debugSource?.fileName ?? "";
};
var LIBRARY = /node_modules|react-dom|react\.development|jsx-dev-runtime|\/deps\//;
var writerOf = (el) => {
  for (let f = fiberOf(el); f && f.stateNode !== el.parentElement; f = f.return) {
    const file = fileOfFiber(f, LIBRARY);
    if (file) return file;
  }
  return "";
};
var screenOf = (root) => {
  const inner = (el) => [...el.children].sort((a, b) => b.querySelectorAll("*").length - a.querySelectorAll("*").length)[0];
  let screen = root;
  for (let el = inner(root), i = 0; el && i < 24; el = inner(el), i++) {
    const file = writerOf(el);
    const next = inner(el);
    if (/\/\.storybook[\w-]*\//.test(file) || /\.stories\./.test(file) && el.childElementCount === 1) screen = next ?? screen;
    else if (file) break;
  }
  for (let el = inner(screen); el && screen.getBoundingClientRect().width === 0; el = inner(el)) screen = el;
  return screen;
};

// src/products/layout-guides/preview.ts
var MARK = "data-kit-layout-guides";
var G = KIT.guides;
var on = false;
var page = () => {
  const root = document.getElementById("storybook-root");
  return root && screenOf(root);
};
var read = () => {
  const root = page();
  return root ? findLayout(root, (n) => getComputedStyle(n)) : {};
};
var clear = () => document.querySelectorAll(`[${MARK}]`).forEach((n) => n.remove());
var draw = (l) => {
  clear();
  const root = page();
  if (!root || !found(l)) return;
  const a = root.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.setAttribute(MARK, "");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = `position:absolute;left:${a.left + scrollX}px;top:${a.top + scrollY}px;width:${a.width}px;height:${a.height}px;overflow:hidden;pointer-events:none;z-index:2147483646`;
  const box = (b, css) => {
    if (b.width <= 0 || b.height <= 0) return;
    const el = document.createElement("div");
    el.style.cssText = `position:absolute;box-sizing:border-box;left:${b.left - a.left}px;top:${b.top - a.top}px;width:${b.width}px;height:${b.height}px;${css}`;
    layer.append(el);
  };
  const { cap, pad } = l;
  if (cap) {
    box({ left: a.left, top: a.top, width: cap.left - a.left, height: a.height }, `background:${G.capTint};border-right:1px dashed ${G.cap}`);
    box({ left: cap.left + cap.width, top: a.top, width: a.left + a.width - cap.left - cap.width, height: a.height }, `background:${G.capTint};border-left:1px dashed ${G.cap}`);
  }
  if (pad) {
    const p = pad.box;
    box({ left: p.left, top: p.top, width: pad.left, height: p.height }, `background:${G.tint};border-right:1px solid ${G.line}`);
    box({ left: p.left + p.width - pad.right, top: p.top, width: pad.right, height: p.height }, `background:${G.tint};border-left:1px solid ${G.line}`);
    const colL = p.left + pad.left, colW = p.width - pad.left - pad.right;
    box({ left: colL, top: p.top, width: colW, height: pad.top }, `background:${G.tint};border-bottom:1px solid ${G.line}`);
    box({ left: colL, top: p.top + p.height - pad.bottom, width: colW, height: pad.bottom }, `background:${G.tint};border-top:1px solid ${G.line}`);
  }
  const col = pad ? pad.box.width - pad.left - pad.right : cap?.width ?? a.width;
  const lines = [
    `${Math.round(a.width)} px wide`,
    ...pad ? [`Margins ${pad.left === pad.right ? pad.left : `${pad.left} / ${pad.right}`} \xB7 top ${pad.top} \xB7 bottom ${pad.bottom}`] : [],
    `Column ${Math.round(col)} px${cap ? ` (up to ${cap.maxWidth})` : ""}`
  ];
  const label = document.createElement("div");
  lines.forEach((t, i) => {
    const line = document.createElement("div");
    line.textContent = t;
    if (i === 0) line.style.fontWeight = "700";
    label.append(line);
  });
  const left = Math.max(8, (pad ? pad.box.left + pad.left : cap?.left ?? a.left) - a.left);
  label.style.cssText = `position:absolute;left:${left}px;bottom:8px;max-width:${a.width - 16}px;padding:${SPACE.small}px ${SPACE.row}px;border-radius:${CORNER.medium}px;background:${G.labelBg};color:${G.labelInk};font:500 ${TEXT.small}px/1.45 ${SCREEN_FONT}`;
  layer.append(label);
  document.body.append(layer);
};
var listening = false;
var channel = () => {
  try {
    const ch = addons.getChannel();
    if (!listening) {
      listening = true;
      ch.on(STORY_RENDERED, update);
    }
    return ch;
  } catch {
    return void 0;
  }
};
var frame = 0;
function update() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const l = read();
    channel()?.emit(EVT_FOUND, { found: found(l) });
    if (on) draw(l);
    else clear();
  });
}
var decorators = [
  (story, context) => {
    on = context.globals?.[GLOBAL_KEY] === "on";
    update();
    return story();
  }
];
addEventListener("resize", update);
addEventListener("scroll", update, { passive: true });
var initialGlobals = { [GLOBAL_KEY]: "off" };
export {
  decorators,
  initialGlobals
};
