// Colour maths, for the panels and the checks: reading a colour, contrast, how different two look. Pure, no imports (tests load it alone).

type Rgb = [number, number, number];
type Rgba = [number, number, number, number];

// The CSS names a theme is likely to use; any other name is unreadable (the guard then leaves the colour alone).
const NAMES: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  gray: '#808080',
  grey: '#808080',
  silver: '#c0c0c0',
  red: '#ff0000',
  maroon: '#800000',
  orange: '#ffa500',
  yellow: '#ffff00',
  olive: '#808000',
  lime: '#00ff00',
  green: '#008000',
  aqua: '#00ffff',
  cyan: '#00ffff',
  teal: '#008080',
  blue: '#0000ff',
  navy: '#000080',
  fuchsia: '#ff00ff',
  magenta: '#ff00ff',
  purple: '#800080'
};

const hslToRgb = (h: number, s: number, l: number): Rgb => {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
};
const part = (v: string | undefined, whole: number) => {
  const t = (v ?? '').trim();
  return t.endsWith('%') ? (Number(t.slice(0, -1)) / 100) * whole : Number(t);
};

type Mat = readonly [Rgb, Rgb, Rgb];
const times = (m: Mat, v: Rgb): Rgb => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) as Rgb;
const gamma = (x: number) => Math.max(0, Math.min(255, 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)));
const OKLAB: Mat = [[1, 0.3963377774, 0.2158037573], [1, -0.1055613458, -0.0638541728], [1, -0.0894841775, -1.291485548]];
const LMS: Mat = [[4.0767416621, -3.3077115913, 0.2309699292], [-1.2684380046, 2.6097574011, -0.3413193965], [-0.0041960863, -0.7034186147, 1.707614701]];
const XYZ50: Mat = [[3.1338561, -1.6168667, -0.4906146], [-0.9787684, 1.9161415, 0.033454], [0.0719453, -0.2289914, 1.4052427]];
const P3: Mat = [[1.2249402, -0.2249402, 0], [-0.0420569, 1.0420569, 0], [-0.0196376, -0.0786361, 1.0982736]];
// oklch, oklab, lch, lab and color(): what newer CSS is written in, and what the browser answers with for it
const modern = (s: string): Rgba | null => {
  const m = /^(oklch|oklab|lch|lab|color)\(\s*(?:(srgb|srgb-linear|display-p3)\s+)?([^()]*)\)$/.exec(s);
  if (!m || (m[1] === 'color') !== Boolean(m[2])) return null;
  const v = (m[3] ?? '').split(/[\s/]+/).filter(Boolean).map((x) => (x === 'none' ? '0' : x));
  if (v.length < 3) return null;
  const ok = m[1]?.startsWith('ok');
  const alpha = v[3] === undefined ? 1 : part(v[3], 1);
  let rgb: Rgb;
  if (m[2]) {
    const c = [part(v[0], 1), part(v[1], 1), part(v[2], 1)] as Rgb;
    rgb = m[2] === 'srgb' ? (c.map((x) => Math.max(0, Math.min(255, x * 255))) as Rgb) : ((m[2] === 'display-p3' ? times(P3, c.map((x) => lin(x * 255)) as Rgb) : c).map(gamma) as Rgb);
  } else {
    const L = part(v[0], ok ? 1 : 100);
    let a = part(v[1], ok ? 0.4 : m[1] === 'lch' ? 150 : 125);
    let b = part(v[2]?.replace('deg', ''), ok ? 0.4 : 125);
    if (m[1]?.endsWith('lch')) [a, b] = [a * Math.cos((b * Math.PI) / 180), a * Math.sin((b * Math.PI) / 180)];
    if (ok) rgb = times(LMS, times(OKLAB, [L, a, b]).map((x) => x ** 3) as Rgb).map(gamma) as Rgb;
    else {
      const y = (L + 16) / 116;
      const f = (t: number) => (t > 6 / 29 ? t ** 3 : (t - 4 / 29) * 3 * (6 / 29) ** 2);
      rgb = times(XYZ50, [0.96422 * f(y + a / 500), f(y), 0.82521 * f(y - b / 200)]).map(gamma) as Rgb;
    }
  }
  return [...rgb, alpha].some(Number.isNaN) ? null : [rgb[0], rgb[1], rgb[2], Math.max(0, Math.min(1, alpha))];
};

/** A colour as 0 to 255 numbers plus alpha (0 to 1): hex, any colour function, a basic name; null for anything else (var, color-mix). */
export const parseRgba = (c: string): Rgba | null => {
  let s = c.trim().toLowerCase();
  s = NAMES[s] ?? s;
  const hex = /^#([0-9a-f]{3,8})$/.exec(s);
  if (hex) {
    let h = hex[1] ?? '';
    if (h.length === 3 || h.length === 4) h = [...h].map((x) => x + x).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    const n = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
  }
  const fn = /^(rgba?|hsla?)\(\s*([^)]*)\)$/.exec(s);
  if (!fn) return modern(s);
  const v = (fn[2] ?? '').split(/[\s,/]+/).filter(Boolean);
  if (v.length < 3) return null;
  const alpha = v[3] === undefined ? 1 : Math.max(0, Math.min(1, part(v[3], 1)));
  let rgb: Rgb;
  if (fn[1]?.startsWith('rgb')) rgb = [part(v[0], 255), part(v[1], 255), part(v[2], 255)];
  else rgb = hslToRgb(((Number((v[0] ?? '').replace('deg', '')) % 360) + 360) % 360, part(v[1], 1), part(v[2], 1));
  if (rgb.some((x) => Number.isNaN(x)) || Number.isNaN(alpha)) return null;
  return [rgb[0], rgb[1], rgb[2], alpha];
};

