// The accessibility checks' plain rules: numbers and words in, a verdict out. No page, no imports, so tests can run them.

export type Box = { x: number; y: number; w: number; h: number };

// ---- Label in name, WCAG 2.5.3 ----

// Words only: lower case, no punctuation, no extra spaces ("Sign in!" and "sign in" are the same words).
export const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
/** True when the name holds the visible text. Text with no letters or digits (an icon glyph, "×") is not compared. */
export const nameHasLabel = (name: string, visible: string): boolean => {
  const v = words(visible);
  if (!v) return true;
  return ` ${words(name)} `.includes(` ${v} `) || words(name).includes(v);
};

// ---- Selected look, WCAG 1.4.1 ----

export type Look = Record<string, string>;
// Properties that are only colour; anything else that changes is a second cue.
const COLOUR_ONLY = new Set(['color', 'background-color', 'fill', 'stroke', 'opacity', 'border-color']);
/** The keys that differ between two looks (same keys). */
export const lookDiff = (a: Look, b: Look): string[] =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]);
/** True when something other than colour differs: weight, underline, border width, an icon or text, a shape. */
export const hasSecondCue = (diff: string[]): boolean => diff.some((k) => !COLOUR_ONLY.has(k.replace(/^\d+:/, '')));

// ---- Hover and focus, WCAG 1.4.13 ----

/** A selector with its :hover turned into :focus-within, :focus and :focus-visible, to look for a matching rule. */
export const focusTwins = (selector: string): string[] =>
  [':focus-within', ':focus-visible', ':focus'].map((f) => selector.replace(/:hover/g, f));
/** The parts of a selector list that show something after a :hover (":hover .tip", ":hover > .tip", ":hover + .tip"). */
export const hoverReveals = (selectorList: string): string[] =>
  selectorList
    .split(/,(?![^()]*\))/)
    .map((s) => s.trim())
    .filter(
      (s) => /^[^\s>+~]*\s*[\s>+~]\s*[^\s>+~]/.test(s.slice(s.lastIndexOf(':hover') + 6)) && s.includes(':hover')
    );

// ---- Clipping, WCAG 1.4.4 and 1.4.12 ----

/**
 * True when text reaches outside a clipping box on an axis that clips, while the piece it belongs to (`owner`, the text
 * box by default) shows at least in part. A piece wholly outside the box (an off-screen panel) is hidden on purpose.
 */
export const partlyCut = (
  text: Box,
  clip: Box,
  axes: { x: boolean; y: boolean } = { x: true, y: true },
  owner: Box = text,
  slack = 1.5
): boolean => {
  const inside =
    owner.x < clip.x + clip.w && owner.x + owner.w > clip.x && owner.y < clip.y + clip.h && owner.y + owner.h > clip.y;
  if (!inside) return false;
  return (
    (axes.x && (text.x < clip.x - slack || text.x + text.w > clip.x + clip.w + slack)) ||
    (axes.y && (text.y < clip.y - slack || text.y + text.h > clip.y + clip.h + slack))
  );
};
/** True when two line boxes cover each other by more than a sliver in both directions. */
export const overlapping = (a: Box, b: Box, min = 4): boolean =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > min &&
  Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > Math.max(min, Math.min(a.h, b.h) * 0.4);

/** The odd one out: the only item whose look differs from all the others (needs two looks that split n - 1 and 1). -1 if none. */
export const oddOne = (looks: Look[]): number => {
  if (looks.length < 3) return -1;
  const keys = looks.map((l) => JSON.stringify(Object.entries(l).sort()));
  const kinds = new Map<string, number[]>();
  keys.forEach((k, i) => kindsAdd(kinds, k, i));
  if (kinds.size !== 2) return -1;
  const one = [...kinds.values()].find((v) => v.length === 1);
  return one?.[0] ?? -1;
};
const kindsAdd = (m: Map<string, number[]>, k: string, i: number) => m.set(k, [...(m.get(k) ?? []), i]);
/** What a state attribute says: 'on', 'off' or '' (not there). aria-current="false" is off; any other value is on. */
export const stateOf = (attrs: Record<string, string | null>): '' | 'on' | 'off' => {
  const vals = Object.values(attrs).filter((v): v is string => v !== null);
  if (!vals.length) return '';
  return vals.some((v) => v !== 'false') ? 'on' : 'off';
};

/** The part of a box inside a clipping box, on the axes that clip; null when nothing of it shows. */
export const cropBox = (b: Box, clip: Box, axes: { x: boolean; y: boolean }): Box | null => {
  const x = axes.x ? Math.max(b.x, clip.x) : b.x;
  const y = axes.y ? Math.max(b.y, clip.y) : b.y;
  const w = (axes.x ? Math.min(b.x + b.w, clip.x + clip.w) : b.x + b.w) - x;
  const h = (axes.y ? Math.min(b.y + b.h, clip.y + clip.h) : b.y + b.h) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
};
