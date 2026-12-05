/** @jsxRuntime classic */
// Screen sizes, manager side: connects Storybook to the stage (stage.ts), the panel (panel.tsx) and the toolbar items (tools.tsx).
// Everything reads the same globals, so the panel, the address and Share's link agree.
import React from 'react';
import { addons, types, useArgs, useChannel, useGlobals, useParameter, useStorybookState } from 'storybook/manager-api';
import { useBackground } from '../../kit-ui/background';
import { onCanvas, useKitLook } from '../../kit-ui/look';
import { onReload } from '../../kit-ui/reload';
import type { FrameLook } from './frame';
import { addToTab } from '../../kit-ui/tabs';
import { viewportSize, type ViewportParam } from '../../viewport';
import { addKitTool, PLACE } from '../../kit-ui/toolbar';
import { SELECTORS } from './adapter';
import { eventOf, G_H, G_SIZE, G_W, readState } from './device';
import { EVT_CAN_PAN, EVT_CSS_WIDTHS, EVT_PAGE_EDGES, EVT_PAGE_HEIGHT, EVT_SCREEN_SIZE, EVT_ZOOM } from './events';
import { resolveBreakpoints } from './options';
import { Panel } from './panel';
import { pageConfig } from './settings';
import { createStage } from './stage';
import { getStatus, setStatus, useStatus } from './status';
import { frameGlobals, threeIsOn, threeStates } from './three';
import { ThreeSizesTool, ZoomTool } from './tools';
import { WORDS as W } from './words';
import { isTyping, usesSpace, zoomKey, type ZoomAction } from './zoom';

const ADDON_ID = `${__KIT_NAME__}/screen-sizes`;

// The stage drawing now (the toolbar, another React tree, drives it).
let liveStage: ReturnType<typeof createStage> | undefined;

// Storybook's own Viewport value, if any: a string or { value }.
const hasStorybookViewport = (globals: Record<string, unknown>): boolean => {
  const v = globals.viewport as unknown;
  return typeof v === 'string' ? v !== '' : typeof v === 'object' && v !== null && Boolean((v as { value?: unknown }).value);
};

// Only a plain colour from the page goes into the drawing.
const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

