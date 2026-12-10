/** @jsxRuntime classic */
// Journey, manager side: a journey's map, drawn over the canvas while a map story is open (tagged kind:map;
// no tab of its own). It asks Storybook's dev server for the journey model
// (built from the project's code and stories, see server.ts) and draws it: frames in
// walk order, states under their page, stepped lines in the gaps, words in pills. Colours: the kit's (kit-ui).
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { addons, types, useChannel, useGlobals, useParameter, useStorybookApi, useStorybookState } from 'storybook/manager-api';
import { FORCE_REMOUNT } from 'storybook/internal/core-events';
import { KIT } from '../../kit-ui/colours';
import { useCanvasPanel } from '../../kit-ui/background';
import { ensureContrast } from '../../kit-ui/contrast';
import { dotOn } from '../../kit-ui/look';
import { CheckRow, MenuButton, Muted, type PanelLook } from '../../kit-ui/panel';
import { addToTab } from '../../kit-ui/tabs';
import { EVT_MODEL, EVT_REQUEST, type ScanResult } from './shared';
import { indexOf } from './map/index-entries';
import './click/manager';
import { normModel, type Model } from './map/model';
import { withStages } from './map/stages';
import { menuOf, without } from './map/kinds';
import { namesOf, type Names, type StoryName } from './map/names';
import { DEFAULT_SIZE, globalsText, LIVE_K, LIVE_K_NO_PICTURES, screenSize, useLiveLimit, usePictures } from './map/pictures';
import { findEl } from './map/screens';
import { EDIT_CSS, EDIT_ROW_PX, EditBar, EditLayer, EditPanel, shareEdit, useLayoutEdit, type EditItem, type EditLineGeo, type LayoutEdit } from './map/layout-edit';
import { PUBLISHED, usePublished } from './map/published';
import { ListTip, PointerTip, Tip, type PointerTipShow } from '../../kit-ui/tip';
import { bounds, CAP, CARD_FOOT, CARD_TEXT, FW, FW_WIDE, type Anchors, chevron, isCut, isNoName, layout, PILL_H, PILL_MAX, stepped, wordsOf, type Box, type MapLayout, type MapLine, type Measure } from './map/layout';
import { copyText } from '../../kit-ui/copy';
import { onMapAsk, sayMapScale } from '../../kit-ui/map-zoom';
import { CORNER, DOT_GAP, SPACE, TEXT } from '../../kit-ui/sizes';
import { IconButton } from '../../kit-ui/icon-button';
import { KitIcon, type KitIconName } from '../../kit-ui/icons';

/** Screen size's public event (`ScreenSizeEvent`), heard when that product is on. */
const EVT_SCREEN_SIZE = `${__KIT_NAME__}/screen-size`;
type PickedSize = { w: number | null; h: number | null };
const ADDON_ID = `${__KIT_NAME__}/journey`;
const MAP_TAG = 'kind:map';

// ---------- Words ----------
const LEVEL_LONG: Record<string, string> = { main: 'main path', branch: 'side path', everywhere: 'on every page (tab bar, back)' };

// ---------- Text width, measured with the host's font ----------
const useMeasure = (font: string): Measure =>
  useMemo(() => {
    const ctx = document.createElement('canvas').getContext('2d');
    return (t, px = 12, wt = 600) => {
      if (!ctx) return t.length * px * 0.58;
      ctx.font = `${wt} ${px}px ${font}`;
      return ctx.measureText(t).width;
    };
  }, [font]);

// ---------- The canvas look, from the host's colours ----------
const mapLook = (P: PanelLook) => ({
  canvas: P.well,
  frame: P.card,
  ink: P.text,
  quiet: P.muted
});
type Look = ReturnType<typeof mapLook>;

const css = (M: Look, P: PanelLook) => `
.dkj { position: absolute; inset: 0; display: flex; flex-direction: column; background: ${M.canvas}; color: ${M.ink}; font: ${TEXT.body}px/18px ${P.font}; }
.dkj button { font: inherit; color: inherit; }
.dkj-body { flex: 1; display: flex; min-height: 0; position: relative; }
.dkj button:focus-visible, .dkj-fr:focus-visible { outline: 2px solid ${P.accentText}; outline-offset: 2px; }
.dkj-over { flex: 1; overflow: auto; padding: ${SPACE.page}px ${SPACE.section}px ${SPACE.page}px; }
.dkj-over h2 { margin: ${SPACE.page}px 0 ${SPACE.card}px; color: ${M.quiet}; font-size: ${TEXT.body}px; line-height: 18px; font-weight: 700; text-align: center; }
.dkj-over > p { text-align: center; }
.dkj-over ul { margin: 0; padding: 0; list-style: none; }
.dkj-cols { display: flex; flex-wrap: wrap; justify-content: center; row-gap: ${SPACE.section}px; }
.dkj-cols > li { position: relative; width: 168px; box-sizing: border-box; padding: 0 ${SPACE.medium}px; }
.dkj-cols li ul { display: grid; gap: ${SPACE.small}px; margin-top: ${SPACE.card}px; }
.dkj-ones { display: flex; flex-wrap: wrap; justify-content: center; gap: ${SPACE.small}px; }
.dkj-ones li { width: 152px; }
.dkj-over .sec, .dkj-over .scr { display: block; width: 100%; border: 0; border-radius: ${CORNER.medium}px; padding: ${SPACE.small}px ${SPACE.medium}px; overflow-wrap: anywhere; cursor: pointer; }
.dkj-over .sec { padding: ${SPACE.medium}px; background: ${M.frame}; font-weight: 700; box-shadow: 0 2px 10px color-mix(in srgb, ${M.ink} 14%, transparent); }
.dkj-over .sec:hover { box-shadow: 0 4px 18px color-mix(in srgb, ${M.ink} 26%, transparent); }
.dkj-over .scr { background: color-mix(in srgb, ${P.accentText} 12%, ${M.canvas}); }
.dkj-over .scr:hover { background: color-mix(in srgb, ${P.accentText} 24%, ${M.canvas}); }
.dkj-over .scr:disabled { background: none; color: ${M.quiet}; cursor: default; }
.dkj-tree { --tree: color-mix(in srgb, ${M.quiet} 55%, transparent); width: max-content; min-width: 100%; display: grid; justify-items: center; }
.dkj-tree > b { border-radius: ${CORNER.medium}px; padding: ${SPACE.medium}px ${SPACE.large}px; background: ${M.ink}; color: ${M.frame}; }
.dkj-tree .stem { width: 1px; height: ${SPACE.section}px; background: var(--tree); }
.dkj-tree .dkj-cols { flex-wrap: nowrap; }
.dkj-tree .dkj-cols > li { padding-top: ${SPACE.section}px; }
.dkj-tree .dkj-cols > li::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 1px; background: var(--tree); }
.dkj-tree .dkj-cols > li:first-child::before { left: 50%; }
.dkj-tree .dkj-cols > li:last-child::before { right: calc(50% - 1px); }
.dkj-tree .dkj-cols > li::after { content: ''; position: absolute; top: 0; left: 50%; width: 1px; height: ${SPACE.section}px; background: var(--tree); }
.dkj-empty { margin: ${SPACE.page}px auto; max-width: 460px; padding: ${SPACE.large}px ${SPACE.large}px; border-radius: ${CORNER.frame}px; background: ${M.frame}; border: 1px solid ${P.line}; }
.dkj-empty b { display: block; font-size: ${TEXT.title}px; line-height: 22px; font-weight: 600; }
.dkj-empty span { display: block; margin-top: ${SPACE.tiny}px; color: ${M.quiet}; }

${MAP_CSS}
${EDIT_CSS}
`;

type View = { k: number; x: number; y: number };

