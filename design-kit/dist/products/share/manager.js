// src/products/share/manager.tsx
import React5 from "react";
import { addons as addons2, useGlobals, useStorybookApi } from "storybook/manager-api";

// src/kit-ui/icons.tsx
import React from "react";
var KIT_ICONS = {
  phone: ["M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-16a2 2 0 0 1 2 -2z", "M12 18h.01"],
  contrast: ["M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0", "M12 18a6 6 0 0 0 0-12v12z"],
  eye: ["M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0", "M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"],
  scan: ["M3 7V5a2 2 0 0 1 2-2h2", "M17 3h2a2 2 0 0 1 2 2v2", "M21 17v2a2 2 0 0 1-2 2h-2", "M7 21H5a2 2 0 0 1-2-2v-2"],
  a11y: ["m15 17-3-3", "M8 10s2 1 4 1 4-1 4-1", "m9 17 3-3v-3", "M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0", "M11.5 7a0.5 0.5 0 1 0 1 0a0.5 0.5 0 1 0 -1 0"],
  globe: ["M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0", "M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20", "M2 12h20"],
  list: ["M3 5h.01", "M3 12h.01", "M3 19h.01", "M8 5h13", "M8 12h13", "M8 19h13"],
  type: ["M12 4v16", "M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2", "M9 20h6"],
  frame: ["M22 6H2", "M22 18H2", "M6 2v20", "M18 2v20"],
  move: ["M12 2v20", "m15 19-3 3-3-3", "m19 9 3 3-3 3", "M2 12h20", "m5 9-3 3 3 3", "m9 5 3-3 3 3"],
  chevDown: ["m6 9 6 6 6-6"],
  chevRight: ["m9 18 6-6-6-6"],
  // toolbar and edit band
  construction: ["M3 6h18a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-18a1 1 0 0 1 -1 -1v-6a1 1 0 0 1 1 -1z", "M17 14v7", "M7 14v7", "M17 3v3", "M7 3v3", "M10 14 2.3 6.3", "m14 6 7.7 7.7", "m8 6 8 8"],
  pointer: ["M22 14a8 8 0 0 1-8 8", "M18 11v-1a2 2 0 0 0-2-2a2 2 0 0 0-2 2", "M14 10V9a2 2 0 0 0-2-2a2 2 0 0 0-2 2v1", "M10 9.5V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v10", "M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"],
  qrCode: ["M4 3h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z", "M17 3h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z", "M4 16h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z", "M21 16h-3a2 2 0 0 0-2 2v3", "M21 21v.01", "M12 7v3a2 2 0 0 1-2 2H7", "M3 12h.01", "M12 3h.01", "M12 16v.01", "M16 12h1", "M21 12v.01", "M12 21v-1"],
  undo: ["M9 14 4 9l5-5", "M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"],
  redo: ["m15 14 5-5-5-5", "M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13"],
  // guide page, 3 sizes, placeholders
  book: ["M12 5v16", "M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z"],
  map: ["M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z", "M15 5.764v15", "M9 3.236v15"],
  zoomIn: ["M3 11a8 8 0 1 0 16 0a8 8 0 1 0 -16 0", "M21 21l-4.35-4.35", "M11 8v6", "M8 11h6"],
  devices: ["M10 14v4", "M18 5a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h7", "M7 18h4", "M17 9h3a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-3a2 2 0 0 1 -2 -2v-8a2 2 0 0 1 2 -2z"],
  palette: ["M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z", "M13 6.5a0.5 0.5 0 1 0 1 0a0.5 0.5 0 1 0 -1 0", "M17 10.5a0.5 0.5 0 1 0 1 0a0.5 0.5 0 1 0 -1 0", "M6 12.5a0.5 0.5 0 1 0 1 0a0.5 0.5 0 1 0 -1 0", "M8 7.5a0.5 0.5 0 1 0 1 0a0.5 0.5 0 1 0 -1 0"],
  stickyNote: ["M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z", "M15 3v5a1 1 0 0 0 1 1h5"],
  triangleAlert: ["m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3", "M12 9v4", "M12 17h.01"],
  bot: ["M12 8V4H8", "M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z", "M2 14h2", "M20 14h2", "M15 13v2", "M9 13v2"],
  arrowUpRight: ["M7 7h10v10", "M7 17 17 7"],
  check: ["M20 6 9 17l-5-5"],
  pencil: ["M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z", "m15 5 4 4"],
  squarePen: ["M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7", "M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"],
  // the map's cards
  play: ["M6 3L20 12L6 21L6 3z"],
  flag: ["M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z", "M4 22L4 15"],
  logOut: ["M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4", "M16 17L21 12L16 7", "M21 12L9 12"],
  split: ["M16 3h5v5", "M8 3H3v5", "M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3", "m15 9 6-6"],
  imageOff: ["M2 2L22 22", "M10.41 10.41a2 2 0 1 1-2.83-2.83", "M13.5 13.5L6 21", "M18 12L21 15", "M3.59 3.59A1.99 1.99 0 0 0 3 5v14a2 2 0 0 0 2 2h14c.55 0 1.052-.22 1.41-.59", "M21 15V5a2 2 0 0 0-2-2H9"],
  layers: ["m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z", "m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65", "m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"]
};

