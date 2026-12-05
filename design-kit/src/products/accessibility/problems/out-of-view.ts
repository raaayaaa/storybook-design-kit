// Texts scrolled out of view inside the screen: axe says something covers them and measures nothing. Their contrast is measured here.
import { visibleRect } from '../marks.ts';
import { backdropOf, fadedOut, parseColor } from './base.ts';
import type { AxeNode, AxeResult } from './axe.ts';
import { textRatio } from './checks-states.ts';

const COVERED = ['bgOverlap', 'elmPartiallyObscured', 'elmPartiallyObscuring'];
const hex = (rgb: readonly number[]) => `#${rgb.slice(0, 3).map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;
/** Cut off by a scroll area (or wholly outside it). */
const scrolledAway = (el: Element) => {
  const all = el.getBoundingClientRect();
  const seen = visibleRect(el);
  return !seen || seen.height < all.height - 1 || seen.width < all.width - 1;
};

/** axe's result with those texts measured: too low is a finding like any other, enough is nothing. */
export const measureOutOfView = (result: AxeResult, find: (target: unknown[]) => Element | null): AxeResult => {
  const low: AxeNode[] = [];
  const keep = (n: AxeNode) => {
    const data = n.any?.[0]?.data as { messageKey?: string } | undefined;
    const el = COVERED.includes(data?.messageKey ?? '') ? find(n.target) : null;
    if (!el || !scrolledAway(el)) return true;
    const m = fadedOut(el) ? null : textRatio(el);
    const fg = parseColor(getComputedStyle(el).color);
    const bg = backdropOf(el);
    if (!m || !fg || !bg) {
      // a picture or a see-through text: still to be checked by eye, for the right reason
      if (data) data.messageKey = bg ? 'fgAlpha' : 'bgImage';
      return true;
    }
    if (m.ratio >= m.need) return false;
    // the same words axe uses, so the same colours count as one finding
    const s = getComputedStyle(el);
    const size = parseFloat(s.fontSize);
    const found = { fgColor: hex(fg.rgb), bgColor: hex(bg), contrastRatio: m.ratio, expectedContrastRatio: `${m.need}:1`, fontSize: `${((size * 72) / 96).toFixed(1)}pt (${size}px)`, fontWeight: Number(s.fontWeight) >= 700 ? 'bold' : 'normal' };
    low.push({ target: n.target, any: [{ data: found }] });
    return false;
  };
  const incomplete = result.incomplete.map((r) => (r.id === 'color-contrast' ? { ...r, nodes: r.nodes.filter(keep) } : r));
  const had = result.violations.some((r) => r.id === 'color-contrast');
  const violations = result.violations.map((r) => (r.id === 'color-contrast' ? { ...r, nodes: [...r.nodes, ...low] } : r));
  return { violations: had || !low.length ? violations : [{ id: 'color-contrast', help: '', nodes: low }, ...violations], incomplete };
};