// ---------- The map's look. Its colours are CSS variables (--b-*), set by boardVars below. ----------
const INK = 'var(--b-ink)';
const MAIN = 'var(--b-main)';
const LIGHT = 'var(--b-light)';
const COLOURS = KIT.map.paths.map((_, i) => `var(--b-c${i})`);
const CANVAS = 'var(--b-canvas)';
const CARD_DARK = 'var(--b-card)';
const QUIET = 'var(--b-quiet)';
const FRAME = 'var(--b-frame)';
// The map's colours, from the canvas it is drawn on
const boardVars = (P: PanelLook): Record<string, string> => {
  const dark = P.segOff !== P.text; // kit-ui: a dark host shows unselected segments muted
  const m = KIT.map;
  // light: the kit's map colours, made stronger only where the background needs it
  const line = (c: string) => ensureContrast(c, P.well, P.text, 3);
  const b = dark
    ? {
        ink: P.text,
        main: `color-mix(in srgb, ${P.text} 90%, ${P.well})`,
        light: `color-mix(in srgb, ${P.text} 68%, ${P.well})`,
        card: `color-mix(in srgb, ${P.text} 14%, ${P.card})`,
        cardInk: P.text,
        cardSub: `color-mix(in srgb, ${P.text} 85%, ${P.card})`,
        // a fine border and a sharper shadow instead of the white halo
        shadow: `0 0 0 1px ${P.line}, ${m.shadowDark}`,
        cardLine: P.line,
        // a state's line keeps its hue, lighter
        colours: m.paths.map((c) => `color-mix(in srgb, ${c} 45%, ${P.text})`)
      }
    : { ink: m.ink, main: line(m.main), light: m.back, card: m.card, cardInk: m.frame, cardSub: m.cardSub, shadow: m.shadow, cardLine: 'transparent', colours: m.paths.map(line) };
  const v: Record<string, string> = {
    '--b-ink': b.ink, '--b-main': b.main, '--b-light': b.light, '--b-canvas': P.well, '--b-card': b.card, '--b-card-ink': b.cardInk, '--b-card-sub': b.cardSub, '--b-quiet': P.muted,
    '--b-frame': P.card, '--b-dot': dotOn(P.text, dark), '--b-shadow': b.shadow, '--b-card-line': b.cardLine
  };
  b.colours.forEach((c, i) => (v[`--b-c${i}`] = c));
  return v;
};
const LIGHT_LINE = 0.3;
const FADE = 0.12;
const LINE_PX = 1.5;
const DOT_PX = 4;
const ZOOM_MIN = 0.15;
const ZOOM_MAX = 2;
const clampK = (k: number) => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, k));
type Band = 'far' | 'mid' | 'near';
const bandOf = (k: number): Band => (k < 0.35 ? 'far' : k < 0.7 ? 'mid' : 'near');
/** Far: the main path only. Mid and near: also lines from a state and lines that happen by themselves. The rest on hover. */
const showsIn = (style: string, band: Band) => (band === 'far' ? style === 'm' : style === 'm' || style === 'br' || style === 'sy');
// 13 px type is about this wide a character on screen (semi-bold)
const ACTS_PX = 62; // the hovered screen's two buttons, with the gap before them
const NAME_PX = 70; // a title needs this much width on the screen
const textPx = (t: string) => t.length * 7.3;
const colourOf = (l: MapLine) =>
  l.style === 'm' ? MAIN : l.style === 'br' || l.style === 'sy' ? (COLOURS[(l.colour ?? 0) % COLOURS.length] ?? MAIN) : LIGHT;
/** A colour faded into the board, solid. */
const faded = (c: string) => `color-mix(in srgb, ${c} ${FADE * 100}%, ${CANVAS})`;

/** A card's icon and colour, from its kind ("Outside the app · Site"). Any other words share one look. */
const CARD_LOOKS: Record<string, [KitIconName, string]> = {
  Start: ['play', KIT.cards.start],
  End: ['flag', KIT.cards.end],
  'Outside the app': ['logOut', KIT.cards.outside],
  Decision: ['split', KIT.cards.decision],
  'No screen yet': ['imageOff', KIT.cards.none],
  Note: ['stickyNote', KIT.cards.note],
  'Story not found': ['triangleAlert', KIT.cards.problem],
  Error: ['triangleAlert', KIT.cards.problem]
};
const cardLook = (kind: string): [KitIconName, string] => CARD_LOOKS[kind.split(' · ')[0]!] ?? ['layers', KIT.cards.other];

const MAP_CSS = `
.dkj-vp { flex: 1; position: relative; overflow: hidden; cursor: grab; touch-action: none; user-select: none; background-color: ${CANVAS}; background-image: radial-gradient(var(--b-dot) 1px, transparent 1px); color: ${INK}; }
.dkj-vp.panning { cursor: grabbing; }
.dkj-world { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
.dkj-world.anim { transition: transform 750ms cubic-bezier(0.4, 0, 0.2, 1); }
@media (prefers-reduced-motion: reduce) { .dkj-world.anim { transition: none; } }
.dkj-fr { position: absolute; box-sizing: border-box; border-radius: ${CORNER.frame}px; overflow: hidden; background: ${FRAME}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: ${SPACE.small}px; padding: ${SPACE.large}px; text-align: center;
  box-shadow: var(--b-shadow); }
.dkj-fr.card { gap: ${CARD_TEXT.gap}px; padding: ${CARD_TEXT.pad}px; }
.dkj-fr b { font-size: ${TEXT.body}px; line-height: 18px; font-weight: 600; overflow-wrap: anywhere; color: ${INK}; }
/* a card: its kind's colour glows from below, with its icon in the corner */
.dkj-fr.card { --glow: 55%; align-items: flex-start; justify-content: flex-start; text-align: left; isolation: isolate; }
.dkj-fr.card::before { content: ''; position: absolute; inset: auto 0 0; height: 75%; z-index: -1; pointer-events: none; background: radial-gradient(50% 100% at 50% 100%, color-mix(in srgb, var(--tint) var(--glow), transparent), transparent) 50% 0 / 90% 100% no-repeat; }
.dkj-fr.card.none { outline: 2px dashed ${QUIET}; outline-offset: -2px; }
.dkj-fr .chip { position: absolute; right: ${SPACE.card}px; bottom: ${SPACE.card}px; display: flex; align-items: center; justify-content: center; width: ${CARD_FOOT.chip}px; height: ${CARD_FOOT.chip}px; border-radius: ${CORNER.pill}px; background: color-mix(in srgb, var(--tint) 45%, ${FRAME}); transition: transform .18s; }
.dkj-fr.card .chip { color: ${INK}; }
.dkj-fr.card .q { position: absolute; left: ${SPACE.card}px; bottom: ${SPACE.card}px; z-index: 1; max-width: ${CARD_FOOT.tag}px; }
/* one that opens another map: the edit band's navy, and all of it is the button */
.dkj-fr.opens { --tint: ${KIT.band.accent}; --glow: 40%; background: ${KIT.band.bg}; box-shadow: 0 0 0 1px ${KIT.band.line}, 0 6px 22px color-mix(in srgb, ${KIT.band.bg} 35%, transparent); }
.dkj-fr.opens:hover::before { animation: dkj-glow 2.4s ease-in-out infinite alternate; }
@keyframes dkj-glow { from { background-position: -150% 0; } to { background-position: 250% 0; } }
.dkj-fr.opens span { color: ${KIT.band.quiet}; }
.dkj-fr .go { font: inherit; font-weight: 600; text-align: left; overflow-wrap: anywhere; color: ${KIT.band.text}; background: none; border: 0; padding: 0; cursor: pointer; }
.dkj-fr .go::after { content: ''; position: absolute; inset: 0; border-radius: ${CORNER.frame}px; }
.dkj-fr .go:focus-visible { outline: none; }
.dkj-fr .go:focus-visible::after { outline: 3px solid ${KIT.band.focus}; outline-offset: -5px; }
.dkj-fr.opens .chip { background: var(--tint); color: ${KIT.band.bg}; }
.dkj-fr.opens:hover .chip { transform: translate(2px, -2px); }
@media (prefers-reduced-motion: reduce) { .dkj-fr.opens:hover::before { animation: none; } .dkj-fr .chip, .dkj-fr.opens:hover .chip { transition: none; transform: none; } }
.dkj-fr span { font-size: ${TEXT.small}px; line-height: 16px; color: ${QUIET}; overflow-wrap: anywhere; }
.dkj-fr.card b, .dkj-fr.card .go { font-size: ${CARD_TEXT.name}px; line-height: ${CARD_TEXT.nameLine}px; }
.dkj-fr.card span { font-size: ${CARD_TEXT.kind}px; line-height: ${CARD_TEXT.kindLine}px; }
.dkj-fr .pic, .dkj-fr .live { position: absolute; left: 0; top: 0; border: 0; pointer-events: none; user-select: none; transition: opacity 200ms; }
.dkj-fr .pic { width: 100%; height: auto; }
.dkj-fr .skel { position: absolute; left: 0; top: 0; transform-origin: 0 0; box-sizing: border-box; display: flex; flex-direction: column; gap: 22px; padding: 28px 28px 36px; background: ${FRAME}; border-radius: 12px; pointer-events: none; }
.dkj-fr .skel .nm { margin: auto 0; font-size: 30px; line-height: 1.3; font-weight: 600; color: ${QUIET}; text-align: center; overflow: hidden; }
.dkj-fr .live { transform-origin: 0 0; background: ${KIT.map.frame}; }
.dkj-fr .upd { position: absolute; top: 6px; right: 6px; z-index: 1; padding: ${SPACE.hair}px ${SPACE.small}px; border-radius: ${CORNER.small}px; background: ${KIT.map.updatingBg}; color: ${KIT.map.updatingInk}; font-size: ${TEXT.tiny}px; line-height: 12px; font-weight: 500; box-shadow: ${KIT.map.lift}; }
.dkj-fr:focus-visible { outline: none; box-shadow: 0 0 0 3px ${FRAME}, 0 0 0 6px ${INK}; }
.dkj-cap { position: absolute; display: flex; align-items: baseline; gap: calc(var(--f) * 0.6); font-weight: 600; font-size: var(--f); white-space: nowrap; color: ${INK}; line-height: 1.3; transition: opacity .15s; }
.dkj .dkj-issues { position: absolute; transform: translate(calc(var(--f) * 0.55), calc(var(--f) * -0.25)); box-sizing: border-box; min-width: calc(var(--f) * 1.7); height: calc(var(--f) * 1.7); padding: 0 calc(var(--f) * 0.5); border: 0; border-radius: ${CORNER.pill}px; background: ${KIT.band.bg}; color: ${KIT.band.text}; font: inherit; font-size: var(--f); font-weight: 700; line-height: calc(var(--f) * 1.7); text-align: center; cursor: pointer; z-index: 3; }
.dkj-issues:hover, .dkj-issues:focus-visible { z-index: 6; }
.dkj-stage { position: absolute; pointer-events: none; border-radius: ${CORNER.frame}px; background: color-mix(in srgb, ${INK} 6%, transparent); }
/* --kit-stage: a project's own colour for the stage cards (white words on it) */
.dkj-stagecard { position: absolute; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center; gap: ${SPACE.tiny}px; padding: ${SPACE.card}px ${SPACE.large}px; border-radius: ${CORNER.frame}px; background: var(--kit-stage, ${KIT.map.card}); color: ${KIT.map.frame}; font-size: ${TEXT.title}px; line-height: 1.2; }
.dkj-stagecard b { line-height: 1.15; }
.dkj-cap .t { overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; }
.dkj-cap .q { font-weight: 500; color: ${QUIET}; }
.dkj-acts { position: absolute; z-index: 5; display: flex; gap: ${SPACE.hair}px; border-radius: ${CORNER.small}px; background: ${CANVAS}; }
.dkj .dkj-acts button { position: relative; display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: ${CORNER.small}px; background: none; color: ${QUIET}; cursor: pointer; }
.dkj .dkj-acts button:hover, .dkj .dkj-acts button:focus-visible { background: color-mix(in srgb, ${INK} 12%, transparent); color: ${INK}; }
.dkj-lines { position: absolute; left: 0; top: 0; width: 10px; height: 10px; overflow: visible; pointer-events: none; }
.dkj-srcs { z-index: 2; }
.dkj-lines path { fill: none; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
.dkj-lines .hit { stroke: transparent; stroke-width: 14px; pointer-events: stroke; cursor: pointer; }
/* zoomed in, a label keeps its size on the screen (--lab) */
.dkj .dkj-lab { position: absolute; box-sizing: border-box; transform: translate(-50%, -50%) scale(var(--lab)); width: max-content; min-height: ${PILL_H}px; padding: ${SPACE.hair}px ${SPACE.row}px; border-radius: ${CORNER.pill}px; background: ${FRAME}; border: 1px solid; margin: 0;
  font-family: inherit; font-size: ${TEXT.small}px; font-weight: 600; line-height: 16px; text-align: center; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; cursor: pointer; transition: opacity .15s; z-index: 1; }
.dkj .dkj-lab.offmap:not(:focus) { clip-path: inset(50%); width: 1px; height: 1px; padding: 0; border: 0; overflow: hidden; }
.dkj-card { position: absolute; box-sizing: border-box; background: ${CARD_DARK}; color: var(--b-card-ink); box-shadow: 0 0 0 1px var(--b-card-line); border-radius: ${CORNER.frame}px; padding: ${SPACE.card}px ${SPACE.large}px; text-align: left; border: 0; font: inherit; overflow: hidden; cursor: pointer; }
.dkj-card:hover { filter: brightness(1.3); }
.dkj-card .h { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; font-size: ${TEXT.body}px; line-height: 1.3; color: var(--b-card-ink); }
.dkj-card .p { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: ${TEXT.body}px; color: var(--b-card-sub); line-height: 1.35; margin-top: ${SPACE.hair}px; }
.dkj-card .go { display: block; text-align: center; margin-top: ${SPACE.small}px; font-size: ${TEXT.body}px; font-weight: 600; color: var(--b-card-ink); opacity: .85; }
.dkj-vp button:focus-visible { outline: 2px solid ${INK}; outline-offset: 2px; }
`;