// src/kit-ui/panel.tsx
import React2, { useLayoutEffect as useLayoutEffect2, useState } from "react";

// src/kit-ui/style-tag.ts
import { useLayoutEffect } from "react";
var useStyleTag = (id, text) => useLayoutEffect(() => {
  let tag = document.getElementById(id);
  if (!tag) {
    tag = document.createElement("style");
    tag.id = id;
    document.head.append(tag);
  }
  if (tag.textContent !== text) tag.textContent = text;
}, [id, text]);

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
var parseColor = (c) => {
  const p = parseRgba(c);
  return p ? [p[0], p[1], p[2]] : null;
};
var over = (top, under) => [
  top[0] * top[3] + under[0] * (1 - top[3]),
  top[1] * top[3] + under[1] * (1 - top[3]),
  top[2] * top[3] + under[2] * (1 - top[3])
];
var seenOn = (fg, bg) => over(fg, over(bg, [255, 255, 255]));
var toHex = (c) => `#${c.map(
  (x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")
).join("")}`;
var lin = (x) => {
  const v = x / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
var lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
var contrast = (a, b) => {
  const x = parseRgba(a);
  const y = parseRgba(b);
  if (!x || !y) return 0;
  const [p, q] = [lum(seenOn(x, y)), lum(over(y, [255, 255, 255]))];
  return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05);
};
var mix = (a, b, t) => {
  const x = parseColor(a);
  const y = parseColor(b);
  if (!x || !y) return a;
  return toHex(x.map((v, i) => v + ((y[i] ?? v) - v) * t));
};
var EVEN = Math.sqrt(1.05 * 0.05) - 0.05;
var ensureContrast = (fg, bg, toward, min = 4.5) => {
  const f = parseRgba(fg);
  const b = parseRgba(bg);
  if (!f || !b) return fg;
  if (contrast(fg, bg) >= min) return fg;
  const solid = toHex(seenOn(f, b));
  const card = over(b, [255, 255, 255]);
  const end = parseColor(toward) ? toward : lum(card) < EVEN ? "#ffffff" : "#000000";
  for (let t = 0.02; t <= 1.0001; t += 0.02) {
    const c = mix(solid, end, t);
    if (contrast(c, bg) >= min) return c;
  }
  const [bw, ww] = [contrast("#000000", bg), contrast("#ffffff", bg)];
  const best = bw >= ww ? "#000000" : "#ffffff";
  return contrast(best, bg) > contrast(end, bg) ? best : end;
};

// src/kit-ui/ui.ts
import { AddonPanel, Badge, Popover, PopoverProvider, TooltipNote, TooltipProvider } from "storybook/internal/components";
import { useTheme } from "storybook/theming";

