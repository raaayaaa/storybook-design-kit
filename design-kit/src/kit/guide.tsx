/** @jsxRuntime classic */
// The kit's guide: one page inside Storybook's own frame (its address is ?path=/design-kit/guide) that says what each tool does,
// one card per place, a row per tool that is switched on. It never changes the host's Storybook (no title, logo or names of
// ours); a project leaves it out with the kit option `guide: false`. Opened from the book button at the right of the toolbar.
// A manager page, not a story: a story is drawn by the project's framework (React, Vue, Svelte, Angular...), this works on all.
// The look is kit-ui (cards, Lucide icons, host theme colours).
import React, { useEffect, useState } from 'react';
import { addons, types, useStorybookApi, useStorybookState } from 'storybook/manager-api';
import { Route } from 'storybook/internal/router';
import { KitIcon, Muted, usePanel, type KitIconName } from '../kit-ui/panel';
import { addKitTool, ToolbarButton, ToolbarIcon } from '../kit-ui/toolbar';
import { KIT_ICONS } from '../kit-ui/icons';
import { tabId } from '../kit-ui/tabs';
import { CORNER, SPACE, TEXT } from '../kit-ui/sizes';

const PAGE_ID = `${__KIT_NAME__}/guide`;
// two parts: Storybook shows a page only when the path's first part is not story/docs (it reads it as the view mode)
const PAGE_URL = '/design-kit/guide';

/** `storybook dev`, not a published Storybook. */
const DEV = (globalThis as { CONFIG_TYPE?: string }).CONFIG_TYPE !== 'PRODUCTION';

/** The products that are on, written into the manager's head by preset.js. */
const on = (): Set<string> => new Set(((globalThis as { __designKitOn?: string[] }).__designKitOn ?? []).map(String));

type Row = { product: string; icon: KitIconName; title: string; text: string; globals?: string; panel?: 'kit' | 'content' | 'edit'; map?: boolean };
type Place = { label: string; rows: Row[] };

const PLACES: Place[] = [
  {
    label: 'Top bar',
    rows: [
      { product: 'screenSizes', icon: 'devices', title: '3 sizes', text: 'Phone, tablet and desktop side by side.', globals: 'screenThree:on' },
      { product: 'screenSizes', icon: 'zoomIn', title: 'Zoom', text: 'Zoom in and out on a sized screen: Cmd + scroll, or the zoom box in the top bar.', globals: 'screenSize:phone' },
      { product: 'layoutGuides', icon: 'frame', title: 'Layout guides', text: "The screen's margins, top and bottom padding and content column, read from the app's CSS.", globals: 'layoutGuides:on' },
      { product: 'reviewMode', icon: 'construction', title: 'Hide work in progress', text: 'Shows only finished screens. One click shows the rest again.', globals: 'reviewMode:on' },
      { product: 'journey', icon: 'pointer', title: 'Click-through', text: 'Buttons and links on a screen open the screen they lead to, like the real app. ‹ Back goes back.', globals: 'clickThrough:on' },
      { product: 'share', icon: 'qrCode', title: 'Share (QR code, Embed link)', text: 'Open this screen on your phone, or put it inside another page.' }
    ]
  },
  {
    label: 'Add-ons panel: Design kit tab',
    rows: [
      { product: 'screenSizes', icon: 'phone', title: 'Screen size', text: 'Native app or web, phone, tablet or desktop, portrait or landscape, frame on or off.', globals: 'screenSize:phone;screenFrame:on', panel: 'kit' },
      { product: 'accessibility', icon: 'eye', title: 'Simulate', text: 'See the screen as others do: colour blindness, bigger text, the smallest screen, inverted or forced colours, text spacing, reduced motion.', globals: 'vision:deuteranopia', panel: 'kit' },
      { product: 'accessibility', icon: 'scan', title: 'Highlight on the screen', text: 'Marks on the screen: tap targets under 44 px, the keyboard order, and what shows no focus ring.', globals: 'focusOrder:on', panel: 'kit' },
      { product: 'accessibility', icon: 'a11y', title: 'Accessibility issues', text: "The kit's own accessibility checks on this screen, numbered on a list and on the screen.", panel: 'kit' },
      { product: 'mode', icon: 'contrast', title: 'Mode', text: "Light, dark and high contrast: the app's own when it has them, else a rough look from its own colours.", globals: 'modeTheme:dark', panel: 'kit' },
      { product: 'designCheck', icon: 'palette', title: 'Off the design system', text: "What on the screen isn't from the app's design system (a tokens file, Tailwind, CSS variables).", panel: 'kit' }
    ]
  },
  {
    label: 'Add-ons panel: Content tab',
    rows: [
      { product: 'content', icon: 'globe', title: 'Test the text', text: 'Longer text, pretend scripts (not real languages) and Eastern digits, to see what breaks.', globals: 'pretendLength:long', panel: 'content' },
    ]
  },
  {
    label: 'Side menu: journey maps',
    rows: [
      { product: 'journey', icon: 'map', title: 'Journey maps', text: "The app's journeys drawn as a map of its screens and the links between them, read from the code. A map is a story tagged kind:map.", map: true }
    ]
  },
  {
    label: 'Add-ons panel: Edit tab',
    rows: [
      { product: 'edit', icon: 'squarePen', title: 'Edit mode', text: 'Double-click a text on the screen and type. Also text sizes, colours, spacing and notes. Saved into the code.', panel: 'edit' },
      { product: 'journey', icon: 'move', title: 'Edit journeys layout', text: "On a journey map: move screens and lines. Saved into the project's files.", map: true, panel: 'edit' }
    ]
  }
];