// A spot on the map, for links: the screen's own words.
const slugOf = (t: string) =>
  t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '');

// Until a screen's picture or live screen is in: a light phone-screen wireframe with its name.
// Drawn at the screen's size and scaled to the frame, as the picture is. Colours follow the board (grey on the light board).
const SKEL = 'color-mix(in srgb, var(--b-quiet) 20%, var(--b-frame))';
const bar = (w: string | number, h: number, r?: number): React.CSSProperties => ({ width: w, height: h, borderRadius: r ?? h / 2, background: SKEL, flex: 'none' });
const Skeleton = ({ name, w, size }: { name: string; w: number; size: { w: number; h: number } }) => (
  <div aria-hidden="true" className="skel" style={{ width: size.w, height: size.h, transform: `scale(${w / size.w})`, border: `3px solid ${SKEL}` }}>
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <span style={bar(70, 14)} />
      <span style={bar(90, 14)} />
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: SPACE.large, marginTop: SPACE.row }}>
      <span style={bar(44, 44)} />
      <span style={bar('55%', 26)} />
    </div>
    <span style={bar('100%', 150, 20)} />
    <span style={bar('85%', 18)} />
    <span style={bar('70%', 18)} />
    <span style={bar('100%', 110, 20)} />
    <span style={bar('60%', 18)} />
    <span className="nm">{name}</span>
  </div>
);