// src/kit-ui/theme.ts
var FALLBACK = {
  app: "#F6F9FC",
  content: "#FFFFFF",
  text: "#2E3438",
  muted: "#73828C",
  border: "hsla(203, 50%, 30%, 0.15)",
  accent: "#029CFD",
  warning: "#E69D00",
  warningText: "#A15C20",
  white: "#FFFFFF",
  font: '"Nunito Sans", system-ui, sans-serif',
  mono: "ui-monospace, Menlo, Consolas, monospace"
};
var HOST_FONT = FALLBACK.font;
var panelLook = (t) => {
  const app = t?.background?.app ?? FALLBACK.app;
  const card = t?.background?.content ?? FALLBACK.content;
  const line = t?.appBorderColor ?? FALLBACK.border;
  const accent = t?.color?.secondary ?? FALLBACK.accent;
  const text = t?.color?.defaultText ?? FALLBACK.text;
  const light = contrast(app, FALLBACK.white) < 3;
  const well = light ? app : mix(app, "black", 0.2);
  const muted = ensureContrast(ensureContrast(t?.textMutedColor ?? FALLBACK.muted, card, text, 4.5), well, text, 4.5);
  const warn = t?.color?.warning ?? FALLBACK.warning;
  const warnBg = mix(card, warn, 0.1);
  const warnInk = t?.color?.warningText ?? FALLBACK.warningText;
  return {
    card,
    line,
    rowLine: `color-mix(in srgb, ${line} 60%, transparent)`,
    well,
    field: light ? card : well,
    segOff: light ? text : muted,
    text,
    muted,
    accent,
    accentText: ensureContrast(accent, card, text, 4.5),
    onAccent: FALLBACK.white,
    warn,
    warnBg,
    // the darker warning colour on a light card, the bright one on a dark card
    warnText: ensureContrast(contrast(warn, warnBg) > contrast(warnInk, warnBg) ? warn : warnInk, warnBg, text, 4.5),
    font: t?.typography?.fonts?.base ?? FALLBACK.font,
    mono: t?.typography?.fonts?.mono ?? FALLBACK.mono
  };
};
var usePanel = () => panelLook(useTheme());

// src/kit-ui/sizes.ts
var TEXT = { tiny: 11, small: 12, body: 13, title: 14, map: 18, page: 22, board: 28 };
var CORNER = { small: 4, medium: 6, card: 10, frame: 14, pill: 999 };
var SPACE = { hair: 2, tiny: 4, small: 6, medium: 8, row: 10, card: 12, large: 16, section: 24, page: 48 };

// src/kit-ui/panel.tsx
var Muted = ({ children, small }) => {
  const P = usePanel();
  return /* @__PURE__ */ React2.createElement("span", { style: { fontSize: small ? TEXT.small : TEXT.body, lineHeight: small ? "16px" : "18px", color: P.muted, overflowWrap: "anywhere" } }, children);
};
var QuietButton = ({
  children,
  onClick,
  pressed,
  expanded,
  disabled
}) => {
  const P = usePanel();
  return /* @__PURE__ */ React2.createElement(
    "button",
    {
      type: "button",
      className: "dk-btn",
      onClick,
      disabled,
      "aria-pressed": pressed,
      "aria-expanded": expanded,
      style: {
        font: "inherit",
        fontSize: TEXT.body,
        fontWeight: 700,
        padding: `${SPACE.tiny}px ${SPACE.row}px`,
        whiteSpace: "nowrap",
        borderRadius: CORNER.small,
        border: `1px solid ${pressed ? P.accent : P.line}`,
        background: "transparent",
        color: P.text,
        opacity: disabled ? 0.5 : 1,
        cursor: disabled ? "not-allowed" : "pointer"
      }
    },
    children
  );
};
var Segmented = ({
  items,
  current,
  pick,
  label,
  disabled,
  off
}) => {
  const P = usePanel();
  return /* @__PURE__ */ React2.createElement("div", { role: "group", "aria-label": label, "aria-disabled": disabled || void 0, style: { display: "inline-flex", background: P.well, border: `1px solid ${P.line}`, borderRadius: CORNER.pill, padding: SPACE.hair, opacity: disabled ? 0.5 : 1 } }, items.map(([key, title]) => {
    const on = current === key;
    const itemOff = disabled || Boolean(off?.includes(key));
    return /* @__PURE__ */ React2.createElement(
      "button",
      {
        key,
        type: "button",
        className: "dk-btn",
        "aria-pressed": on,
        disabled: itemOff,
        onClick: () => pick(key),
        style: {
          font: "inherit",
          fontSize: TEXT.body,
          fontWeight: 700,
          lineHeight: "20px",
          padding: `${SPACE.hair}px ${SPACE.medium}px`,
          borderRadius: CORNER.frame,
          border: "none",
          whiteSpace: "nowrap",
          cursor: itemOff ? "not-allowed" : "pointer",
          opacity: itemOff && !disabled ? 0.45 : 1,
          color: on ? P.text : P.segOff,
          background: on ? P.card : "transparent",
          boxShadow: on ? `0 0 0 1px ${P.accent} inset` : "none"
        }
      },
      title
    );
  }));
};
var INSET = SPACE.card;

