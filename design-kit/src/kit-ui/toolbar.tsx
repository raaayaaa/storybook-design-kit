/** @jsxRuntime classic */
// The kit's toolbar pieces: every product's toolbar item comes from here, so all look and act the same.
// A toggle like Storybook's own (28 px, 14 px icon; on: accent icon on a 7% tint), the box round a group (the zoom),
// and addKitTool, which places an item in the kit's group. Storybook's own buttons are never moved: only the kit's wrappers get an
// order and a divider.
import React from 'react';
import { addons, types } from 'storybook/manager-api';
import { usePanel, type PanelLook } from './theme';
import { useStyleTag } from './style-tag';
import { CORNER, SPACE, TEXT } from './sizes';
import { Tip } from './tip';

/** Where an item sits: on the left View, Check, Try; on the right Edit mode, Share. Its wrapper's CSS order comes from these. */
export type ToolbarCluster = 'view' | 'check' | 'try' | 'right';
const CLUSTER_BASE: Record<ToolbarCluster | 'start', number> = { start: 100, view: 200, check: 300, try: 400, right: 500 };
/** Places in each cluster: View (3 sizes, zoom), Check (layout guides, key, hide work in progress), Try (click-through); right: Edit mode, Share. */
export const PLACE = {
  threeSizes: 1,
  zoom: 2,
  layoutGuides: 1,
  checkKey: 2,
  hideWip: 3,
  clickThrough: 1,
  editMode: 1,
  share: 2
} as const;
/** Marks the wrapper of each kit toolbar item (the divider finds them by it). */
export const TOOLBAR_ATTR = 'data-dk-tb';

const CSS_ID = 'design-kit-toolbar-css';
const Css = ({ P }: { P: PanelLook }) => {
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

/**
 * A toolbar toggle. `pressed` undefined: a plain button (opens something); true / false: on / off (aria-pressed).
 * `disabled` greys it out.
 */
export const ToolbarButton = ({
  label,
  pressed,
  disabled,
  onClick,
  children
}: {
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  children: React.ReactNode;
}) => {
  const P = usePanel();
  return (
    <Tip text={label}>
      <button
        type="button"
        className="dk-tb-btn"
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        onClick={onClick}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: 28,
          minWidth: 28,
          padding: `0 ${SPACE.small}px`,
          border: 0,
          borderRadius: CORNER.small,
          background: pressed ? `color-mix(in srgb, ${P.accent} 7%, transparent)` : 'transparent',
          color: pressed ? P.accentText : P.muted,
          opacity: disabled ? 0.45 : 1,
          cursor: disabled ? 'not-allowed' : 'pointer',
          fontFamily: P.font
        }}
      >
        {children}
      </button>
    </Tip>
  );
};

/** The box round a group of controls in the toolbar (the zoom: - / % / +). */
export const ToolbarBox = ({ label, children, ...rest }: { label: string; children: React.ReactNode } & React.HTMLAttributes<HTMLDivElement>) => {
  const P = usePanel();
  return (
    <div
      role="group"
      aria-label={label}
      {...rest}
      style={{ display: 'flex', alignItems: 'center', flex: '0 0 auto', padding: SPACE.hair, borderRadius: CORNER.medium, background: P.card, border: `1px solid ${P.line}`, alignSelf: 'center', ...rest.style }}
    >
      {children}
    </div>
  );
};

/** A small text button in a ToolbarBox or its menu; `tip`: its tooltip. */
export const BoxButton = ({ tip, style, ...rest }: { tip?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) => {
  const P = usePanel();
  const button = (
    <button
      type="button"
      {...rest}
      style={{ border: 0, background: 'transparent', color: P.text, fontFamily: P.font, fontSize: TEXT.small, fontWeight: 600, lineHeight: 1, height: 24, minWidth: 22, padding: `0 ${SPACE.tiny}px`, borderRadius: CORNER.small, cursor: 'pointer', ...style }}
    />
  );
  return tip ? <Tip text={tip}>{button}</Tip> : button;
};

/** A 14 px stroke icon from path data on a 24 x 24 grid (Lucide's form). */
export const ToolbarIcon = ({ paths }: { paths: readonly string[] }) => (
  <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {paths.map((d) => (
      <path key={d} d={d} />
    ))}
  </svg>
);

// The places taken on the right, shared by every product's bundle (one record on the page): the first one draws the divider.
const rightPlaces = (): Set<number> => {
  const g = globalThis as unknown as { __designKitRightPlaces?: Set<number> };
  return (g.__designKitRightPlaces ??= new Set<number>());
};

/** Adds a product's item to the kit's group (on the right for cluster 'right'). Story view by default. */
export const addKitTool = (
  id: string,
  item: { title: string; cluster: ToolbarCluster; place?: number; render: () => React.ReactNode; match?: (p: { viewMode?: string }) => boolean }
) => {
  if (item.cluster === 'right') rightPlaces().add(item.place ?? 0);
  addons.add(id, {
    type: item.cluster === 'right' ? types.TOOLEXTRA : types.TOOL,
    title: item.title,
    match: item.match ?? (({ viewMode }: { viewMode?: string }) => viewMode === 'story'),
    render: () => (
      <ToolbarItem cluster={item.cluster} place={item.place}>
        {item.render()}
      </ToolbarItem>
    )
  });
};

/** The wrapper of every kit toolbar item: its mark, its place, and the toolbar CSS (once, in the host's colours). */
export const ToolbarItem = ({ cluster, place = 0, children }: { cluster: ToolbarCluster | 'start'; place?: number; children: React.ReactNode }) => {
  const P = usePanel();
  return (
    <span
      {...{ [TOOLBAR_ATTR]: cluster }}
      {...(cluster === 'right' && place === Math.min(...rightPlaces()) ? { 'data-dk-first': '' } : {})}
      style={{ order: CLUSTER_BASE[cluster] + place }}
    >
      <Css P={P} />
      {children}
    </span>
  );
};