type Entry = { id: string; type?: string; tags?: string[] };

const Guide = () => {
  const P = usePanel();
  const state = useStorybookState() as unknown as { index?: Record<string, Entry> };
  const entries = Object.values(state.index ?? {}).filter((e) => e.type === 'story');
  // the first screen (not a map, not work in progress as Review mode counts it) and the first map: where "Try it" goes
  const review = (globalThis as { __designKitReviewMode?: { tags?: string[]; keepTags?: string[] } }).__designKitReviewMode;
  const wip = (e: Entry) => (review?.tags ?? ['wip']).some((t) => e.tags?.includes(t)) && !(review?.keepTags ?? []).some((t) => e.tags?.includes(t));
  const screen = entries.find((e) => !e.tags?.includes('kind:map') && !wip(e))?.id;
  const map = entries.find((e) => e.tags?.includes('kind:map') && e.tags?.some((t) => t.startsWith('journey:')))?.id ?? entries.find((e) => e.tags?.includes('kind:map'))?.id;
  const live = on();
  const tryIt = (r: Row) => {
    const id = r.map ? map : screen;
    if (!id) return;
    const g = r.globals ? `&globals=${r.globals}` : '';
    const panel = r.panel ? `&addonPanel=${encodeURIComponent(tabId(r.panel))}` : '';
    window.location.assign(`${window.location.pathname}?path=/story/${id}${g}${panel}`);
  };
  const places = PLACES.map((p) => ({ ...p, rows: p.rows.filter((r) => live.has(r.product)) })).filter((p) => p.rows.length);
  const link = { all: 'unset', cursor: 'pointer', color: P.accentText, fontWeight: 600, fontSize: TEXT.body, whiteSpace: 'nowrap' } as const;
  return (
    <main aria-label="Design kit guide" style={{ height: '100%', overflow: 'auto', background: P.well, color: P.text, fontFamily: P.font }}>
      <div style={{ maxWidth: 760, margin: '0 auto', padding: `${SPACE.section}px ${SPACE.section}px ${SPACE.page}px` }}>
        <h1 style={{ margin: `0 0 ${SPACE.small}px`, fontSize: TEXT.page, fontWeight: 700 }}>Design kit</h1>
        <p style={{ margin: `0 0 ${SPACE.section}px`, color: P.muted, fontSize: TEXT.title, lineHeight: 1.5 }}>
          The design kit adds design tools to this Storybook. Storybook's own parts stay as they are. Only the tools switched on in this project are listed.
        </p>
        {places.length === 0 ? <Muted>No design kit tools are switched on in this project.</Muted> : null}
        {places.map((p) => (
          <section key={p.label} aria-label={p.label} style={{ margin: `0 0 ${SPACE.large}px`, borderRadius: CORNER.card, background: P.card, overflow: 'clip' }}>
            <h2 style={{ margin: 0, padding: `${SPACE.card}px ${SPACE.large}px ${SPACE.medium}px`, fontSize: TEXT.body, fontWeight: 600, color: P.muted }}>{p.label}</h2>
            <ul role="list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {p.rows.map((r, i) => {
                // Edit writes into the code: a published Storybook has no Edit tab, so nothing to try there
                const canTry = Boolean(r.globals || r.panel || r.map) && Boolean(r.map ? map : screen) && (r.panel !== 'edit' || DEV);
                return (
                  <li key={r.title} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: SPACE.card, alignItems: 'center', padding: `${SPACE.row}px ${SPACE.large}px`, borderTop: i ? `1px solid ${P.rowLine}` : 'none' }}>
                    <div>
                      <h3 style={{ display: 'flex', alignItems: 'center', gap: SPACE.medium, margin: `0 0 ${SPACE.hair}px`, fontSize: TEXT.title, fontWeight: 500 }}>
                        <KitIcon name={r.icon} />
                        {r.title}
                      </h3>
                      <p style={{ margin: 0, paddingLeft: SPACE.section, color: P.muted, fontSize: TEXT.body, lineHeight: 1.45 }}>{r.text}</p>
                    </div>
                    {canTry ? (
                      <button type="button" style={link} onClick={() => tryIt(r)}>
                        Try it ›
                      </button>
                    ) : (
                      <span />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
};

addons.register(PAGE_ID, () => {
  addons.add(PAGE_ID, {
    type: types.experimental_PAGE,
    url: PAGE_URL,
    title: 'Design kit guide',
    render: () => (
      <Route path={PAGE_URL} startsWith>
        <Guide />
      </Route>
    )
  });
});

// The way in: a book at the right of the top bar, on every page (story or docs).
const GuideButton = () => {
  const api = useStorybookApi();
  const [here, setHere] = useState(false);
  const state = useStorybookState() as unknown as { path?: string };
  useEffect(() => setHere(Boolean(state.path?.startsWith(PAGE_URL))), [state.path]);
  return (
    <ToolbarButton label="Design kit guide" pressed={here} onClick={() => api.navigate(PAGE_URL)}>
      <ToolbarIcon paths={KIT_ICONS.book} />
    </ToolbarButton>
  );
};
addKitTool(`${__KIT_NAME__}/guide-button`, { title: 'Design kit guide', cluster: 'right', place: 9, render: () => <GuideButton />, match: () => true });
