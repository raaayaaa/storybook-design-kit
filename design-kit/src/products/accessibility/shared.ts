// Accessibility, shared by the manager and the preview: setting names, events, the key's shape. No DOM, no Storybook import.

// Settings are Storybook globals, so they travel in the address and in Share's link. `vision` is the name Storybook's own a11y
// add-on uses: with the add-on in the project, it draws the filter and the kit only sets the value.
export const G_VISION = 'vision';
export const G_TEXT_SIZE = 'textSize';
export const G_REFLOW = 'reflow';
export const G_INVERT = 'smartInvert';
export const G_SPACING = 'textSpacing';
export const G_MOTION = 'reducedMotion';
export const G_FORCED = 'forcedColours';
export const G_TAP = 'tapTargets';
export const G_ORDER = 'focusOrder';
export const G_RING = 'noFocusRing';

/** Text size: 80% to 200% in 10% steps (the global holds the factor as text: '1', '1.3'). */
export const TEXT_MIN = 80;
export const TEXT_MAX = 200;
/** The factor as a whole percent on the slider's steps; anything unreadable is 100. */
export const textPercent = (v: unknown) => Math.min(TEXT_MAX, Math.max(TEXT_MIN, Math.round(((Number(v ?? 1) || 1) * 100) / 10) * 10));

/** Vision filters, as Storybook's a11y add-on names them (the add-on's own values work in the same global). */
export const VISION = ['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia', 'blurred'] as const;
export type Vision = (typeof VISION)[number];
export const isVision = (v: unknown): v is Vision => typeof v === 'string' && (VISION as readonly string[]).includes(v);

/** Smallest screen: Storybook's own small phone viewport, 320 x 568 (WCAG 1.4.10 reflow). */
export const REFLOW_VIEWPORT = 'mobile1';

/** Tap targets smaller than this, in px, are outlined. */
export const MIN_TARGET = 44;

// ---- Accessibility issues (the card in the Design kit tab) ----
// Not globals: the card's own choices ("Outline issues on the screen" and the picked row stay in the panel).

/** The card opened (the Design kit tab is showing): the preview scans, and again after each change of the page. */
export const EVT_PROBLEMS_OPEN = 'design-kit/a11y/problems-open';
export const EVT_PROBLEMS_CLOSE = 'design-kit/a11y/problems-close';
/** The preview's answer after each scan: a ProblemsPayload (problems/list.ts). */
export const EVT_PROBLEMS = 'design-kit/a11y/problems';
/** What the screen shows: { outline: boolean, pick: string | null } (pick: one problem's id, shown on its own). */
export const EVT_PROBLEMS_SHOW = 'design-kit/a11y/problems-show';
export type ProblemsShow = { outline: boolean; pick: string | null };

/** The kit's settings for Accessibility, in the page's head (preset.js): Small text's minimum. */
export type A11yConfig = { minTextPx: number };
export const CONFIG_KEY = '__designKitAccessibility';
