// src/products/journey/preview.ts
import { addons } from "storybook/preview-api";
import { SELECT_STORY } from "storybook/internal/core-events";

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
var hslToRgb = (h2, s, l) => {
  const k = (n) => (n + h2 / 30) % 12;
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
    let h2 = hex[1] ?? "";
    if (h2.length === 3 || h2.length === 4) h2 = [...h2].map((x) => x + x).join("");
    if (h2.length !== 6 && h2.length !== 8) return null;
    const n = [0, 2, 4].map((i) => parseInt(h2.slice(i, i + 2), 16));
    return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, h2.length === 8 ? parseInt(h2.slice(6, 8), 16) / 255 : 1];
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
var lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
var EVEN = Math.sqrt(1.05 * 0.05) - 0.05;

// src/products/journey/click/match.ts
var norm = (s) => s.replace(/\s+/g, " ").trim().toLowerCase();
var clickData = (model, story2) => {
  const storyOf = (id, seen = []) => {
    const p = model.pages[id];
    if (!p || p.story) return p?.story ?? id;
    const on2 = model.links.find((l) => l.from === id && !seen.includes(l.to));
    return on2 ? storyOf(on2.to, [...seen, id]) : p.patterns ? id : void 0;
  };
  const startsOn = (l) => l.from === story2 || model.pages[l.from]?.story === story2;
  const links = [];
  const states = Object.values(model.pages).filter((p) => p.states?.some((s) => s === story2 || model.pages[s]?.story === story2));
  const ofPage = new Set(states.flatMap((p) => [p.id, p.story]));
  for (const l of [...model.links.filter(startsOn), ...model.links.filter((x) => ofPage.has(x.from))]) {
    const words = l.button ?? l.words;
    if (!words) continue;
    const to = l.kind === "back" || l.to === "(previous)" ? "back" : storyOf(l.to);
    if (to && !links.some((x) => norm(x.words) === norm(words))) links.push({ words, to });
  }
  const routes = Object.values(model.pages).flatMap((p) => p.story ? (p.patterns ?? []).map((pattern) => ({ pattern, story: p.story })) : []);
  return { story: story2, known: states.length > 0 || Object.values(model.pages).some((p) => p.story === story2), links, routes };
};
var linkFor = (links, words) => {
  const w = norm(words);
  return w ? links.find((l) => norm(l.words) === w) : void 0;
};
var routeFor = (routes, address2) => {
  const parts = address2.split(/[?#]/)[0].split("/").filter(Boolean);
  let best;
  for (const r of routes) {
    const ps = r.pattern.split("/").filter(Boolean);
    let score = 0;
    let ok = true;
    for (let i = 0; i < Math.max(ps.length, parts.length); i++) {
      const p = ps[i];
      if (p === "*" || p === "**") {
        score += 0;
        break;
      }
      if (p === void 0 || parts[i] === void 0) {
        ok = false;
        break;
      }
      if (p.startsWith(":") || p.startsWith("[") && p.endsWith("]")) score += 1;
      else if (p === parts[i]) score += 2;
      else {
        ok = false;
        break;
      }
    }
    if (ok && (!best || score > best.score)) best = { story: r.story, score };
  }
  return best?.story;
};

// src/products/journey/shared.ts
var EVT_CLICK_ASK = "design-kit/journey/click/ask";
var EVT_CLICK_DATA = "design-kit/journey/click/data";
var EVT_CLICK_TRAIL = "design-kit/journey/click/trail";
var G_CLICK = "clickThrough";
var PUBLISHED_DIR = "design-kit-journeys";

// src/kit-ui/font.ts
var FAMILY = "Design Kit Sans";
var SCREEN_FONT = `"${FAMILY}", system-ui, sans-serif`;
if (typeof document !== "undefined" && document.fonts && ![...document.fonts].some((f) => f.family.includes(FAMILY)))
  for (const [weight, file] of [["400", "regular"], ["700", "bold"]])
    document.fonts.add(new FontFace(FAMILY, `url(./sb-common-assets/nunito-sans-${file}.woff2)`, { weight }));

// src/products/journey/preview.ts
var NOWHERE = "This doesn't lead to another screen yet.";
var FIRST = "This is the first screen.";
var TURN_ON = "Turn on Click-through to navigate.";
var TAPPABLE = 'a[href], button, [role="button"], [role="link"], [role="tab"], [role="menuitem"], summary';
var C = KIT.click;
var ALONE = (() => {
  try {
    return window.parent === window || !window.parent.document.getElementById("storybook-preview-iframe");
  } catch {
    return true;
  }
})();
var PUBLISHED = globalThis.CONFIG_TYPE === "PRODUCTION";
var savedModel;
var modelAlone = () => savedModel ??= fetch(`${PUBLISHED_DIR}/journeys.json`).then((r) => r.ok ? r.json() : void 0).then((p) => p?.result.ok ? p.result.model : void 0).catch(() => void 0);
var pageOf = (id) => {
  const u = new URL(location.href);
  u.searchParams.set("id", id);
  u.searchParams.set("viewMode", "story");
  return u.toString();
};
var historyBack = () => (ALONE ? window.history : window.parent.history).back();
var channel = () => {
  try {
    return addons.getChannel();
  } catch {
    return void 0;
  }
};
var canvasScale = () => {
  const frame = window.frameElement;
  const w = frame?.getBoundingClientRect().width;
  return frame && w && frame.offsetWidth ? Math.min(1, Math.max(0.2, w / frame.offsetWidth)) : 1;
};
var isDark = (from) => {
  for (let e = from; e; e = e.parentElement) {
    const c = parseRgba(getComputedStyle(e).backgroundColor);
    if (c && c[3] > 0) return lum([c[0], c[1], c[2]]) < 0.4;
  }
  return false;
};
var toast = (text, near) => {
  document.getElementById("kit-click-toast")?.remove();
  const el = document.createElement("div");
  el.id = "kit-click-toast";
  el.setAttribute("role", "status");
  el.textContent = text;
  const dark = isDark(near ?? document.body);
  const u = (n) => `${n / canvasScale()}px`;
  el.style.cssText = `position:fixed;left:0;top:0;z-index:2147483647;box-sizing:border-box;max-width:${innerWidth - 16}px;padding:${u(8)} ${u(14)};border-radius:${u(8)};background:${dark ? C.toastLight : C.toastDark};color:${dark ? C.toastDark : C.toastLight};font:${u(14)}/${u(20)} ${SCREEN_FONT};box-shadow:0 ${u(2)} ${u(8)} ${C.shadow};pointer-events:none`;
  document.body.append(el);
  const at = near?.isConnected ? near.getBoundingClientRect() : null;
  const box = el.getBoundingClientRect();
  const gap = 8 / canvasScale();
  let left = (innerWidth - box.width) / 2;
  let top = 56 / canvasScale();
  if (at && (at.width || at.height)) {
    left = at.left + at.width / 2 - box.width / 2;
    top = at.top - gap - box.height >= 8 ? at.top - gap - box.height : at.bottom + gap + box.height <= innerHeight - 8 ? at.bottom + gap : Math.max(8, at.top - gap - box.height);
  }
  el.style.left = `${Math.max(8, Math.min(left, innerWidth - box.width - 8))}px`;
  el.style.top = `${Math.max(8, Math.min(top, innerHeight - box.height - 8))}px`;
  setTimeout(() => el.remove(), 2600);
};
var trail = [];
var pending;
var story = "";
var on = false;
var data;
var lastTap = null;
var gesture = 0;
var led = false;
var open = (to) => {
  led = true;
  if (to === story) return;
  if (ALONE) return void location.assign(pageOf(to));
  if (trail.at(-1) === to) historyBack();
  else {
    pending = { from: story, to };
    channel()?.emit(SELECT_STORY, { storyId: to });
  }
};
var back = () => {
  led = true;
  if (ALONE ? document.referrer.startsWith(location.origin) && history.length > 1 : trail.length) historyBack();
  else toast(FIRST, lastTap);
};
var address = (href) => {
  try {
    const u = new URL(href, location.href);
    return u.origin === location.origin && u.pathname !== location.pathname ? decodeURI(u.pathname) : void 0;
  } catch {
    return void 0;
  }
};
var goTo = (href) => {
  const a = address(href);
  if (a === void 0 || !data) return false;
  const to = routeFor(data.routes, a);
  if (!to) return false;
  open(to);
  return true;
};
var wordsOf = (el) => (el.getAttribute("aria-label") ?? el.innerText ?? el.textContent ?? "").trim();
var testIdOf = (el) => el.closest("[data-testid]")?.getAttribute("data-testid") ?? "";
var onTap = (e) => {
  const tapped = e.target?.closest?.(TAPPABLE) ?? null;
  lastTap = e.target ?? null;
  gesture = Date.now();
  if (!tapped || !data) return;
  const link = linkFor(data.links, wordsOf(tapped)) ?? linkFor(data.links, testIdOf(tapped));
  const href = tapped.closest("a[href]")?.getAttribute("href") ?? "";
  const leads = Boolean(link || href && address(href) !== void 0 && routeFor(data.routes, address(href)));
  if (!on) {
    if (leads) {
      e.preventDefault();
      e.stopPropagation();
      toast(TURN_ON, tapped);
    }
    return;
  }
  if (link) {
    e.preventDefault();
    e.stopPropagation();
    if (link.to === "back") back();
    else open(link.to);
    return;
  }
  const a = tapped.closest("a[href]");
  if (a && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && (!a.target || a.target === "_self") && goTo(href)) {
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  if (!data.known) return;
  led = false;
  setTimeout(() => {
    if (!led && !pending) toast(NOWHERE, tapped);
  }, 120);
};
var live = false;
var stay = (e) => {
  const a = e.target?.closest?.("a[href]");
  if (!live || !a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (a.hasAttribute("download") || a.target && a.target !== "_self" || address(a.getAttribute("href") ?? "") === void 0) return;
  if (/[?&](path|id)=/.test(a.search) || /\.\w+$/.test(a.pathname)) return;
  e.preventDefault();
  toast(NOWHERE, a);
};
var h = window.history;
var original = { push: h.pushState, replace: h.replaceState, go: h.go, back: h.back };
var recent = () => Date.now() - gesture < 1e3;
var take = (url) => on && recent() && url != null && goTo(String(url));
var leave = (n) => {
  if (!on || n >= 0 || !recent()) return false;
  back();
  return true;
};
var patched = false;
var patch = () => {
  if (patched) return;
  patched = true;
  h.pushState = function(...a) {
    if (!take(a[2])) original.push.apply(this, a);
  };
  h.replaceState = function(...a) {
    if (!take(a[2])) original.replace.apply(this, a);
  };
  h.go = function(n) {
    if (!leave(n ?? 0)) original.go.call(this, n);
  };
  h.back = function() {
    if (!leave(-1)) original.back.call(this);
  };
};
var listening = false;
var listen = () => {
  if (listening) return;
  const ch = channel();
  if (!ch) return;
  listening = true;
  ch.on(EVT_CLICK_DATA, (d) => {
    if (d?.story === story) data = d;
  });
  document.addEventListener("click", onTap, true);
  window.addEventListener("click", stay);
  patch();
};
var decorators = [
  (storyFn, ctx) => {
    const active = ctx.viewMode === "story" && !ctx.tags?.includes("kind:map") && !ctx.playFunction;
    on = active && (ALONE || ctx.globals?.[G_CLICK] === "on");
    live = active;
    if (ctx.id !== story) {
      if (pending?.to === ctx.id) trail.push(pending.from);
      else if (trail.at(-1) === ctx.id) trail.pop();
      else trail.length = 0;
      pending = void 0;
      story = ctx.id;
      data = void 0;
      if (active) {
        listen();
        const id = ctx.id;
        if (ALONE && PUBLISHED) void modelAlone().then((m) => m && story === id && (data = clickData(m, id)));
        else channel()?.emit(EVT_CLICK_ASK, id);
      }
    }
    channel()?.emit(EVT_CLICK_TRAIL, on ? trail.length : 0);
    return storyFn();
  }
];
var initialGlobals = { [G_CLICK]: "off" };
export {
  decorators,
  initialGlobals
};