// src/kit-ui/toolbar.tsx
import React4 from "react";
import { addons, types } from "storybook/manager-api";

// src/kit-ui/tip.tsx
import React3 from "react";

// src/kit-ui/toolbar.tsx
var CLUSTER_BASE = { start: 100, view: 200, check: 300, try: 400, right: 500 };
var PLACE = {
  threeSizes: 1,
  zoom: 2,
  layoutGuides: 1,
  checkKey: 2,
  hideWip: 3,
  clickThrough: 1,
  editMode: 1,
  share: 2
};
var TOOLBAR_ATTR = "data-dk-tb";
var CSS_ID = "design-kit-toolbar-css";
var Css = ({ P }) => {
  const text = `
[${TOOLBAR_ATTR}] { display: inline-flex; align-items: center; align-self: center; height: 28px; }
[${TOOLBAR_ATTR}]:empty { display: none; }
[${TOOLBAR_ATTR}="start"]::before, [${TOOLBAR_ATTR}="right"][data-dk-first]::before { content: ''; display: inline-block; width: 1px; height: 20px; margin: 0 ${SPACE.small}px 0 ${SPACE.hair}px; background: ${P.line}; }
.dk-tb-btn:hover:not(:disabled) { color: ${P.accentText}; background: color-mix(in srgb, ${P.accent} 7%, transparent); }
.dk-tb-btn:focus-visible { outline: 2px solid ${P.accentText}; outline-offset: -2px; }
`;
  useStyleTag(CSS_ID, text);
  return null;
};
var ToolbarIcon = ({ paths }) => /* @__PURE__ */ React4.createElement("svg", { viewBox: "0 0 24 24", width: 14, height: 14, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", focusable: "false" }, paths.map((d) => /* @__PURE__ */ React4.createElement("path", { key: d, d })));
var rightPlaces = () => {
  const g = globalThis;
  return g.__designKitRightPlaces ??= /* @__PURE__ */ new Set();
};
var addKitTool = (id, item) => {
  if (item.cluster === "right") rightPlaces().add(item.place ?? 0);
  addons.add(id, {
    type: item.cluster === "right" ? types.TOOLEXTRA : types.TOOL,
    title: item.title,
    match: item.match ?? (({ viewMode }) => viewMode === "story"),
    render: () => /* @__PURE__ */ React4.createElement(ToolbarItem, { cluster: item.cluster, place: item.place }, item.render())
  });
};
var ToolbarItem = ({ cluster, place = 0, children }) => {
  const P = usePanel();
  return /* @__PURE__ */ React4.createElement(
    "span",
    {
      ...{ [TOOLBAR_ATTR]: cluster },
      ...cluster === "right" && place === Math.min(...rightPlaces()) ? { "data-dk-first": "" } : {},
      style: { order: CLUSTER_BASE[cluster] + place }
    },
    /* @__PURE__ */ React4.createElement(Css, { P }),
    children
  );
};

// src/kit-ui/copy.ts
var copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = document.createElement("textarea");
    try {
      box.value = text;
      document.body.append(box);
      box.select();
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      box.remove();
    }
  }
};

