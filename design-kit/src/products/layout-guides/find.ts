// Layout guides: what to draw, read from the app's own CSS. No settings: a screen without margins or a content
// column has nothing to draw (the button is then off).

/** The parts of an element this reads (a DOM element has them; tests pass plain objects). */
export type Node = { children: ArrayLike<Node> | Node[]; getBoundingClientRect: () => { left: number; top: number; width: number; height: number } };
export type Style = { maxWidth: string; paddingLeft: string; paddingRight: string; paddingTop: string; paddingBottom: string };
export type Box = { left: number; top: number; width: number; height: number };
export type Layout = {
  /** The content column's box when the app caps its width (max-width, narrower than the page). */
  cap?: Box & { maxWidth: number };
  /** The element whose padding is the page's margins, and that padding. */
  pad?: { box: Box; left: number; right: number; top: number; bottom: number };
};

// deep enough for apps that wrap a screen in many layers (React Native for web: the margins sit 7 levels down,
// the column 10), with a cap on how many elements are looked at
const DEPTH = 16;
const MAX_NODES = 2000;
const px = (v: string) => parseFloat(v) || 0;
const kids = (n: Node) => Array.from(n.children as ArrayLike<Node>);

/** The page's layout: the first capped column and the first element with padding, near the top of the page. */
export const findLayout = (page: Node, styleOf: (n: Node) => Style): Layout => {
  const pr = page.getBoundingClientRect();
  if (!pr.width || !pr.height) return {};
  const out: Layout = {};
  // a header has padding too: the page's margins are on something tall, a short one only when nothing else has any
  let short: Layout['pad'];
  let level: Node[] = [page];
  let seen = 0;
  for (let d = 0; d < DEPTH && level.length && !(out.cap && out.pad) && seen < MAX_NODES; d++) {
    for (const n of level) {
      if (++seen > MAX_NODES) break;
      const s = styleOf(n);
      const r = n.getBoundingClientRect();
      // a width in %, not a column of its own
      if (!out.cap && s.maxWidth.endsWith('px') && px(s.maxWidth) > 0 && r.width < pr.width - 1 && r.width > 0)
        out.cap = { left: r.left, top: r.top, width: r.width, height: r.height, maxWidth: px(s.maxWidth) };
      const p = { left: px(s.paddingLeft), right: px(s.paddingRight), top: px(s.paddingTop), bottom: px(s.paddingBottom) };
      // the page's margins: padding on an element that fills most of the page (or the capped column)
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

/** Something to draw. */
export const found = (l: Layout) => Boolean(l.cap || l.pad);
