// Focus order: a numbered badge at each Tab stop's top-left corner, joined by a dashed line in Tab order; what looks pressable but
// Tab can't reach is outlined.
import { KIT } from '../../../kit-ui/colours.ts';
import { BADGES, EDGE, layer, LINES, MARK, notTheApp, outline, placeMarkers, visibleRect } from '../marks.ts';
import { openSheet, tabStops, underSheet } from '../focus.ts';
import { G_ORDER } from '../shared.ts';
import { W } from '../words.ts';
import type { View } from './view.ts';
import { TEXT } from '../../../kit-ui/sizes.ts';
import { SCREEN_FONT } from '../../../kit-ui/font.ts';

export const stopsOf = (root: HTMLElement): HTMLElement[] => {
  const sheet = openSheet(root, notTheApp);
  return tabStops(root, notTheApp).filter((el) => !underSheet(el, sheet));
};

// Looks pressable but Tab can't reach it: a pressable role or a pointer cursor, not inside or holding a stop; the outermost only;
// arrow-key patterns (tabs, radio groups, menus) left out.
const PRESS_ROLES = /^(button|link|tab|checkbox|switch|radio|menuitem|menuitemcheckbox|menuitemradio|option)$/;
const ROVING = '[role="tablist"], [role="radiogroup"], [role="menu"], [role="menubar"], [role="listbox"]';
const looksPressable = (el: HTMLElement) => PRESS_ROLES.test(el.getAttribute('role') ?? '') || getComputedStyle(el).cursor === 'pointer';
const unreachable = (root: HTMLElement, stops: HTMLElement[]): HTMLElement[] => {
  const stopSet = new Set(stops);
  const out: HTMLElement[] = [];
  const sheet = openSheet(root, notTheApp);
  const skipped = (el: HTMLElement) =>
    notTheApp(el) ||
    underSheet(el, sheet) ||
    el.closest('[inert]') ||
    el.closest('[aria-hidden="true"]') ||
    el.matches(':disabled, [aria-disabled="true"]') ||
    !el.checkVisibility({ checkVisibilityCSS: true });
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('*'))) {
    if (stopSet.has(el) || !looksPressable(el) || skipped(el)) continue;
    if (stops.some((stop) => stop.contains(el) || el.contains(stop))) continue;
    if (el.getAttribute('tabindex') === '-1' && el.closest(ROVING)) continue;
    const parent = el.parentElement;
    if (parent && parent !== root && looksPressable(parent) && !skipped(parent) && !stopSet.has(parent)) continue;
    out.push(el);
  }
  return out;
};

// Quieter than Accessibility issues' tags (her call 1 Dec): smaller circles, a lighter line.
const H = 18;
const widthOf = (n: number) => Math.max(H, String(n).length * 7 + 10);

export const focusOrder: View = {
  global: G_ORDER,
  screenOnly: true,
  key: (g) => (g[G_ORDER] === 'on' ? 'on' : ''),
  start: () => {
    let on: HTMLElement | null = null;
    return {
      apply: (root) => {
        on?.remove();
        on = layer();
        const ink = KIT.a11y.focusInk;
        const stops = stopsOf(root);
        const edge = EDGE;
        const wanted: { n: number; box: DOMRect; w: number }[] = [];
        stops.forEach((el, i) => {
          const r = visibleRect(el);
          if (r) wanted.push({ n: i + 1, box: r, w: widthOf(i + 1) });
        });
        const sx = window.scrollX;
        const sy = window.scrollY;
        const spots = placeMarkers(
          wanted.map((p) => ({ box: { left: p.box.left + sx, top: p.box.top + sy, right: p.box.right + sx, bottom: p.box.bottom + sy }, w: p.w, h: H })),
          { left: sx + edge, top: sy + edge, right: sx + document.documentElement.clientWidth - edge, bottom: sy + window.innerHeight - edge }
        );
        const points = wanted.map((p, i) => {
          const at = spots[i] as { x: number; y: number };
          return { n: p.n, w: p.w, x: at.x + p.w / 2, y: at.y + H / 2 };
        });
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute(MARK, 'lines');
        Object.assign(svg.style, {
          position: 'absolute',
          left: '0',
          top: '0',
          width: `${Math.max(document.documentElement.scrollWidth, window.innerWidth)}px`,
          height: `${Math.max(document.documentElement.scrollHeight, window.innerHeight)}px`,
          overflow: 'visible',
          pointerEvents: 'none',
          zIndex: LINES
        });
        if (points.length > 1) {
          const line = document.createElementNS(ns, 'polyline');
          line.setAttribute('points', points.map((p) => `${p.x},${p.y}`).join(' '));
          line.setAttribute('fill', 'none');
          line.setAttribute('stroke', ink);
          line.setAttribute('stroke-opacity', '0.45');
          line.setAttribute('stroke-width', '1');
          line.setAttribute('stroke-dasharray', '4 3');
          line.setAttribute('stroke-linejoin', 'round');
          svg.append(line);
        }
        on.append(svg);
        const lost = unreachable(root, stops);
        for (const el of lost) {
          const r = visibleRect(el);
          if (r) outline(on, r, W.cantReach, W.cantReachTip);
        }
        for (const p of points) {
          const badge = document.createElement('div');
          badge.setAttribute(MARK, 'badge');
          badge.textContent = String(p.n);
          Object.assign(badge.style, {
            position: 'absolute',
            left: `${p.x}px`,
            top: `${p.y}px`,
            transform: 'translate(-50%, -50%)',
            width: `${p.w}px`,
            height: `${H}px`,
            boxSizing: 'border-box',
            borderRadius: `${H / 2}px`,
            background: KIT.a11y.focusBadge,
            border: `1.5px solid ${ink}`,
            boxShadow: `0 0 0 1.5px ${KIT.a11y.focusBadge}`,
            color: ink,
            font: `600 ${TEXT.tiny}px/15px ${SCREEN_FONT}`,
            textAlign: 'center',
            zIndex: BADGES
          });
          on.append(badge);
        }
        document.body.append(on);
      },
      undo: () => {
        on?.remove();
        on = null;
      }
    };
  }
};