// src/kit-ui/address.ts
var WORDS = /^[A-Za-z0-9 _-]+$/;
var NUMBER = /^-?[0-9]+(\.[0-9]+)?$/;
var HEX = /^#([a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8})$/i;
var COLOUR = /^(rgba?|hsla?)\(([0-9]{1,3}),\s?([0-9]{1,3})%?,\s?([0-9]{1,3})%?,?\s?([0-9](\.[0-9]{1,2})?)?\)$/i;
var KEY = /^[A-Za-z0-9_-]+$/;
var encodeValue = (value) => {
  if (typeof value === "boolean") return `!${value}`;
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : void 0;
  if (typeof value !== "string") return void 0;
  if (HEX.test(value)) return `!hex(${value.slice(1)})`;
  if (COLOUR.test(value)) return `!${value.replace(/[\s%]/g, "")}`;
  if (WORDS.test(value) || NUMBER.test(value)) return value;
  return void 0;
};
var encodeGlobals = (globals, defaults = {}) => {
  const parts = [];
  const add = (key, value, base) => {
    if (value === base) return;
    const text = encodeValue(value);
    if (text !== void 0) parts.push(`${key}:${text}`);
  };
  for (const [key, value] of Object.entries(globals)) {
    if (!KEY.test(key)) continue;
    if (value === void 0 || value === null) continue;
    const base = defaults[key];
    if (Array.isArray(value)) continue;
    if (typeof value === "object") {
      const baseObject = base && typeof base === "object" ? base : {};
      const entries = Object.entries(value).filter(([sub]) => KEY.test(sub));
      const anyDiffers = entries.some(([sub, inner]) => inner !== baseObject[sub]);
      for (const [sub, inner] of entries) add(`${key}.${sub}`, inner, anyDiffers ? void 0 : baseObject[sub]);
    } else add(key, value, base);
  }
  return parts.join(";");
};

// src/products/share/link.ts
var storybookDir = (origin, pathname) => {
  const folder = pathname.replace(/\/(index|iframe)\.html$/, "/");
  return `${origin}${folder.endsWith("/") ? folder : `${folder}/`}`;
};
var storybookLink = (dir, story, globals = {}, defaults = {}) => {
  const kind = story.type === "docs" ? "docs" : "story";
  const set = encodeGlobals(globals, defaults);
  return `${dir}?path=/${kind}/${story.id}${set ? `&globals=${set}` : ""}`;
};
var screenLink = (dir, story) => `${dir}iframe.html?id=${story.id}&viewMode=${story.type === "docs" ? "docs" : "story"}`;
var isThisComputerOnly = (hostname) => {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return host === "localhost" || host === "::1" || host === "0.0.0.0" || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host);
};
var withoutStoryLocked = (userGlobals = {}, storyGlobals = {}, startGlobals2 = {}) => {
  const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const out = {};
  for (const [key, value] of Object.entries(userGlobals)) {
    if (!(key in storyGlobals)) {
      out[key] = value;
      continue;
    }
    const locked = storyGlobals[key];
    if (isObject(value) && isObject(locked)) {
      const start = isObject(startGlobals2[key]) ? startGlobals2[key] : {};
      const rest = Object.fromEntries(Object.entries(value).filter(([sub]) => !(sub in locked)));
      if (Object.keys(rest).length) out[key] = { ...Object.fromEntries(Object.keys(locked).filter((sub) => sub in start).map((sub) => [sub, start[sub]])), ...rest };
    }
  }
  return out;
};