// ---------- One journey on the canvas ----------
const JourneyMap = ({
  measure,
  L,
  names,
  lit,
  setLit,
  openJourney,
  openStory,
  size = DEFAULT_SIZE,
  globals = '',
  settled,
  addressOf,
  onAnchors,
  spot,
  journeyTitle = '',
  edit,
  filter
}: {
  measure: Measure;
  L: MapLayout;
  names: Names;
  lit: string | null;
  setLit: (id: string | null) => void;
  openJourney: (id: string) => void;
  openStory: (storyId: string) => void;
  /** The screen size pictures and live screens are drawn at, and Storybook's settings that change their look. */
  size?: { w: number; h: number };
  globals?: string;
  /** Storybook's settings are in (none of them may change a screen's look). */
  settled: boolean;
  /** A page's address (its first route pattern), to find the link that goes there. */
  addressOf?: (pageId: string) => string | undefined;
  /** Where the buttons that fire lines sit on the pictures; the layout starts the lines there. */
  onAnchors?: (a: Anchors) => void;
  /** ?spot= in the address: the screen to open on. */
  spot?: string | null;
  journeyTitle?: string;
  /** The Filter menu over the map (none when nothing can be hidden). */
  filter: React.ReactNode;
  /** Edit layout (the saved layout, undo, what is picked); off in a built Storybook. */
  edit: LayoutEdit;
}) => {
  const vp = useRef<HTMLDivElement>(null);
  const P = useCanvasPanel();
  const board = useMemo(() => boardVars(P), [P]);
  const [view, setView] = useState<View>({ k: 1, x: 40, y: 40 });
  const [anim, setAnim] = useState(false);
  const [hoverFrame, setHoverFrame] = useState<string | null>(null);
  const [hoverLine, setHoverLine] = useState<string | null>(null);
  const tip = useRef<PointerTipShow>(null);
  const [marked, setMarked] = useState<string | null>(null);
  // the view before a line was picked: letting go goes back to it
  const before = useRef<View | null>(null);
  // the end frame the view last moved to (2nd click on), so the next click goes to the other end
  const atEnd = useRef<string | null>(null);
  const timer = useRef(0);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean; frame: string | null } | null>(null);
  const [panning, setPanning] = useState(false);
  const k = view.k;
  const band = bandOf(k);

  // ---- Pictures and live screens: pictures for the overview, the real screens nearest the middle when zoomed in
  const frames = useMemo(() => {
    const out: { id: string; story: string; x: number; y: number; w: number; h: number }[] = [];
    for (const p of L.J.pages)
      for (const [id, story] of [[p.id, p.story], ...p.states.map((x) => [x.id, x.story] as const)] as const) {
        const n = L.nodes.get(id);
        if (n && story) out.push({ id, story, x: n.x, y: n.y, w: n.w, h: n.h });
      }
    return out;
  }, [L]);
  const middle = () => {
    const r = vp.current;
    const vw = (r?.clientWidth ?? 1200) / k, vh = (r?.clientHeight ?? 800) / k;
    return { vx: -view.x / k, vy: -view.y / k, vw, vh, cx: -view.x / k + vw / 2, cy: -view.y / k + vh / 2 };
  };
  const nearFirst = () => {
    const m = middle();
    return [...frames].sort((a, b) => Math.hypot(a.x + a.w / 2 - m.cx, a.y + a.h / 2 - m.cy) - Math.hypot(b.x + b.w / 2 - m.cx, b.y + b.h / 2 - m.cy));
  };
  const order = useMemo(() => nearFirst().map((f) => f.story), [frames, view]); // eslint-disable-line react-hooks/exhaustive-deps
  // no pictures until Storybook's settings are in: they would be taken twice
  const pictures = usePictures(order, size, globals, !settled);
  // ---- The button that fires each line, found on its page's picture
  const storyOfFrame = useMemo(() => new Map(frames.map((f) => [f.id, f.story])), [frames]);
  // worked out when a picture or the layout changes, not on every frame of a pan
  const anchorKey = useMemo(() => {
    const at: Record<string, { x: number; y: number; w: number; h: number }> = {};
    for (const l of L.lines) {
      const st = storyOfFrame.get(l.from);
      const els = st ? pictures.pic(st)?.els : undefined;
      if (!els || l.level === 'everywhere' || l.kind === 'redirect' || l.kind === 'timer') continue;
      const el = findEl(els, l.button ?? (isNoName(l) ? undefined : l.words), !l.target || l.target.startsWith('jump:') ? undefined : addressOf?.(l.target));
      if (el) at[l.id] = { x: el.x, y: el.y, w: el.w, h: el.h };
    }
    return JSON.stringify(at);
  }, [L, pictures.all, storyOfFrame, size.w, size.h, globals]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    onAnchors?.({ at: JSON.parse(anchorKey), screenW: size.w });
  }, [anchorKey, size.w]); // eslint-disable-line react-hooks/exhaustive-deps
  const [hoverSrc, setHoverSrc] = useState<string[] | null>(null);
  // lines fired by the same button share its outline
  const sources = useMemo(() => {
    const m = new Map<string, { r: { x: number; y: number; w: number; h: number }; ids: string[]; first: MapLine }>();
    for (const l of L.lines) {
      if (!l.src) continue;
      const key = `${l.from}|${Math.round(l.src.x)},${Math.round(l.src.y)},${Math.round(l.src.w)}`;
      const cur = m.get(key) ?? { r: l.src, ids: [], first: l };
      cur.ids.push(l.id);
      m.set(key, cur);
    }
    return [...m.entries()];
  }, [L]);
  const limit = useLiveLimit();
  const [live, setLive] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    const t = setTimeout(() => {
      if (k < (pictures.noBrowser ? LIVE_K_NO_PICTURES : LIVE_K)) return setLive((s) => (s.size ? new Set() : s));
      const m = middle();
      const ids = nearFirst()
        .filter((b) => b.x < m.vx + m.vw && b.x + b.w > m.vx && b.y < m.vy + m.vh && b.y + b.h > m.vy)
        .slice(0, limit)
        .map((b) => b.id);
      setLive((s) => (s.size === ids.length && ids.every((id) => s.has(id)) ? s : new Set(ids)));
    }, 250);
    return () => clearTimeout(t);
  }, [view, frames, limit, pictures.noBrowser]); // eslint-disable-line react-hooks/exhaustive-deps
  const [loaded, setLoaded] = useState<Set<string>>(() => new Set());
  const nameOf = (id: string) => L.nodes.get(id)?.cap?.name ?? id;
  const screenOf = (id: string, story: string | undefined, w: number) => {
    if (!story) return null;
    const pic = pictures.pic(story);
    const isLive = live.has(id);
    const ready = isLive && loaded.has(id);
    return (
      <>
        {!pic?.img && !ready ? <Skeleton name={nameOf(id)} w={w} size={size} /> : null}
        {pic?.img ? <img className="pic" src={pic.img} alt="" draggable={false} style={{ opacity: ready ? 0 : 1 }} /> : null}
        {isLive ? (
          <iframe
            className="live"
            data-id={id}
            title={`${id} (live)`}
            tabIndex={-1}
            // a11y.manual: no accessibility checker in each live screen (memory and speed)
            src={`iframe.html?id=${encodeURIComponent(story)}&viewMode=story&globals=${encodeURIComponent(`${globals ? `${globals};` : ''}a11y.manual:!true`)}`}
            // the picture stays until the story has drawn (its root has content), then a moment more for paint
            onLoad={(e) => {
              const doc = (e.currentTarget as HTMLIFrameElement).contentDocument;
              const t0 = Date.now();
              const wait = () => {
                const drawn = (doc?.getElementById('storybook-root')?.childElementCount ?? 0) > 0;
                if (drawn || !doc || Date.now() - t0 > 8000) window.setTimeout(() => setLoaded((s) => new Set(s).add(id)), 250);
                else window.setTimeout(wait, 100);
              };
              wait();
            }}
            style={{ width: size.w, height: size.h, transform: `scale(${w / size.w})`, opacity: ready ? 1 : 0 }}
          />
        ) : null}
        {pic?.img && (pic.stale || pic.taking) && !ready ? <span className="upd">Updating…</span> : null}
      </>
    );
  };
  useEffect(() => {
    // a live screen that empties itself (a timer that moves on, say) shows its picture again
    if (!loaded.size) return;
    const t = setInterval(() => {
      const gone = Array.from(vp.current?.querySelectorAll<HTMLIFrameElement>('.dkj-fr iframe.live') ?? []).filter((f) => {
        const root = f.contentDocument?.getElementById('storybook-root');
        return root && root.childElementCount === 0;
      });
      if (!gone.length) return;
      const ids = new Set(gone.map((f) => f.dataset.id));
      setLoaded((s) => new Set(Array.from(s).filter((id) => !ids.has(id))));
    }, 1000);
    return () => clearInterval(t);
  }, [loaded]);
  useEffect(() => {
    // a screen that stops being live loads again next time
    setLoaded((s) => (Array.from(s).every((id) => live.has(id)) ? s : new Set(Array.from(s).filter((id) => live.has(id)))));
  }, [live]);

  const go = useCallback((v: View, animate: boolean) => {
    if (animate && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setAnim(true);
      window.setTimeout(() => setAnim(false), 800);
    }
    setView(v);
  }, []);
  // a box in view, centred, its zoom between min and max
  const fitBox = useCallback(
    (b: { x: number; y: number; w: number; h: number }, pad: number, max: number, min = ZOOM_MIN) => {
      const el = vp.current;
      if (!el) return;
      const vw = el.clientWidth, vh = el.clientHeight;
      const nk = clampK(Math.max(min, Math.min(max, (vw - 2 * pad) / b.w, (vh - 2 * pad) / b.h)));
      go({ k: nk, x: vw / 2 - (b.x + b.w / 2) * nk, y: vh / 2 - (b.y + b.h / 2) * nk }, true);
    },
    [go]
  );
  // on opening: the whole journey when that fit is 50% or more, else 50% at the main row's top-left. Fit: the whole journey.
  const fit = useCallback(
    (animate: boolean, whole: boolean) => {
      const el = vp.current;
      if (!el || !L.nodes.size) return;
      const vw = el.clientWidth, vh = el.clientHeight;
      const b = bounds(L, false);
      const fk = clampK(Math.min((vw - 32) / b.w, (vh - 32) / b.h, ZOOM_MAX));
      if (whole || fk >= 0.5) {
        const v = { k: fk, x: (vw - b.w * fk) / 2 - b.x * fk, y: (vh - b.h * fk) / 2 - b.y * fk };
        go([v.k, v.x, v.y].every(Number.isFinite) ? v : { k: 1, x: 40, y: 40 }, animate);
      } else {
        const r = bounds(L, true);
        go({ k: 0.5, x: 24 - r.x * 0.5, y: 24 - r.y * 0.5 }, animate);
      }
    },
    [L, go]
  );
  // a link to one screen (?spot=, the screen's name as a slug) opens on that screen, marked
  const spots = useMemo(() => {
    const used = new Set<string>();
    const out: Record<string, string> = {};
    for (const n of L.nodes.values()) {
      if (n.kind === 'jump') continue;
      const base = slugOf(n.cap?.name ?? '') || slugOf(n.id) || 'screen';
      let sp = base;
      for (let i = 2; used.has(sp); i++) sp = `${base}-${i}`;
      used.add(sp);
      out[n.id] = sp;
    }
    return out;
  }, [L]);
  const target = useMemo(() => (spot ? (Object.entries(spots).find(([, v]) => v === spot)?.[0] ?? null) : null), [spots, spot]);
  // the opening view is worked out again while the layout settles (pictures move the lines), until the map is touched
  const touched = useRef(false);
  // click a screen: zoom to it; double-click: open it full size
  const zoomToFrame = (id: string) => {
    const f = L.nodes.get(id);
    if (!f) return;
    touched.current = true;
    before.current = null;
    setLit(null);
    setMarked(null);
    fitBox({ x: f.x, y: f.y, w: f.w, h: f.h }, 16, 1);
  };
  const lastFrame = useRef<string | null>(null);
  const storyOfNode = (id: string) => frames.find((x) => x.id === id)?.story;
  const [copied, setCopied] = useState<string | null>(null);
  const copySpot = async (id: string, label: string) => {
    const q = new URLSearchParams(window.location.search);
    q.set('spot', spots[id] ?? '');
    const link = `${window.location.origin}${window.location.pathname}?${q.toString()}`;
    if (await copyText(`${journeyTitle}, "${label}": ${link}`)) {
      setCopied(id);
      window.setTimeout(() => setCopied((c) => (c === id ? null : c)), 2000);
    }
  };
  useLayoutEffect(() => {
    if (touched.current) return;
    const t = target ? L.nodes.get(target) : undefined;
    if (t) {
      setMarked(t.id);
      fitBox({ x: t.x - 60, y: t.y - 60, w: t.w + 120, h: t.h + 120 }, 16, 1, 0.3);
      setAnim(false);
    } else fit(false, false);
  }, [fit, target]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = vp.current;
    if (!el) return;
    // a press or a scroll on the board: the person moved the view, so it stops fitting itself (the zoom keys: below)
    const mark = () => (touched.current = true);
    el.addEventListener('pointerdown', mark);
    el.addEventListener('wheel', mark, { passive: true });
    return () => {
      el.removeEventListener('pointerdown', mark);
      el.removeEventListener('wheel', mark);
    };
  }, []);
  useEffect(() => {
    const el = vp.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const unit = e.deltaMode === 1 ? 16 : 1;
      // scroll moves the board; Cmd/Ctrl + scroll (and pinch) zooms at the pointer
      if (e.ctrlKey || e.metaKey)
        setView((v) => {
          const z = clampK(v.k * Math.exp(-Math.max(-10, Math.min(10, e.deltaY * unit)) * 0.01));
          const cx = e.clientX - r.left, cy = e.clientY - r.top, wx = (cx - v.x) / v.k, wy = (cy - v.y) / v.k;
          return { k: z, x: cx - wx * z, y: cy - wy * z };
        });
      else setView((v) => ({ ...v, x: v.x - e.deltaX * unit, y: v.y - e.deltaY * unit }));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  useEffect(() => {
    if (!edit.editing || !L.nodes.size) return;
    const top = view.y + (bounds(L, false).y - 30) * k;
    if (top < EDIT_ROW_PX) go({ ...view, y: view.y + EDIT_ROW_PX - top }, true);
  }, [edit.editing]); // eslint-disable-line react-hooks/exhaustive-deps
  const lineById = (id: string | null) => (id ? L.lines.find((l) => l.id === id) : undefined);
  // letting go of a picked line: back to the view before it
  const letGo = useCallback(() => {
    if (before.current) go(before.current, true);
    before.current = null;
    setLit(null);
    setMarked(null);
  }, [go, setLit]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') letGo();
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return;
      const el = vp.current;
      if (!el || (e.key !== '+' && e.key !== '=' && e.key !== '-' && e.key !== '_')) return;
      touched.current = true;
      setView((v) => {
        const z = clampK(v.k * (e.key === '-' || e.key === '_' ? 0.8 : 1.25)), cx = el.clientWidth / 2, cy = el.clientHeight / 2;
        return { k: z, x: cx - ((cx - v.x) / v.k) * z, y: cy - ((cy - v.y) / v.k) * z };
      });
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [letGo]);
  // The toolbar's zoom (- / Fit / 100% / +) works the map while it is shown, and shows its scale
  const viewNow = useRef(view);
  viewNow.current = view;
  useEffect(() => sayMapScale(view.k), [view.k]);
  useEffect(() => () => sayMapScale(null), []);
  useEffect(
    () =>
      onMapAsk((a) => {
        const el = vp.current;
        if (!el) return;
        touched.current = true;
        if ('kind' in a && a.kind === 'fit') return fit(true, true);
        const v = viewNow.current;
        const z = clampK('factor' in a ? v.k * a.factor : 1), cx = el.clientWidth / 2, cy = el.clientHeight / 2;
        go({ k: z, x: cx - ((cx - v.x) / v.k) * z, y: cy - ((cy - v.y) / v.k) * z }, true);
      }),
    [fit, go]
  );
  // Two fingers on the board: pinch to zoom (one finger still moves it)
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; k: number } | null>(null);
  const spread = () => {
    const [a, b] = [...touches.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) || 1 : 1;
  };
  const letGoTouch = (id: number) => {
    touches.current.delete(id);
    if (!pinch.current) return false;
    if (touches.current.size < 2) pinch.current = null;
    drag.current = null;
    setPanning(false);
    return true;
  };

  const editKey = (id: string) => (edit.editing ? L.lines.find((l) => l.id === id)?.key : undefined);
  // far out the pointer crosses lines all the time: only a click counts there
  const enterLine = (id: string) => {
    if (band === 'far' && !edit.editing) return;
    window.clearTimeout(timer.current);
    setHoverLine(id);
    const ek = editKey(id);
    if (ek) edit.hot(ek);
  };
  const leaveLine = (id: string) => {
    if (editKey(id)) edit.hot(null);
    setHoverLine((h) => (h === id ? null : h));
    timer.current = window.setTimeout(() => setHoverFrame(null), 350);
  };
  // hoverFrame: the page (its lines light up); actsFor: the one screen whose buttons show
  const [actsFor, setActsFor] = useState<string | null>(null);
  const enterFrame = (id: string, screen: string) => {
    window.clearTimeout(timer.current);
    setHoverFrame(id);
    setActsFor(screen);
  };
  const leaveFrame = (id: string) => {
    timer.current = window.setTimeout(() => {
      setHoverFrame((h) => (h === id ? null : h));
      setActsFor(null);
    }, 350);
  };
  // First click: the line stays lit, both frames are outlined in its colour and come into view.
  // 2nd click: the view moves to the frame nearest the click; each click after: to the other frame. A Back has one frame.
  const clickLine = (id: string, e: React.MouseEvent) => {
    const l = lineById(id);
    if (!l) return;
    // Edit layout: a click picks the line (its handles show), no zoom
    if (edit.editing) {
      if (!edit.dragged.current && l.key) edit.selectLine(l.key);
      return;
    }
    const ends = [l.from, l.target].filter((x): x is string => !!x && L.nodes.has(x));
    if (lit === id) {
      const r = vp.current?.getBoundingClientRect();
      if (!r) return;
      const wx = (e.clientX - r.left - view.x) / k, wy = (e.clientY - r.top - view.y) / k;
      const dist = (n: Box) => Math.hypot(Math.max(n.x - wx, 0, wx - n.x - n.w), Math.max(n.y - wy, 0, wy - n.y - n.h));
      const other = atEnd.current ? ends.find((x) => x !== atEnd.current) : undefined;
      const next = other ?? [...ends].sort((a, b) => dist(L.nodes.get(a)!) - dist(L.nodes.get(b)!))[0];
      const n = next ? L.nodes.get(next) : undefined;
      if (n && next) {
        atEnd.current = next;
        // closer on the one frame: it fills the view up to 100%, never further out than now
        fitBox({ x: n.x - 40, y: n.y - CAP - 20, w: n.w + 80, h: n.h + CAP + 60 }, 16, Math.max(1, k), k);
      }
      return;
    }
    if (!before.current) before.current = view;
    atEnd.current = null;
    setMarked(null);
    setLit(id);
    const rects = ends.map((x) => L.nodes.get(x)!);
    if (!rects.length) return;
    const x0 = Math.min(...rects.map((n) => n.x)) - 70, y0 = Math.min(...rects.map((n) => n.y)) - 70 - CAP;
    const x1 = Math.max(...rects.map((n) => n.x + n.w)) + 70, y1 = Math.max(...rects.map((n) => n.y + n.h)) + 70;
    fitBox({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, 24, 1.2, 0.2);
  };

  // What is lit: the picked line, else a line under the pointer, else (not far out) a hovered frame's own lines
  const ofFrame = (id: string) => L.lines.filter((l) => l.from === id || (l.target === id && l.style !== 'tb' && l.style !== 'ho')).map((l) => l.id);
  const active: string[] | null = lit ? [lit] : hoverLine ? [hoverLine] : hoverSrc ? hoverSrc : hoverFrame && band !== 'far' ? ofFrame(hoverFrame) : null;
  const on = (id: string) => !!active && active.includes(id);
  const visible = (l: MapLine) => showsIn(l.style ?? 'tb', band) || on(l.id);
  /** A side line that goes far: light, until it is the one you look at. */
  const light = (l: MapLine) => !!l.long && l.style !== 'm' && !on(l.id) && !(edit.editing && edit.selLine === l.key);
  const ll = lineById(lit);
  const ringColour = ll ? colourOf(ll) : null;
  const ring = new Map<string, string>();
  if (ll && ringColour) {
    ring.set(ll.from, ringColour);
    if (ll.target) ring.set(ll.target, ringColour);
  }
  if (marked) ring.set(marked, INK);
  if (edit.editing && edit.sel) for (const n of L.nodes.values()) if (n.key === edit.sel) ring.set(n.id, MAIN);
  const targetName = (l: { target?: string }) =>
    l.target?.startsWith('jump:') ? `the journey ${names.journey(l.target.slice(5))}` : l.target ? names.at(l.target) : 'the page before';
  const halo = (c?: string) => (c ? `0 0 0 3px ${FRAME}, 0 0 0 6px ${c}` : undefined);

  // keyboard order follows the walk: a page, its states, its words, its Back; then the other journeys
  const groups: React.ReactNode[] = [];
  for (const p of L.J.pages) {
    const n = L.nodes.get(p.id);
    if (!n) continue;
    const items: React.ReactNode[] = [];
    for (const f of [n, ...p.states.map((s) => L.nodes.get(s.id)).filter((x): x is NonNullable<typeof x> => !!x)]) {
      const st = f.kind === 'state';
      const label = st ? `${names.page(p.id)}: ${f.cap?.name}` : (f.cap?.name ?? f.id);
      const story = st ? p.states.find((s) => s.id === f.id)?.story : p.story;
      const name = f.cap?.name ?? '';
      const opens = f.card ? (st ? p.states.find((s) => s.id === f.id) : p)?.opens : undefined;
      const issues = Object.entries((story && pictures.pic(story)?.issues) || {});
      const issueCount = issues.reduce((sum, [, n]) => sum + n, 0);
      const marks = f.cap?.marks ?? [];
      const tags = marks.map((m) => m.text).filter(Boolean).join(' · ');
      // a tag that would squeeze the name is an icon, with its words on hover
      const note = f.card || textPx(tags) <= f.w * k * 0.4 ? tags : '';
      const noteW = marks.length ? (note ? textPx(`${note}  `) : 24) : 0;
      // a title shows when its frame is wide enough on the screen; too long, it is cut and the tip has it all
      // Link for my agent and Open, at the end of the title row: only on the hovered screen, not far out
      const acts = band !== 'far' && actsFor === f.id && story;
      const room = f.w * k;
      const titleRoom = room - (acts ? ACTS_PX : 0);
      const cut = textPx(name) + noteW > titleRoom;
      const title = (
        <span className="t" style={{ maxWidth: Math.max(40, titleRoom - noteW) / k }}>
          {name}
        </span>
      );
      // the words behind a tag show on hover
      const behind = [...new Set(marks.flatMap((m) => [m.text, ...m.title.split('\n')]).filter(Boolean))];
      const noteTip = marks.length ? (
        <ListTip lines={behind}>
          <span className="q" data-no-pan="">{note || <KitIcon name="stickyNote" size={f.card ? 13 : 13 / k} />}</span>
        </ListTip>
      ) : null;
      const nameFits = band !== 'far' && room >= NAME_PX;
      const look = f.card ? cardLook(f.card) : undefined;
      items.push(
        <div
          key={'fr' + f.id}
          className={`dkj-fr${f.card ? ' card' : ''}${opens ? ' opens' : look?.[0] === 'imageOff' ? ' none' : ''}`}
          role={opens ? 'group' : 'img'}
          aria-label={`${label}, ${st ? 'state' : 'page'}`}
          tabIndex={st || opens ? undefined : 0}
          data-page={p.id}
          data-frame={f.id}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && story) openStory(story);
          }}
          onPointerEnter={() => enterFrame(p.id, f.id)}
          onPointerLeave={() => leaveFrame(p.id)}
          onFocus={() => enterFrame(p.id, f.id)}
          style={{ left: f.x, top: f.y, width: f.w, height: f.h, boxShadow: halo(ring.get(f.id)), borderRadius: st ? CORNER.card : CORNER.frame, ...(look && !opens ? { '--tint': look[1] } : {}) } as React.CSSProperties}
        >
          {f.card ? <span>{f.card}</span> : null}
          {opens ? (
            <button type="button" className="go" data-no-pan="" onClick={() => openStory(opens)}>
              {f.blank?.title}
            </button>
          ) : (
            <b>{f.blank?.title}</b>
          )}
          {look ? <span className="chip"><KitIcon name={opens ? 'arrowUpRight' : look[0]} size={18} /></span> : null}
          {f.card ? noteTip : f.blank?.sub ? <span>{f.blank.sub}</span> : null}
          {screenOf(f.id, story, f.w)}
        </div>,
        <div
          key={'cap' + f.id}
          className="dkj-cap"
          onPointerEnter={() => enterFrame(p.id, f.id)}
          onPointerLeave={() => leaveFrame(p.id)}
          style={{ left: f.x, top: `calc(${f.y}px - var(--cap-off))`, opacity: nameFits && !f.card ? 1 : 0, pointerEvents: nameFits && !f.card ? undefined : 'none' }}
        >
          {cut ? <Tip text={name}>{title}</Tip> : title}
          {noteTip}
        </div>,
        issueCount && story ? (
          <ListTip key={'issues' + f.id} lines={issues}>
          <button
            type="button"
            className="dkj-issues"
            data-no-pan=""
            aria-label={`${label}, issues: ${issues.map(([kind, n]) => `${kind} ${n}`).join(', ')}`}
            // far out the number shrinks with its screen, so it never covers the next one
            style={{ left: f.x + f.w, top: f.y, ['--f' as string]: `${Math.min(13 / k, 22)}px` }}
          >
            {issueCount}
          </button>
          </ListTip>
        ) : null,
        acts ? (
          <div
            key={'acts' + f.id}
            className="dkj-acts"
            data-no-pan=""
            onPointerEnter={() => enterFrame(p.id, f.id)}
            onPointerLeave={() => leaveFrame(p.id)}
            onFocus={() => enterFrame(p.id, f.id)}
            style={{ left: f.x + f.w, top: Math.max(f.y - 2 / k, (72 - view.y) / k), transform: `translate(-100%, -100%) scale(${1 / k})`, transformOrigin: '100% 100%' }}
          >
            {spots[f.id] ? (
              <IconButton icon={copied === f.id ? 'check' : 'bot'} tip={copied === f.id ? 'Copied' : 'Link for my agent'} onClick={() => void copySpot(f.id, label)} />
            ) : null}
            <IconButton icon="arrowUpRight" tip="Open" onClick={() => openStory(acts)} />
          </div>
        ) : null
      );
    }
    for (const l of L.lines.filter((x) => x.from === p.id)) {
      const c = colourOf(l);
      const lab = on(l.id) || (band === 'near' && visible(l) && !light(l));
      const pill = (
        <button
          key={'lab' + l.id}
          type="button"
          data-no-pan=""
          className={`dkj-lab${l.pill ? '' : ' offmap'}`}
          aria-label={`${wordsOf(l)}: ${names.at(l.from)} to ${targetName(l)}, ${LEVEL_LONG[l.level]}`}
          onPointerEnter={() => enterLine(l.id)}
          onPointerLeave={() => leaveLine(l.id)}
          onFocus={() => {
            window.clearTimeout(timer.current);
            setHoverLine(l.id);
          }}
          onClick={(e) => {
            e.stopPropagation();
            clickLine(l.id, e);
          }}
          style={{
            ...(active && !on(l.id) ? { color: faded(c), borderColor: faded(c), background: faded(FRAME) } : { color: c, borderColor: c }),
            opacity: lab ? 1 : 0,
            pointerEvents: lab ? undefined : 'none',
            left: l.pill ? l.pill.x + l.pill.w / 2 : (l.S[0]?.x ?? 0) + 6,
            top: l.pill ? l.pill.y + PILL_H / 2 : (l.S[0]?.y ?? 0) + 6,
            maxWidth: PILL_MAX
          }}
        >
          {wordsOf(l)}
        </button>
      );
      // words longer than the pill are cut off: the tip has them all
      items.push(isCut(wordsOf(l), measure) ? <Tip key={'lab' + l.id} text={wordsOf(l)}>{pill}</Tip> : pill);
    }
    groups.push(<React.Fragment key={p.id}>{items}</React.Fragment>);
  }
  const cards = [...L.nodes.values()]
    .filter((n) => n.kind === 'jump')
    .map((n) => {
      const title = names.journey(n.to!);
      const nameFits = textPx(title) + 24 <= n.w * k;
      // far: a card whose name does not fit is not drawn (no empty dark blocks)
      if (band === 'far' && !nameFits) return null;
      return (
        <button
          key={n.id}
          type="button"
          data-no-pan=""
          className="dkj-card"
          aria-label={`Open the journey ${title}`}
          onClick={(e) => {
            e.stopPropagation();
            openJourney(n.to!);
          }}
          style={{ left: n.x, top: n.y, width: n.w, height: n.h, boxShadow: halo(ring.get(n.id)) }}
        >
          <span className="h">{title}</span>
          {nameFits && textPx('Another journey') + 24 <= n.w * k ? <span className="p">Another journey</span> : null}
          {nameFits && band !== 'far' ? <span className="go">Open map ›</span> : null}
        </button>
      );
    });

  // Edit layout: what moves (frames, states, cards by their saved key) and the lines with their segments
  const editItems: EditItem[] = !edit.editing
    ? []
    : [
        ...L.stages.flatMap(({ key, title, card, ...box }): EditItem[] =>
          (['stage', 'title'] as const).map((part) => {
            const id = part === 'stage' ? key : `title ${key}`, b = part === 'stage' ? box : card;
            const own = edit.layout.frames[id] ?? { dx: 0, dy: 0 };
            return { key: id, part, label: part === 'stage' ? `the stage ${title}` : `the title ${title}`, box: { x: b.x, y: b.y, w: b.w, h: b.h }, home: { x: b.x - own.dx, y: b.y - own.dy } };
          })
        ),
        ...[...L.nodes.values()].map((n) => {
        const own = edit.layout.frames[n.key] ?? { dx: 0, dy: 0 };
        const label = n.kind === 'jump' ? `the card ${names.journey(n.to!)}` : n.kind === 'state' ? `${names.page(n.of!)}: ${n.cap?.name ?? n.id}` : (n.cap?.name ?? n.id);
        return { key: n.key, label, box: { x: n.x, y: n.y, w: n.w, h: n.h }, home: { x: n.x - own.dx, y: n.y - own.dy } };
        })
      ];
  const editLines: EditLineGeo[] = !edit.editing
    ? []
    : L.lines.flatMap((l) =>
        l.edit && l.S.length > 1
          ? [{ key: l.key, pts: l.S.map((p) => [p.x, p.y] as [number, number]), ...l.edit, labelAt: l.pill ? ([l.pill.x + l.pill.w / 2, l.pill.y + PILL_H / 2] as [number, number]) : undefined, labelHalf: l.pill ? l.pill.w / 2 : undefined }]
          : []
      );

  const lw = Math.max(LINE_PX, 1 / k);
  const dash = (a: number, b: number) => `${(a * lw) / LINE_PX} ${(b * lw) / LINE_PX}`;
  return (
    <div
      ref={vp}
      className={`dkj-vp${panning ? ' panning' : ''}${edit.editing ? ' editing' : ''}`}
      aria-label="Journey map canvas"
      style={{ ...board, backgroundSize: `${DOT_GAP * k}px ${DOT_GAP * k}px`, backgroundPosition: `${view.x}px ${view.y}px`, backgroundImage: DOT_GAP * k < 8 ? 'none' : undefined }}
      onPointerDown={(e) => {
        if (e.button !== 0 || (e.target as HTMLElement).closest('[data-no-pan], .hit, button')) return;
        if (e.pointerType === 'touch') {
          touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (touches.current.size >= 2) {
            drag.current = null;
            setPanning(false);
            pinch.current = { d: spread(), k: view.k };
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            return;
          }
        }
        const fr = (e.target as HTMLElement).closest<HTMLElement>('.dkj-fr')?.dataset.frame ?? null;
        drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false, frame: fr };
        lastFrame.current = fr;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const pn = pinch.current;
        const [a, b] = [...touches.current.values()];
        if (pn && a && b) {
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
          const cx = (a.x + b.x) / 2 - r.left, cy = (a.y + b.y) / 2 - r.top, z = clampK((pn.k * spread()) / pn.d);
          setView((v) => ({ k: z, x: cx - ((cx - v.x) / v.k) * z, y: cy - ((cy - v.y) / v.k) * z }));
          return;
        }
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.moved && Math.hypot(dx, dy) > 4) {
          d.moved = true;
          setPanning(true);
        }
        if (d.moved) setView((v) => ({ ...v, x: d.vx + dx, y: d.vy + dy }));
      }}
      onPointerCancel={(e) => {
        letGoTouch(e.pointerId);
        drag.current = null;
        setPanning(false);
      }}
      onPointerUp={(e) => {
        if (letGoTouch(e.pointerId)) return;
        const d = drag.current;
        // a click on a screen zooms to it; a click on the board (not a drag) lets go
        if (edit.editing) {
          if (d && !d.moved) edit.clear();
        } else if (d && !d.moved && d.frame) zoomToFrame(d.frame);
        else if (d && !d.moved && (lit || marked)) letGo();
        drag.current = null;
        setPanning(false);
      }}
      onDoubleClick={(e) => {
        // the board holds the pointer while pressed, so the screen is the one the last press started on
        const id = (e.target as HTMLElement).closest<HTMLElement>('.dkj-fr')?.dataset.frame ?? lastFrame.current;
        const st = id ? storyOfNode(id) : undefined;
        if (st) openStory(st);
      }}
      onBlur={(e) => {
        if (!vp.current?.contains(e.relatedTarget as Node)) {
          setHoverFrame(null);
          setHoverLine(null);
        }
      }}
    >
      <div
        className={`dkj-world${anim ? ' anim' : ''}`}
        style={{ transform: `translate(${view.x}px,${view.y}px) scale(${k})`, ['--f' as string]: `${13 / k}px`, ['--cap-off' as string]: `${24 / k}px`, ['--lab' as string]: Math.min(1, 1 / k) }}
      >
        {L.stages.map((s) => (
          <div key={'stage' + s.key} className="dkj-stage" style={{ left: s.x, top: s.y, width: s.w, height: s.h }} />
        ))}
        <svg className="dkj-lines" aria-hidden="true">
          {[...L.lines].sort((a, b) => Number(!!b.long && b.style !== 'm') - Number(!!a.long && a.style !== 'm')).map((l) => {
            if (!visible(l) || l.S.length < 2) return null;
            const d = stepped(l.S);
            const c = light(l) ? MAIN : colourOf(l);
            const lt = on(l.id);
            const w = lt ? LINE_PX + 0.5 : l.style === 'm' || l.style === 'br' || l.style === 'sy' ? LINE_PX : 1.2;
            return (
              <g key={l.id} style={{ opacity: active && !lt ? (light(l) ? FADE / 2 : FADE) : light(l) ? LIGHT_LINE : 1, transition: 'opacity .12s' }}>
                {lt ? <path d={d} style={{ stroke: c, opacity: 0.2 }} strokeWidth={LINE_PX + 5} /> : null}
                <path d={d} style={{ stroke: c }} strokeWidth={w} strokeDasharray={l.style === 'br' ? dash(4, 3) : l.style === 'sy' ? dash(1.5, 2.5) : undefined} />
                <path d={chevron(l.S)} style={{ stroke: c }} strokeWidth={w} />
                <circle cx={l.S[0]!.x} cy={l.S[0]!.y} r={DOT_PX} style={{ fill: c }} />
                {l.style !== 'tb' ? (
                  <path
                    className="hit"
                    d={d}
                    onPointerEnter={() => enterLine(l.id)}
                    onPointerMove={l.long && band !== 'far' ? (e) => tip.current?.(`${names.at(l.from)} → ${targetName(l)}`, e) : undefined}
                    onPointerLeave={() => {
                      tip.current?.(null);
                      leaveLine(l.id);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      clickLine(l.id, e);
                    }}
                  />
                ) : null}
              </g>
            );
          })}
        </svg>
        {L.stages.map((s) => {
          // far out only the name, as big as its longest word allows
          const word = Math.max(...s.title.split(/\s+/).map((w) => w.length));
          const inside = s.card.w - 2 * SPACE.large;
          let size = Math.min(band === 'far' ? 40 : TEXT.page, inside / (word * 0.62));
          while (size > 14 && Math.ceil((s.title.length * 0.62 * size) / inside) * size * 1.15 > s.card.h - 2 * SPACE.card) size--;
          return (
            <div key={'card' + s.key} className="dkj-stagecard" role="heading" aria-level={2} style={{ left: s.card.x, top: s.card.y, width: s.card.w, height: s.card.h }}>
              {band === 'far' ? null : <span>Stage {s.no}</span>}
              <b style={{ fontSize: size }}>{s.title}</b>
              {band === 'far' ? null : <span>{s.steps === 1 ? '1 step' : `${s.steps} steps`}</span>}
            </div>
          );
        })}
        {groups}
        {cards}
        <svg className="dkj-lines dkj-srcs" aria-hidden="true">
          {sources.map(([key, s]) => (
            <rect
              key={key}
              data-no-pan=""
              x={s.r.x - 2}
              y={s.r.y - 2}
              width={s.r.w + 4}
              height={s.r.h + 4}
              rx={7}
              fill="transparent"
              strokeWidth={lw}
              // hidden outlines let clicks through to the screen (zoom) and the board (pan)
              style={{ stroke: colourOf(s.first), pointerEvents: s.ids.some(on) ? 'all' : 'none', cursor: 'pointer', opacity: s.ids.some(on) ? 1 : 0, transition: 'opacity .12s' }}
              onPointerEnter={() => {
                window.clearTimeout(timer.current);
                setHoverSrc(s.ids);
              }}
              onPointerLeave={() => setHoverSrc(null)}
              onClick={(e) => {
                e.stopPropagation();
                clickLine(s.ids[0]!, e);
              }}
            />
          ))}
        </svg>
        <EditLayer edit={edit} k={k} items={editItems} lines={editLines} capPx={30 / k} />
      </div>
      <EditBar edit={edit} stale={L.stale} />
      <div data-no-pan="" style={{ position: 'absolute', top: 12, right: 12, zIndex: 8, display: 'flex', gap: SPACE.medium, alignItems: 'center' }}>
        {filter}
        {band === 'far' ? null : <PointerTip show={tip} />}
      </div>
    </div>
  );
};

