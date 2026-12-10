/** @jsxRuntime classic */
// Screen sizes' toolbar items: the 3 sizes button, then the zoom box (- / the scale with a Fit and 100% menu / +).
import React from 'react';
import { useGlobals } from 'storybook/manager-api';
import { KIT } from '../../kit-ui/colours';
import { usePanel } from '../../kit-ui/panel';
import { BoxButton, ToolbarBox, ToolbarButton, ToolbarIcon } from '../../kit-ui/toolbar';
import { ZOOM_STEP } from './camera';
import { G_THREE } from './device';
import { KIT_ICONS } from '../../kit-ui/icons';
import type { createStage } from './stage';
import { useStatus } from './status';
import { threeIsOn } from './three';
import { WORDS as W } from './words';
import { CORNER, SPACE } from '../../kit-ui/sizes';
import { askMap, useMapScale } from '../../kit-ui/map-zoom';

type Stage = ReturnType<typeof createStage>;

export const ThreeSizesTool = () => {
  const [globals, updateGlobals] = useGlobals();
  const on = threeIsOn(globals);
  return (
    <ToolbarButton label={W.toolbar.threeSizes} pressed={on} onClick={() => updateGlobals({ [G_THREE]: on ? 'off' : 'on' })}>
      <ToolbarIcon paths={KIT_ICONS.devices} />
    </ToolbarButton>
  );
};

/** Shown only while something is drawn. `stage` is the stage drawing now. */
export const ZoomTool = ({ stage }: { stage: () => Stage | undefined }) => {
  const P = usePanel();
  const status = useStatus();
  const [menu, setMenu] = React.useState<{ x: number; y: number } | null>(null);
  const group = React.useRef<HTMLSpanElement>(null);
  // On a journey map the zoom is the map's
  const map = useMapScale();
  const shown = map !== null || (status.active && !status.note);
  React.useEffect(() => {
    if (!shown) setMenu(null);
    if (!menu) return;
    const close = (e?: Event) => {
      if (e?.target instanceof Node && group.current?.contains(e.target)) return;
      setMenu(null);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', key);
    window.addEventListener('blur', close);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', key);
      window.removeEventListener('blur', close);
    };
  }, [menu, shown]);
  if (!shown) return null;
  const rows = [
    { label: W.toolbar.fit, keys: 'Shift+1', run: () => askMap({ kind: 'fit' }) || stage()?.fit() },
    { label: W.toolbar.actual, keys: 'Shift+0', run: () => askMap({ kind: 'actual' }) || stage()?.actual() }
  ];
  return (
    <span ref={group} style={{ display: 'inline-flex' }}>
      <ToolbarBox label={W.toolbar.zoom}>
        <BoxButton tip={W.toolbar.zoomOut} aria-label={W.toolbar.zoomOut} onClick={() => askMap({ factor: 1 / ZOOM_STEP }) || stage()?.zoomBy(1 / ZOOM_STEP)}>
          −
        </BoxButton>
        <BoxButton
          tip={W.toolbar.zoom}
          aria-haspopup="menu"
          aria-expanded={menu !== null}
          aria-live="polite"
          style={{ minWidth: 40, textAlign: 'center' }}
          onClick={(e) => {
            if (menu) return setMenu(null);
            const r = e.currentTarget.getBoundingClientRect();
            setMenu({ x: Math.max(4, Math.min(r.left, window.innerWidth - 120)), y: r.bottom + 4 });
          }}
        >
          {Math.round((map ?? status.scale) * 100)}%
        </BoxButton>
        <BoxButton tip={W.toolbar.zoomIn} aria-label={W.toolbar.zoomIn} onClick={() => askMap({ factor: ZOOM_STEP }) || stage()?.zoomBy(ZOOM_STEP)}>
          +
        </BoxButton>
        {menu ? (
          <div
            role="menu"
            style={{ position: 'fixed', left: menu.x, top: menu.y, zIndex: 100000, minWidth: 110, padding: SPACE.tiny, borderRadius: CORNER.medium, background: P.card, border: `1px solid ${P.line}`, boxShadow: KIT.menuShadow }}
          >
            {rows.map((r) => (
              <BoxButton
                key={r.label}
                role="menuitem"
                aria-keyshortcuts={r.keys}
                style={{ display: 'block', width: '100%', height: 28, textAlign: 'left', padding: `0 ${SPACE.row}px`, whiteSpace: 'nowrap' }}
                onClick={() => {
                  r.run();
                  setMenu(null);
                }}
              >
                {r.label}
              </BoxButton>
            ))}
          </div>
        ) : null}
      </ToolbarBox>
    </span>
  );
};