/** A readable colour as 0 to 255 numbers (alpha left out); null for anything else. */
export const parseColor = (c: string): Rgb | null => {
  const p = parseRgba(c);
  return p ? [p[0], p[1], p[2]] : null;
};

/** `top` laid over the solid colour `under`: what the eye sees. */
const over = (top: Rgba, under: Rgb): Rgb => [
  top[0] * top[3] + under[0] * (1 - top[3]),
  top[1] * top[3] + under[1] * (1 - top[3]),
  top[2] * top[3] + under[2] * (1 - top[3])
];
/** The colour as seen on `bg` (alpha laid over it; a see-through bg lies over white). */
const seenOn = (fg: Rgba, bg: Rgba): Rgb => over(fg, over(bg, [255, 255, 255]));

const toHex = (c: Rgb) =>
  `#${c
    .map((x) =>
      Math.round(Math.max(0, Math.min(255, x)))
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;

export const lin = (x: number) => {
  const v = x / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
/** How light a colour is (WCAG): 0 black, 1 white. */
export const lum = (c: Rgb) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);

/** WCAG contrast ratio of two colours (1 to 21), a see-through text colour counted as it lies on `b`; 0 when one cannot be read. */
export const contrast = (a: string, b: string): number => {
  const x = parseRgba(a);
  const y = parseRgba(b);
  if (!x || !y) return 0;
  const [p, q] = [lum(seenOn(x, y)), lum(over(y, [255, 255, 255]))];
  return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05);
};

/** `a` mixed `t` (0 to 1) of the way toward `b`; `a` itself when either cannot be read. */
export const mix = (a: string, b: string, t: number): string => {
  const x = parseColor(a);
  const y = parseColor(b);
  if (!x || !y) return a;
  return toHex(x.map((v, i) => v + ((y[i] ?? v) - v) * t) as Rgb);
};

/** Where black and white give the same contrast: below it black is the better text colour, above it white is. */
const EVEN = Math.sqrt(1.05 * 0.05) - 0.05;

/** Nudges `fg` toward `toward` in small steps until it has at least `min` contrast on `bg`. Unreadable colours stay. */
export const ensureContrast = (fg: string, bg: string, toward: string, min = 4.5): string => {
  const f = parseRgba(fg);
  const b = parseRgba(bg);
  if (!f || !b) return fg;
  if (contrast(fg, bg) >= min) return fg;
  const solid = toHex(seenOn(f, b));
  const card = over(b, [255, 255, 255]);
  // No usable target: the one of black and white that reads better on the card.
  const end = parseColor(toward) ? toward : lum(card) < EVEN ? '#ffffff' : '#000000';
  for (let t = 0.02; t <= 1.0001; t += 0.02) {
    const c = mix(solid, end, t);
    if (contrast(c, bg) >= min) return c;
  }
  // The target is not enough: take the better of black and white.
  const [bw, ww] = [contrast('#000000', bg), contrast('#ffffff', bg)];
  const best = bw >= ww ? '#000000' : '#ffffff';
  return contrast(best, bg) > contrast(end, bg) ? best : end;
};

const toLab = (rgb: Rgb): Rgb => {
  const [r, g, b] = rgb.map(lin) as Rgb;
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const [fx, fy, fz] = [f(x), f(y), f(z)] as Rgb;
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
};
/** How different two colours look (CIEDE2000): under 1 the same, 1 to 5 almost the same. */
export const deltaE = (a: Rgb, b: Rgb) => {
  const [L1, a1, b1] = toLab(a);
  const [L2, a2, b2] = toLab(b);
  const rad = Math.PI / 180;
  const Cm = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const ap1 = (1 + G) * a1;
  const ap2 = (1 + G) * a2;
  const Cp1 = Math.hypot(ap1, b1);
  const Cp2 = Math.hypot(ap2, b2);
  const hp = (y: number, x: number) => (Math.atan2(y, x) / rad + 360) % 360;
  const hp1 = Cp1 === 0 ? 0 : hp(b1, ap1);
  const hp2 = Cp2 === 0 ? 0 : hp(b2, ap2);
  let dh = 0;
  if (Cp1 * Cp2 !== 0) {
    dh = hp2 - hp1;
    if (dh > 180) dh -= 360;
    else if (dh < -180) dh += 360;
  }
  const dL = L2 - L1;
  const dC = Cp2 - Cp1;
  const dH = 2 * Math.sqrt(Cp1 * Cp2) * Math.sin((dh / 2) * rad);
  const Lm = (L1 + L2) / 2;
  const Cpm = (Cp1 + Cp2) / 2;
  let hm = hp1 + hp2;
  if (Cp1 * Cp2 !== 0) {
    if (Math.abs(hp1 - hp2) > 180) hm += hp1 + hp2 < 360 ? 360 : -360;
    hm /= 2;
  }
  const T = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.2 * Math.cos((4 * hm - 63) * rad);
  const SL = 1 + (0.015 * (Lm - 50) ** 2) / Math.sqrt(20 + (Lm - 50) ** 2);
  const SC = 1 + 0.045 * Cpm;
  const SH = 1 + 0.015 * Cpm * T;
  const RT = -2 * Math.sqrt(Cpm ** 7 / (Cpm ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((hm - 275) / 25) ** 2)) * rad);
  return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
};