// ---------- All journeys ----------
const Overview = ({ model, names, open, openStory }: { model: Model; names: Names; open: (id: string) => void; openStory: (id: string) => void }) => {
  // a tree only when the code shows the app's main menu; without one, the same columns with no levels drawn
  const menu = model.journeys.filter((j) => j.menu);
  const others = model.journeys.filter((j) => !j.menu && j.pages.length > 1);
  const groups = model.groups.map((g) => ({ title: g.title, journeys: others.filter((j) => g.journeys.includes(j.id)) })).filter((g) => g.journeys.length);
  const rest = others.filter((j) => !groups.some((g) => g.journeys.includes(j)));
  if (rest.length) groups.push({ title: 'Other journeys', journeys: rest });
  const screen = (name: string, story?: string) => (
    <li key={name + story}>
      <button type="button" className="scr" disabled={!story} onClick={() => story && openStory(story)}>
        {name}
      </button>
    </li>
  );
  const columns = (journeys: Model['journeys']) => (
    <ul className="dkj-cols">
      {journeys.map((j) => (
        <li key={j.id}>
          <button type="button" className="sec" onClick={() => open(j.id)}>
            {j.title}
          </button>
          <ul>
            {[...j.pages]
              .sort((a, b) => a.col - b.col || (a.row ?? 0) - (b.row ?? 0))
              .filter((p) => p.id !== j.start)
              .map((p) => screen(names.page(p.id), p.story))}
          </ul>
        </li>
      ))}
    </ul>
  );
  const pages = (title: string, list: React.ReactElement[]) =>
    list.length ? (
      <>
        <h2>{title}</h2>
        <ul className="dkj-ones">{list}</ul>
      </>
    ) : null;
  return (
    <div className="dkj-over">
      {menu.length ? (
        <div className="dkj-tree">
          <b>Main menu</b>
          <span className="stem" />
          {columns(menu)}
        </div>
      ) : null}
      {groups.map((g) => (
        <React.Fragment key={g.title}>
          {groups.length > 1 ? <h2>{g.title.split('/').join(' / ')}</h2> : menu.length ? <h2>Not in the menu</h2> : null}
          {columns(g.journeys)}
        </React.Fragment>
      ))}
      {pages('Single pages', model.journeys.filter((j) => !j.menu && j.pages.length === 1).map((j) => screen(j.title, j.pages[0]!.story)))}
      {pages('Page for an address that does not exist', model.notFound.map((x) => screen((x.story && names.at(x.story)) || x.pattern || '(unknown)', x.story)))}
      {pages('Not on any journey', model.notReached.map((id) => screen(names.at(id) || id, model.pages[id]?.story)))}
      {!model.journeys.length ? <p>The code shows no journeys yet.</p> : null}
    </div>
  );
};