// src/products/share/qr-code.ts
var ECC_PER_BLOCK = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24];
var BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9];
var MAX_VERSION = ECC_PER_BLOCK.length;
var QR_TOO_LONG = "This link is too long for a QR code. Use Embed link or copy it.";
var rawModules = (ver) => {
  let result = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const align = Math.floor(ver / 7) + 2;
    result -= (25 * align - 10) * align - 55;
    if (ver >= 7) result -= 36;
  }
  return result;
};
var dataCodewords = (ver) => Math.floor(rawModules(ver) / 8) - (ECC_PER_BLOCK[ver - 1] ?? 0) * (BLOCKS[ver - 1] ?? 0);
var gfMul = (x, y) => {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = z << 1 ^ (z >>> 7) * 285;
    z ^= (y >>> i & 1) * x;
  }
  return z;
};
var divisor = (degree) => {
  const result = new Array(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMul(result[j] ?? 0, root);
      if (j + 1 < degree) result[j] = (result[j] ?? 0) ^ (result[j + 1] ?? 0);
    }
    root = gfMul(root, 2);
  }
  return result;
};
var remainder = (data, div) => {
  const result = new Array(div.length).fill(0);
  for (const b of data) {
    const factor = b ^ (result.shift() ?? 0);
    result.push(0);
    div.forEach((coef, i) => result[i] = (result[i] ?? 0) ^ gfMul(coef, factor));
  }
  return result;
};
var makeQr = (text) => {
  const bytes = Array.from(new TextEncoder().encode(text));
  let ver = 1;
  const bitsNeeded = (v) => 4 + (v < 10 ? 8 : 16) + bytes.length * 8;
  while (ver <= MAX_VERSION && bitsNeeded(ver) > dataCodewords(ver) * 8) ver++;
  if (ver > MAX_VERSION) throw new Error("Link too long for the QR code");
  const bits = [];
  const put = (value, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push(value >>> i & 1);
  };
  put(4, 4);
  put(bytes.length, ver < 10 ? 8 : 16);
  bytes.forEach((b) => put(b, 8));
  const capacity = dataCodewords(ver) * 8;
  put(0, Math.min(4, capacity - bits.length));
  put(0, (8 - bits.length % 8) % 8);
  for (let pad = 236; bits.length < capacity; pad ^= 236 ^ 17) put(pad, 8);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  const numBlocks = BLOCKS[ver - 1] ?? 1;
  const eccLen = ECC_PER_BLOCK[ver - 1] ?? 10;
  const total = Math.floor(rawModules(ver) / 8);
  const shortBlocks = numBlocks - total % numBlocks;
  const shortLen = Math.floor(total / numBlocks) - eccLen;
  const div = divisor(eccLen);
  const blocks = [];
  for (let i = 0, k = 0; i < numBlocks; i++) {
    const part2 = data.slice(k, k + shortLen + (i < shortBlocks ? 0 : 1));
    k += part2.length;
    const ecc = remainder(part2, div);
    if (i < shortBlocks) part2.push(0);
    blocks.push([...part2, ...ecc]);
  }
  const all = [];
  for (let i = 0; i < (blocks[0]?.length ?? 0); i++)
    blocks.forEach((block, j) => {
      if (i !== shortLen || j >= shortBlocks) all.push(block[i] ?? 0);
    });
  const size = ver * 4 + 17;
  const dark = Array.from({ length: size }, () => new Array(size).fill(false));
  const fn = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, v) => {
    const row = dark[y];
    const frow = fn[y];
    if (row && frow) {
      row[x] = v;
      frow[x] = true;
    }
  };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const finder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        const x = cx + dx;
        const y = cy + dy;
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, dist !== 2 && dist !== 4);
      }
  };
  finder(3, 3);
  finder(size - 4, 3);
  finder(3, size - 4);
  const align = [];
  if (ver > 1) {
    const n = Math.floor(ver / 7) + 2;
    const step = Math.ceil((size - 13) / (n - 1) / 2) * 2;
    for (let i = 0, pos = size - 7; i < n - 1; i++, pos -= step) align.unshift(pos);
    align.unshift(6);
  }
  align.forEach(
    (ax, i) => align.forEach((ay, j) => {
      if (i === 0 && j === 0 || i === 0 && j === align.length - 1 || i === align.length - 1 && j === 0) return;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    })
  );
  if (ver >= 7) {
    let rem = ver;
    for (let i = 0; i < 12; i++) rem = rem << 1 ^ (rem >>> 11) * 7973;
    const v = ver << 12 | rem;
    for (let i = 0; i < 18; i++) {
      const bit = (v >>> i & 1) === 1;
      const a = size - 11 + i % 3;
      const b = Math.floor(i / 3);
      set(a, b, bit);
      set(b, a, bit);
    }
  }
  const drawFormat = (mask) => {
    const d = 0 << 3 | mask;
    let rem = d;
    for (let i = 0; i < 10; i++) rem = rem << 1 ^ (rem >>> 9) * 1335;
    const f = (d << 10 | rem) ^ 21522;
    const bit = (i) => (f >>> i & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6));
    set(8, 8, bit(7));
    set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  drawFormat(0);
  const cells = [];
  const stream = [];
  all.forEach((cw) => {
    for (let i = 7; i >= 0; i--) stream.push((cw >>> i & 1) === 1);
  });
  let idx = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++)
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = (right + 1 & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!fn[y]?.[x] && idx < stream.length) {
          const row = dark[y];
          if (row) row[x] = stream[idx] ?? false;
          idx++;
          cells.push([x, y]);
        } else if (!fn[y]?.[x]) cells.push([x, y]);
      }
  }
  const masks = [
    (x, y) => (x + y) % 2 === 0,
    (_x, y) => y % 2 === 0,
    (x) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => x * y % 2 + x * y % 3 === 0,
    (x, y) => (x * y % 2 + x * y % 3) % 2 === 0,
    (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0
  ];
  const apply = (mask) => cells.forEach(([x, y]) => {
    const row = dark[y];
    if (row && masks[mask]?.(x, y)) row[x] = !row[x];
  });
  let best = 0;
  let bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    apply(m);
    drawFormat(m);
    const s = penalty(dark);
    if (s < bestScore) {
      best = m;
      bestScore = s;
    }
    apply(m);
  }
  apply(best);
  drawFormat(best);
  return dark;
};
var penalty = (g) => {
  const n = g.length;
  const at = (x, y) => g[y]?.[x] === true;
  let score = 0;
  const line = (get) => {
    let run = 1;
    for (let i = 1; i < n; i++) {
      if (get(i) === get(i - 1)) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else run = 1;
    }
    for (let i = 0; i + 11 <= n; i++) {
      const w = Array.from({ length: 11 }, (_, k) => get(i + k));
      const a = [true, false, true, true, true, false, true, false, false, false, false];
      const b = [false, false, false, false, true, false, true, true, true, false, true];
      if (w.every((v, k) => v === a[k])) score += 40;
      if (w.every((v, k) => v === b[k])) score += 40;
    }
  };
  for (let y = 0; y < n; y++) line((i) => at(i, y));
  for (let x = 0; x < n; x++) line((i) => at(x, i));
  for (let y = 0; y < n - 1; y++)
    for (let x = 0; x < n - 1; x++) {
      const c = at(x, y);
      if (c === at(x + 1, y) && c === at(x, y + 1) && c === at(x + 1, y + 1)) score += 3;
    }
  let on = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (at(x, y)) on++;
  score += Math.floor(Math.abs(on * 20 / (n * n) - 10) - 1e-4) * 10;
  return score;
};
var qrPath = (grid, quiet = 4) => {
  const parts = [];
  grid.forEach(
    (row, y) => row.forEach((on, x) => {
      if (on) parts.push(`M${x + quiet},${y + quiet}h1v1h-1z`);
    })
  );
  return { d: parts.join(""), size: grid.length + quiet * 2 };
};