// Always there, round the preview: keeps the stage, the keys, the page's messages and the public event up to date. Draws nothing.
const Stage = () => {
  const [globals, updateGlobals] = useGlobals();
  const [args] = useArgs();
  const theme = useKitLook();
  // Storybook's Background button colours the canvas round the screen too.
  const background = useBackground();
  // The app's colours at the screen's edges, for the system bars.
  const [app, setApp] = React.useState<FrameLook['app']>();
  const look = { ...onCanvas(theme, background), app };
  const status = useStatus();
  const { viewMode, storyId = '', index } = useStorybookState() as { viewMode?: string; storyId?: string; index?: Record<string, { prepared?: boolean }> };
  const prepared = Boolean(index?.[storyId]?.prepared);
  const viewport = useParameter<{ options?: unknown } | undefined>('viewport', undefined);
  const stage = React.useRef<ReturnType<typeof createStage> | undefined>(undefined);
  // From the page: the widths its CSS switches at, and its own height (for Full length, per story).
  const [cssWidths, setCssWidths] = React.useState<number[]>([]);
  const [page, setPage] = React.useState({ story: '', h: 0 });
  const story = React.useRef(storyId);
  story.current = storyId;
  const emit = useChannel({
    [EVT_CSS_WIDTHS]: (widths: number[]) => setCssWidths(Array.isArray(widths) ? widths : []),
    [EVT_PAGE_HEIGHT]: (h: number) => typeof h === 'number' && h > 0 && setPage({ story: story.current, h }),
    [EVT_PAGE_EDGES]: (e: { top?: unknown; bottom?: unknown }) => isHex(e?.top) && isHex(e?.bottom) && setApp({ top: e.top, bottom: e.bottom }),
    // A zoom gesture over the page: its px become manager px here.
    [EVT_ZOOM]: (a: ZoomAction) => {
      const st = stage.current;
      if (!st || !getStatus().active) return;
      if (a.kind === 'fit') st.fit();
      else if (a.kind === 'actual') st.actual();
      else if (a.kind === 'pan') st.panBy(a.dx, a.dy);
      else if (a.kind === 'space') st.setSpace(a.on);
      else {
        const at = st.fromPage(a.x, a.y);
        st.zoomBy(a.factor, at?.x, at?.y);
      }
    }
  });
  // Reload: the zoom too
  React.useEffect(() => onReload(addons.getChannel(), () => stage.current?.fit()), []);
  const state = readState(globals);
  const active = viewMode === 'story';

  // Snap points: the kit option, else the story's CSS.
  React.useEffect(() => {
    setStatus({ breakpoints: resolveBreakpoints({ option: pageConfig().breakpoints, detected: cssWidths }) });
  }, [cssWidths.join()]);

  React.useEffect(() => {
    stage.current ??= createStage((r) => setStatus(r));
    liveStage = stage.current;
    // The args the person changed travel to 3 sizes' frames as Storybook writes them in the address.
    const three = threeIsOn(globals)
      ? { states: threeStates(globals), globals: frameGlobals(globals), args: new URL(window.location.href).searchParams.get('args') ?? '' }
      : null;
    setStatus({ active: active && (state.kind !== 'off' || three !== null) });
    stage.current.update({
      state,
      look,
      active,
      story: storyId,
      marks: status.breakpoints.list,
      pageHeight: page.story === storyId ? page.h : 0,
      three,
      stateFor: (w, h) => readState({ ...globals, [G_SIZE]: 'custom', [G_W]: w, [G_H]: h }),
      commit: (w, h) => updateGlobals({ [G_SIZE]: 'custom', [G_W]: w, [G_H]: h })
    });
  }, [JSON.stringify(globals), JSON.stringify(args), JSON.stringify(look), active, storyId, status.breakpoints.list.join(), page]);

  // Keys over the manager: Shift+1 Fit, Shift+0 100%, Space held to move the view (inside the page: preview.ts).
  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!getStatus().active || isTyping(e.target)) return;
      const k = zoomKey(e);
      if (k) {
        e.preventDefault();
        k === 'fit' ? stage.current?.fit() : stage.current?.actual();
      } else if (e.code === 'Space' && !e.metaKey && !e.ctrlKey && !e.altKey && !usesSpace(e.target) && getStatus().canPan) {
        e.preventDefault();
        stage.current?.setSpace(true);
      }
    };
    const up = (e: KeyboardEvent) => e.code === 'Space' && stage.current?.setSpace(false);
    const blur = () => stage.current?.setSpace(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);
  // The page only takes Space and drags while the view can move.
  React.useEffect(() => void emit(EVT_CAN_PAN, status.canPan && status.active), [status.canPan, status.active]);
  // The panel's width bar, while held, shows its size on the canvas.
  React.useEffect(() => stage.current?.preview(status.live), [status.live?.w, status.live?.h]);
  React.useEffect(
    () => () => {
      stage.current?.destroy();
      if (liveStage === stage.current) liveStage = undefined;
      stage.current = undefined; // a remount (React strict mode) starts a fresh stage
    },
    []
  );

  // The project's own start viewport is the start size, unless the address already carries a size.
  const adopted = React.useRef(/(^|;)screenSize:/.test(new URL(window.location.href).searchParams.get('globals') ?? ''));
  // While a size is on, Storybook's own viewport goes back to its start, so the two never disagree.
  const resetTried = React.useRef('');
  React.useEffect(() => {
    if (state.kind === 'off' || !hasStorybookViewport(globals)) return void (resetTried.current = '');
    if (!adopted.current) {
      if (!prepared) return; // the story's viewports are not known yet
      adopted.current = true;
      const own = viewportSize(globals, viewport as ViewportParam);
      if (own) return updateGlobals({ [G_SIZE]: 'custom', [G_W]: own.w, [G_H]: own.h });
    }
    const key = JSON.stringify(globals.viewport);
    if (resetTried.current === key) return;
    resetTried.current = key;
    updateGlobals({ viewport: { value: undefined, isRotated: false } });
  }, [state.kind, globals.viewport, prepared]);

  // The public event, on every change (and once at the start).
  const payload = JSON.stringify(eventOf(active ? state : readState({})));
  React.useEffect(() => void emit(EVT_SCREEN_SIZE, JSON.parse(payload)), [payload]);
  return null;
};

// While Screen sizes is on: one zoom and one size only (Storybook's own are hidden), and the Background button is its icon alone.
const tidyToolbar = () => {
  const style = document.createElement('style');
  style.textContent = `${SELECTORS.zoom}, ${SELECTORS.viewport} { display: none !important; }
${SELECTORS.background} { font-size: 0 !important; gap: 0 !important; }`;
  document.head.append(style);
};

addons.register(ADDON_ID, () => {
  tidyToolbar();
  addKitTool(`${ADDON_ID}/three`, { title: W.toolbar.threeSizes, cluster: 'view', place: PLACE.threeSizes, render: () => <ThreeSizesTool /> });
  addKitTool(`${ADDON_ID}/zoom`, { title: W.toolbar.zoom, cluster: 'view', place: PLACE.zoom, render: () => <ZoomTool stage={() => liveStage} /> });
  addons.add(`${ADDON_ID}/stage`, {
    type: types.PREVIEW,
    // A wrapper round the preview: draws nothing itself, hands the preview on as it came.
    render: ({ children }: { children?: React.ReactNode }) => (
      <>
        <Stage />
        {children}
      </>
    )
  });
  addToTab('kit', { id: 'screen-size', order: 10, render: () => <Panel /> });
});

export {};