/** The map of all journeys. */
const ALL = '(all)';

const ShowMenu = ({ menu, hidden, set }: { menu: ReturnType<typeof menuOf>; hidden: ReadonlySet<string>; set: (hidden: ReadonlySet<string>) => void }) => {
  const { kinds, situations } = menu;
  if (!kinds.length && !situations.length) return null;
  const row = (k: string) => (
    <CheckRow
      key={k}
      label={k}
      on={!hidden.has(k)}
      set={(on) => {
        const next = new Set(hidden);
        if (on) next.delete(k);
        else next.add(k);
        set(next);
      }}
    />
  );
  const off = [...kinds, ...situations].filter((k) => hidden.has(k)).length;
  return (
    <MenuButton label="Filter the map" text={off ? `Filter (${off} hidden)` : 'Filter'}>
      {/* no-pan: a click here is not a drag of the map */}
      <div data-no-pan="" style={{ maxHeight: '60vh', maxWidth: 320, overflow: 'auto' }}>
        {kinds.map(row)}
        {situations.length ? <div style={{ marginTop: kinds.length ? SPACE.card : 0 }}><Muted>Situations</Muted></div> : null}
        {situations.map(row)}
      </div>
    </MenuButton>
  );
};

// ---------- The tab ----------
const Tab = ({ journey }: { journey: string }) => {
  const api = useStorybookApi();
  const P = useCanvasPanel();
  const M = useMemo(() => mapLook(P), [P]);
  const measure = useMeasure(P.font);
  const state = useStorybookState() as unknown as { index?: Record<string, unknown> };
  const entries = useMemo(() => indexOf(state.index), [state.index]);
  const [result, setResult] = useState<ScanResult | null>(null);
  // the reading runs once, again when the story list changes, and again on Storybook's Reload (the code may have changed)
  const [asked, setAsked] = useState(0);
  // ?spot= (a link for an agent): open on that screen
  const spot = useMemo(() => new URLSearchParams(window.location.search).get('spot'), []);
  const [lit, setLit] = useState<string | null>(null);
  const emit = useChannel({ [EVT_MODEL]: (r: ScanResult) => setResult(r), [FORCE_REMOUNT]: () => setAsked((n) => n + 1) });
  const production = PUBLISHED;
  // a published Storybook: the map saved while it was built (undefined while it loads, null when it was built without one)
  const published = usePublished();
  useEffect(() => {
    if (published) setResult(published.result);
  }, [published]);
  const indexKey = entries.map((e) => e.id).join('|');
  useEffect(() => {
    if (production || !entries.length) return;
    emit(EVT_REQUEST, { index: entries, again: asked > 0 });
    // asked again, or the story list changed: read again
  }, [indexKey, asked]); // eslint-disable-line react-hooks/exhaustive-deps

  const norm = useMemo(() => (result?.ok ? normModel(result.model) : null), [result]);
  const model = norm?.model ?? null;
  const stories = useMemo(() => Object.fromEntries(entries.map((e) => [e.id, { title: e.title, name: e.name } as StoryName])), [entries]);
  const names = useMemo(() => (model ? namesOf(model, stories) : null), [model, stories]);
  const current = model?.journeys.some((j) => j.id === journey) ? journey : ALL;
  const whole = useMemo(() => model?.journeys.find((x) => x.id === current), [model, current]);
  // what the Filter menu hides
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const menu = useMemo(() => (whole && names ? menuOf(whole, names) : null), [whole, names]);
  const J = useMemo(() => whole && names && withStages(without(whole, names, hidden), stories), [whole, names, hidden, stories]);
  // the size the screens are drawn at and the settings that change a screen's look
  const [globals] = useGlobals();
  const viewportParam = useParameter<Parameters<typeof screenSize>[1]>('viewport', undefined);
  // Screen size's event, when that product is on: the last one counts for a map opened later
  const [picked, setPicked] = useState<PickedSize | undefined>(() => (addons.getChannel().last(EVT_SCREEN_SIZE) as PickedSize[] | undefined)?.[0]);
  useChannel({ [EVT_SCREEN_SIZE]: (s: PickedSize) => setPicked(s) });
  const size = screenSize(globals, viewportParam, picked, (window as { __designKitStartSize?: string }).__designKitStartSize);
  const look = globalsText(globals);
  const frameW = size.w > size.h ? FW_WIDE : FW;
  const frameH = Math.round((frameW * size.h) / size.w);
  const [anchors, setAnchors] = useState<Anchors | undefined>(undefined);
  // Edit layout: this journey's saved moves (a file in the project, through the dev server); in a published Storybook, as saved then
  const edit = useLayoutEdit(model && current !== ALL ? current : null, !production, published?.layouts);
  const L = useMemo(
    () => (model && names && J && J.pages.length ? layout(model, J, names, measure, frameH, anchors, edit.loaded ? edit.layout : undefined, frameW) : null),
    [model, names, J, measure, frameW, frameH, anchors, edit.on, edit.loaded, edit.layout]
  );
  // the Edit tab in the add-on panel works on this edit; it opens with the map
  useEffect(() => shareEdit({ edit }));
  useEffect(() => () => shareEdit(null), []);
  // another journey: its own entry in the side menu (a map story tagged journey:<id>); Back and the side menu return
  const open = (id: string) => {
    const map = Object.values(state.index ?? {}).find((e) => {
      const x = e as { type?: string; tags?: string[] };
      return x.type === 'story' && x.tags?.includes(`journey:${id}`);
    });
    if (map) api.navigate(`/story/${(map as { id: string }).id}`);
  };
  // a screen opened from the map: its own story
  const openOnCanvas = (id: string) => api.navigate(`/story/${id}`);

  let body: React.ReactNode;
  if (production && published === null)
    body = <Empty title="No journey map in this Storybook" text="It was published without the design kit's Journeys, or its map could not be saved." />;
  else if (!result) body = <Empty title={production ? 'Opening the map…' : 'Reading the code…'} text={production ? '' : 'The first read of a project can take a few seconds.'} />;
  else if (!result.ok) body = <Empty title="The code could not be read" text={`${result.error}.`} />;
  else if (!model || !names) body = <Empty title="The map could not be drawn" text={`${norm?.problems.join('; ') ?? 'there is no model'}.`} />;
  else
    body = (
      <>
        {current === ALL ? (
          <Overview model={model} names={names} open={open} openStory={openOnCanvas} />
        ) : L ? (
          <JourneyMap key={current} L={L} measure={measure} names={names} lit={lit} setLit={setLit} openJourney={open} openStory={openOnCanvas} size={size} globals={look} settled={Object.keys(globals).length > 0} addressOf={(id) => model.pages[id]?.patterns?.[0]} onAnchors={setAnchors} spot={spot} journeyTitle={J?.title ?? ''} edit={edit} filter={menu && <ShowMenu menu={menu} hidden={hidden} set={setHidden} />} />
        ) : (
          <div className="dkj-over">
            {menu && hidden.size ? <div style={{ display: 'flex', justifyContent: 'flex-end', padding: SPACE.card }}><ShowMenu menu={menu} hidden={hidden} set={setHidden} /></div> : null}
            <Empty title={J?.title ?? 'This journey'} text={hidden.size ? 'Everything is hidden.' : 'This journey has no pages, so there is nothing to draw.'} />
          </div>
        )}
      </>
    );

  return (
    <div className="dkj">
      <style>{css(M, P)}</style>
      {/* No title bar: the map fills the canvas; the only bar on top is Edit layout's band, while editing. */}
      <div className="dkj-body">{body}</div>
    </div>
  );
};

