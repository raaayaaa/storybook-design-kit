// src/products/mode/preview.ts
import { addons } from "storybook/preview-api";

// src/products/mode/host.ts
var norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z]/g, "");
var itemsOf = (g) => {
  const t = g;
  const raw = t?.toolbar?.items ?? t?.options;
  const list = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? Object.entries(raw) : [];
  return list.flatMap((i) => {
    if (typeof i === "string") return [{ value: i, title: i }];
    if (Array.isArray(i)) return [{ value: String(i[0]), title: String(i[1]?.name ?? i[0]) }];
    const o = i;
    return o && o.value !== void 0 ? [{ value: String(o.value), title: String(o.title ?? o.value) }] : [];
  });
};
var find = (items, names) => items.find((i) => names.includes(norm(i.value)) || names.includes(norm(i.title)));
var LIGHT = ["light", "lightmode"];
var DARK = ["dark", "darkmode"];
var HIGH = ["highcontrast", "hc", "high", "contrasthigh"];
var NORMAL = ["normal", "default", "standard", "regular", "off", "none"];
var detectGlobal = (globalTypes, skip = []) => {
  const entries = Object.entries(globalTypes ?? {}).filter(([k]) => !skip.includes(k));
  for (const [key, g] of entries) {
    const items = itemsOf(g);
    const light = find(items, LIGHT);
    const dark = find(items, DARK);
    if (!light || !dark) continue;
    const out = { via: "global", global: key, values: { light: light.value, dark: dark.value } };
    const hcHere = find(items, HIGH);
    if (hcHere) out.contrast = { global: key, values: { normal: light.value, high: hcHere.value } };
    else
      for (const [other, og] of entries) {
        const oi = itemsOf(og);
        const high = other !== key ? find(oi, HIGH) : void 0;
        const normal = high && (find(oi, NORMAL) ?? oi.find((i) => i.value !== high.value));
        if (high && normal) {
          out.contrast = { global: other, values: { normal: normal.value, high: high.value } };
          break;
        }
      }
    return out;
  }
  return null;
};
var SYSTEM_NAME = /design\s*-?\s*systems?|^ds$|brand|white\s*-?\s*label/i;
var describe = (g) => String(g?.description ?? g?.name ?? "");
var detectSystem = (globalTypes, skip = []) => {
  const isLook = (i) => [...LIGHT, ...DARK, ...HIGH, ...NORMAL, "dim", "dimmed", "darkdimmed", "system", "auto"].some((n) => n === norm(i.value) || n === norm(i.title));
  for (const [key, g] of Object.entries(globalTypes ?? {})) {
    if (skip.includes(key)) continue;
    const items = itemsOf(g);
    if (items.length < 2 || items.some(isLook)) continue;
    if (SYSTEM_NAME.test(key) || SYSTEM_NAME.test(describe(g)) || /^theme$/i.test(key)) return { global: key, options: items };
  }
  return null;
};
var ATTR = /\[\s*(data-[\w-]*(?:theme|mode)[\w-]*)\s*=\s*["']?dark["']?\s*\]/i;
var CLASS = /\.dark(?![\w-])/;
var detectStyle = (selectors, medias = []) => {
  for (const s of selectors) {
    const m = ATTR.exec(s);
    if (m?.[1] && !/^data-(kit|design)-/i.test(m[1])) return { kind: "attr", name: m[1] };
  }
  if (selectors.some((s) => CLASS.test(s))) return { kind: "class" };
  if (medias.some((m) => /prefers-color-scheme\s*:\s*dark/i.test(m))) return { kind: "media" };
  return null;
};
var themeSwitch = (els) => {
  let was;
  const read = (e, s) => s.kind === "attr" ? e.getAttribute(s.name) : s.kind === "class" && e.classList.contains("dark") ? "dark" : null;
  const write = (e, s, v) => {
    if (s.kind === "class") e.classList.toggle("dark", v === "dark");
    else if (s.kind === "attr") v === null ? e.removeAttribute(s.name) : e.setAttribute(s.name, v);
  };
  return {
    isDark: (style) => style !== null && els().some((e) => read(e, style) === "dark"),
    set: (style, pick) => {
      const old = was;
      if (!pick || !style) {
        if (old) els().forEach((e, i) => write(e, old.style, old.values[i] ?? null));
        was = void 0;
        return;
      }
      const { values } = was ??= { style, values: els().map((e) => read(e, style)) };
      els().forEach((e, i) => {
        if (pick === "dark" ? i === 0 || values[i] !== null : read(e, style) === "dark") write(e, style, pick);
      });
    }
  };
};
var mediaAs = (text, pick) => text.replace(/prefers-color-scheme\s*:\s*(dark|light)/gi, (_, v) => `min-width: ${v.toLowerCase() === pick ? "0px" : "99999px"}`);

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
  const hex2 = /^#([0-9a-f]{3,8})$/.exec(s);
  if (hex2) {
    let h = hex2[1] ?? "";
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
var lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
var EVEN = Math.sqrt(1.05 * 0.05) - 0.05;

// src/products/mode/rough.ts
var HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi;
var FUNC = /\b(?:rgba?|hsla?|oklch|oklab|lch|lab)\([^)]*\)/gi;
var TOKEN = new RegExp(`${HEX.source}|${FUNC.source}|\\b(?:white|black)\\b`, "gi");
var parse = (text) => {
  const c = parseRgba(text);
  return c && { rgb: [c[0], c[1], c[2]], alpha: c[3] < 1 ? String(+c[3].toFixed(3)) : "" };
};
var hex = ([r, g, b]) => `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
var neutral = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b) < 26;
var roleOf = (prop) => {
  const p = prop.toLowerCase();
  if (p.startsWith("--")) return /text|fg|foreground|ink|font|copy|label|icon/.test(p) ? "text" : /border|line|stroke|outline|divider|rule|separator/.test(p) ? "line" : "fill";
  if (p === "color" || p === "caret-color" || p === "fill" || p === "-webkit-text-fill-color") return "text";
  if (/^(border|outline|stroke|column-rule|text-decoration)/.test(p)) return "line";
  return "fill";
};
var COLOURED = /color|background|border|outline|fill|stroke|shadow|column-rule|text-decoration|^--/i;
var palette = (rules) => {
  const seen = /* @__PURE__ */ new Map();
  for (const r of rules)
    for (const [p, v] of r.decls) {
      if (!COLOURED.test(p)) continue;
      for (const t of v.match(TOKEN) ?? []) {
        const c = parse(t);
        if (c && neutral(c.rgb)) seen.set(hex(c.rgb), lum(c.rgb));
      }
    }
  return [...seen].sort((a, b) => a[1] - b[1]).map(([h]) => h);
};
var swap = (pal, colour, look, role) => {
  const n = pal.length;
  const i = pal.indexOf(colour);
  if (i < 0 || n < 2) return colour;
  const at = (k) => pal[k] ?? colour;
  const lightOf = (k) => lum(parse(at(k))?.rgb ?? [0, 0, 0]);
  let j = i;
  if (look === "dark" || look === "darkhc") j = n - 1 - i;
  if (look === "dim") j = Math.max(n - 1 - i, n > 2 ? 1 : 0);
  if (look === "hc" || look === "darkhc") {
    const darkPage = look === "darkhc";
    if (role === "line") return at(darkPage ? n - 1 : 0);
    return at(lightOf(j) >= (lightOf(0) + lightOf(n - 1)) / 2 ? n - 1 : 0);
  }
  return at(j);
};
var swapValue = (pal, value, look, role) => value.replace(TOKEN, (t) => {
  const c = parse(t);
  if (!c || !neutral(c.rgb)) return t;
  const to = swap(pal, hex(c.rgb), look, role);
  if (to === hex(c.rgb)) return t;
  if (!c.alpha) return to;
  return to + Math.round(Number(c.alpha) * 255).toString(16).padStart(2, "0");
});
var scope = (sel, mark) => sel.split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean).map((s) => /^(:root|html)(?![\w-])/i.test(s) ? s.replace(/^(:root|html)/i, `$1${mark}`) : `html${mark} ${s}`).join(", ");
var lookCss = (rules, look, mark) => {
  if (!look) return "";
  const pal = palette(rules);
  if (pal.length < 2) return "";
  const dark = look !== "hc";
  const out = [];
  for (const r of rules) {
    const bg = r.decls.find(([p]) => /^background(-color)?$/i.test(p))?.[1].match(TOKEN)?.map(parse);
    const onColour = Boolean(bg?.some((c) => c && !neutral(c.rgb)));
    const decls = r.decls.flatMap(([p, v]) => {
      if (!COLOURED.test(p)) return [];
      const role = roleOf(p);
      if (role === "text" && onColour && !p.startsWith("--")) return [];
      const to = swapValue(pal, v, look, role);
      return to === v ? [] : [`${p}: ${to}`];
    });
    if (!decls.length) continue;
    const body = `${scope(r.sel, mark)} { ${decls.join("; ")} }`;
    out.push(r.wrap.reduceRight((inner, w) => `${w} { ${inner} }`, body));
  }
  if (dark) out.unshift(`:where(html${mark}) body { color: ${pal.at(-1)}; background-color: ${pal.at(look === "dim" && pal.length > 2 ? 1 : 0)}; }`);
  return out.join("\n");
};
var lookOf = (theme, contrast) => {
  const high = contrast === "high";
  if (theme === "dark" || theme === "dim") return high ? "darkhc" : theme;
  return high ? "hc" : "";
};

// src/products/mode/shared.ts
var G_THEME = "modeTheme";
var G_CONTRAST = "modeContrast";
var EVT_HOST = `${"storybook-design-kit"}/mode/host`;

// src/kit-ui/sheets.ts
var pageSheets = (adopted = false) => [...Array.from(document.styleSheets), ...adopted ? document.adoptedStyleSheets : []].filter((s) => {
  if (s.ownerNode?.id?.startsWith("kit-")) return false;
  try {
    return Boolean(s.cssRules);
  } catch {
    return false;
  }
});

// src/products/mode/preview.ts
var MARK_ATTR = "data-kit-mode";
var LOOK_ID = "kit-mode-look";
var NOT_APP = /(^|[^\w-])\.?sb-|#storybook-|\[data-(kit|dk)-|\.dk-|sbdocs|docs-story/;
var ownMedia = /* @__PURE__ */ new Map();
var eachRule = (visit) => {
  const walk = (list, wrap) => {
    for (const rule of Array.from(list)) {
      if (rule instanceof CSSMediaRule) walk(rule.cssRules, [...wrap, `@media ${rule.conditionText}`]);
      else if (rule instanceof CSSSupportsRule) walk(rule.cssRules, [...wrap, `@supports ${rule.conditionText}`]);
      else if (typeof CSSLayerBlockRule !== "undefined" && rule instanceof CSSLayerBlockRule) walk(rule.cssRules, wrap);
      else visit(rule, wrap);
    }
  };
  for (const sheet2 of pageSheets()) walk(sheet2.cssRules, []);
};
var cache;
var readPage = () => {
  const key = pageSheets().map((s) => s.cssRules.length).join(",");
  if (cache?.key === key) return cache;
  const rules = [];
  const selectors = [];
  const medias = [...ownMedia.values()];
  eachRule((rule, wrap) => {
    medias.push(...wrap);
    if (!(rule instanceof CSSStyleRule) || NOT_APP.test(rule.selectorText)) return;
    selectors.push(rule.selectorText);
    const decls = [];
    for (const p of Array.from(rule.style)) decls.push([p, rule.style.getPropertyValue(p) + (rule.style.getPropertyPriority(p) ? " !important" : "")]);
    rules.push({ sel: rule.selectorText, decls, wrap });
  });
  cache = { key, rules, style: detectStyle(selectors, medias) };
  return cache;
};
var colorScheme;
var setMedia = (pick) => {
  const html = document.documentElement;
  if (pick) {
    eachRule((rule) => {
      for (let r = rule.parentRule; r; r = r.parentRule)
        if (r instanceof CSSMediaRule && /prefers-color-scheme/i.test(r.conditionText) && !ownMedia.has(r)) ownMedia.set(r, r.conditionText);
    });
    if (colorScheme === void 0 && getComputedStyle(html).colorScheme !== "normal") colorScheme = html.style.colorScheme;
    if (colorScheme !== void 0) html.style.colorScheme = pick;
  } else if (colorScheme !== void 0) {
    html.style.colorScheme = colorScheme;
    colorScheme = void 0;
  }
  for (const [rule, text] of ownMedia) {
    const next = pick ? mediaAs(text, pick) : text;
    if (rule.conditionText === next) continue;
    rule.media.mediaText = next;
    cache = void 0;
  }
  if (!pick) ownMedia.clear();
};
var sheet = (id, text) => {
  let el = document.getElementById(id);
  if (!text) return el?.remove();
  if (!el) {
    el = document.createElement("style");
    el.id = id;
    document.head.append(el);
  }
  if (el.textContent !== text) el.textContent = text;
};
var appTheme = themeSwitch(() => [document.documentElement, document.body]);
var channel;
var told = "";
var tell = (info) => {
  const text = JSON.stringify(info);
  if (text === told) return;
  try {
    channel ??= addons.getChannel();
    channel.emit(EVT_HOST, info);
    told = text;
  } catch {
  }
};
var apply = (ctx) => {
  const g = ctx.globals ?? {};
  const page = readPage();
  const own = detectGlobal(ctx.globalTypes, [G_THEME, G_CONTRAST]);
  const host = own ?? (page.style ? { via: "style", style: page.style } : null);
  const style = host?.via === "style" ? host.style : null;
  const pick = style && (g[G_THEME] === "dark" || g[G_THEME] === "light") ? g[G_THEME] : null;
  appTheme.set(style, pick);
  const media = style?.kind === "media";
  setMedia(media ? pick : null);
  const appDark = pick === "dark" || (media ? !pick && matchMedia("(prefers-color-scheme: dark)").matches : appTheme.isDark(style));
  const appLight = host?.via === "global" ? g[host.global] !== host.values.dark : !appDark;
  const roughHigh = g[G_CONTRAST] === "high" && !(host?.via === "global" && host.contrast);
  const look = host ? roughHigh && appLight ? "hc" : "" : lookOf(g[G_THEME], g[G_CONTRAST]);
  const css = lookCss(readPage().rules, look, `[${MARK_ATTR}="${look}"]`);
  if (css) document.documentElement.setAttribute(MARK_ATTR, look);
  else document.documentElement.removeAttribute(MARK_ATTR);
  sheet(LOOK_ID, css);
  tell({ host, rough: palette(page.rules).length >= 2, system: detectSystem(ctx.globalTypes, [G_THEME, G_CONTRAST]), dark: appDark });
};
var decorators = [
  (story, context) => {
    apply(context);
    requestAnimationFrame(() => apply(context));
    return story();
  }
];
var initialGlobals = { [G_THEME]: "app", [G_CONTRAST]: "normal" };
export {
  decorators,
  initialGlobals
};