// src/products/share/ui.ts
import { Button, PopoverProvider as PopoverProvider2 } from "storybook/internal/components";
var GLOBALS_UPDATED = "globalsUpdated";

// src/products/share/manager.tsx
var ADDON_ID = `${"storybook-design-kit"}/share`;
var TOOL_ID = `${ADDON_ID}/qr-code`;
var startGlobals = {};
var isLocal = () => isThisComputerOnly(window.location.hostname);
var QrBody = () => {
  const api = useStorybookApi();
  const P = usePanel();
  const [, , storyGlobals, userGlobals] = useGlobals();
  const [choice, setChoice] = React5.useState("storybook");
  const current = api.getCurrentStoryData();
  const dir = storybookDir(window.location.origin, window.location.pathname);
  const story = current ? { id: current.id, type: current.type === "docs" ? "docs" : "story" } : void 0;
  let link = window.location.href;
  if (story) link = choice === "storybook" ? storybookLink(dir, story, withoutStoryLocked(userGlobals, storyGlobals, startGlobals), startGlobals) : screenLink(dir, story);
  let qr;
  try {
    qr = qrPath(makeQr(link));
  } catch {
    qr = void 0;
  }
  const [failedLink, setFailedLink] = React5.useState();
  const copyEmbed = async () => {
    if (!story) return;
    const embed = screenLink(dir, story);
    if (await copyText(embed)) {
      setFailedLink(void 0);
      api.addNotification({ id: `${ADDON_ID}/copied`, content: { headline: "Copied" }, duration: 2e3 });
    } else {
      setFailedLink(embed);
    }
  };
  return /* @__PURE__ */ React5.createElement("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: SPACE.row, width: 220, padding: SPACE.card, fontFamily: P.font, color: P.text } }, /* @__PURE__ */ React5.createElement("div", { "data-qr-link": link }, /* @__PURE__ */ React5.createElement(
    Segmented,
    {
      label: "QR link",
      items: [
        ["storybook", "Storybook"],
        ["screen", "Screen only"]
      ],
      current: choice,
      pick: (k) => setChoice(k === "screen" ? "screen" : "storybook")
    }
  )), qr ? /* @__PURE__ */ React5.createElement(
    "svg",
    {
      role: "img",
      "aria-label": "QR code",
      viewBox: `0 0 ${qr.size} ${qr.size}`,
      shapeRendering: "crispEdges",
      style: { width: 196, height: 196, background: "#FFFFFF", borderRadius: CORNER.small }
    },
    /* @__PURE__ */ React5.createElement("path", { d: qr.d, fill: "#000000" })
  ) : /* @__PURE__ */ React5.createElement("span", { role: "status", style: { textAlign: "center" } }, /* @__PURE__ */ React5.createElement(Muted, null, QR_TOO_LONG)), isLocal() ? /* @__PURE__ */ React5.createElement("span", { style: { textAlign: "center" } }, /* @__PURE__ */ React5.createElement(Muted, null, "Works from the preview site. On this laptop, your phone can't open localhost.")) : null, /* @__PURE__ */ React5.createElement(QuietButton, { onClick: () => void copyEmbed() }, "Embed link"), failedLink ? /* @__PURE__ */ React5.createElement("div", { role: "alert", style: { display: "flex", flexDirection: "column", gap: SPACE.tiny, width: "100%" } }, /* @__PURE__ */ React5.createElement(Muted, null, "Could not copy. Select the link and copy it by hand."), /* @__PURE__ */ React5.createElement(
    "input",
    {
      readOnly: true,
      "aria-label": "Embed link",
      value: failedLink,
      onFocus: (event) => event.currentTarget.select(),
      style: { width: "100%", boxSizing: "border-box", font: "inherit", fontSize: TEXT.body, padding: `${SPACE.tiny}px ${SPACE.medium}px`, borderRadius: CORNER.small, border: `1px solid ${P.line}`, background: P.field, color: P.text }
    }
  )) : null);
};
addons2.register(ADDON_ID, (api) => {
  api.on(GLOBALS_UPDATED, ({ initialGlobals }) => {
    if (initialGlobals) startGlobals = initialGlobals;
  });
  addKitTool(TOOL_ID, {
    cluster: "right",
    place: PLACE.share,
    title: "QR code",
    match: ({ viewMode }) => viewMode === "story" || viewMode === "docs",
    render: () => /* @__PURE__ */ React5.createElement(PopoverProvider2, { ariaLabel: "QR code", placement: "bottom-end", padding: 0, popover: /* @__PURE__ */ React5.createElement(QrBody, null) }, /* @__PURE__ */ React5.createElement(Button, { variant: "ghost", padding: "small", ariaLabel: "QR code", tooltip: "QR code" }, /* @__PURE__ */ React5.createElement(ToolbarIcon, { paths: KIT_ICONS.qrCode })))
  });
});