const Empty = ({ title, text }: { title: string; text: string }) => (
  <div style={{ flex: 1, overflow: 'auto', padding: SPACE.large }}>
    <div className="dkj-empty" role="status">
      <b>{title}</b>
      <span>{text}</span>
    </div>
  </div>
);

// A map is a story: tagged kind:map, and journey:<id> for one journey's map (none: all journeys). The kit
// draws the map over the canvas while one is open.
const MapStage = () => {
  const { storyId, index } = useStorybookState() as unknown as { storyId?: string; index?: Record<string, { tags?: string[] }> };
  const tags = (storyId && index?.[storyId]?.tags) || [];
  if (!tags.includes(MAP_TAG)) return null;
  const journey = tags.find((t) => t.startsWith('journey:'))?.slice('journey:'.length) ?? ALL;
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 10, display: 'flex' }}>
      <Tab key={journey} journey={journey} />
    </div>
  );
};

addons.register(ADDON_ID, () => {
  // a published Storybook has nothing to save a layout to: no Edit layout card
  if (!PUBLISHED) addToTab('edit', { id: 'edit-layout', order: 10, on: 'map', render: () => <EditPanel /> });
  addons.add(`${ADDON_ID}/map`, {
    type: types.PREVIEW,
    render: ({ children }: { children?: React.ReactNode }) => (
      <>
        {children}
        <MapStage />
      </>
    )
  });
});

