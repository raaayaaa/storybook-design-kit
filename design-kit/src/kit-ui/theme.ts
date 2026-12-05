// The kit's look: shapes are the kit's own (panel.tsx), colours come from Storybook's theme, light or dark, whatever the host sets.
import { contrast, ensureContrast, mix } from './contrast';
import { useTheme } from './ui';

/** What a panel draws with. All values are CSS colours or font stacks taken from the host's manager theme. */
export type PanelLook = {
  /** A card's background. */
  card: string;
  /** Borders and the off state of a switch. */
  line: string;
  /** Row dividers inside a card. */
  rowLine: string;
  /** Inset wells (segmented control, picked row). */
  well: string;
  /** Fill of a dropdown: the card in a light host, the well in a dark one. */
  field: string;
  /** Text of an unselected segment: the main text in a light host, muted in a dark one. */
  segOff: string;
  text: string;
  muted: string;
  accent: string;
  /** Links and focus rings. */
  accentText: string;
  /** Text on top of the accent. */
  onAccent: string;
  /** A change that reaches further than this screen: the host's warning colour, its soft background, and its text that reads there. */
  warn: string;
  warnBg: string;
  warnText: string;
  font: string;
  mono: string;
};

// The converted theme (what useTheme gives in the manager), not the create() names.
type HostTheme = {
  background?: { app?: string; content?: string };
  color?: { defaultText?: string; secondary?: string; warning?: string; warningText?: string };
  appBorderColor?: string;
  textMutedColor?: string;
  typography?: { fonts?: { base?: string; mono?: string } };
};

// Used only when a theme leaves a value out (Storybook's own light look).
const FALLBACK = {
  app: '#F6F9FC',
  content: '#FFFFFF',
  text: '#2E3438',
  muted: '#73828C',
  border: 'hsla(203, 50%, 30%, 0.15)',
  accent: '#029CFD',
  warning: '#E69D00',
  warningText: '#A15C20',
  white: '#FFFFFF',
  font: '"Nunito Sans", system-ui, sans-serif',
  mono: 'ui-monospace, Menlo, Consolas, monospace'
} as const;

/** Storybook's font, for what is drawn outside a themed part. */
export const HOST_FONT = FALLBACK.font;

/** Builds the look from a converted Storybook theme. Pure: easy to test. */
export const panelLook = (t: HostTheme | undefined): PanelLook => {
  const app = t?.background?.app ?? FALLBACK.app;
  const card = t?.background?.content ?? FALLBACK.content;
  const line = t?.appBorderColor ?? FALLBACK.border;
  const accent = t?.color?.secondary ?? FALLBACK.accent;
  const text = t?.color?.defaultText ?? FALLBACK.text;
  const light = contrast(app, FALLBACK.white) < 3;
  const well = light ? app : mix(app, 'black', 0.2);
  // Muted and link text reach 4.5:1 on the card and on the well, whatever the host's colours.
  const muted = ensureContrast(ensureContrast(t?.textMutedColor ?? FALLBACK.muted, card, text, 4.5), well, text, 4.5);
  const warn = t?.color?.warning ?? FALLBACK.warning;
  const warnBg = mix(card, warn, 0.1);
  const warnInk = t?.color?.warningText ?? FALLBACK.warningText;
  return {
    card,
    line,
    rowLine: `color-mix(in srgb, ${line} 60%, transparent)`,
    well,
    field: light ? card : well,
    segOff: light ? text : muted,
    text,
    muted,
    accent,
    accentText: ensureContrast(accent, card, text, 4.5),
    onAccent: FALLBACK.white,
    warn,
    warnBg,
    // the darker warning colour on a light card, the bright one on a dark card
    warnText: ensureContrast(contrast(warn, warnBg) > contrast(warnInk, warnBg) ? warn : warnInk, warnBg, text, 4.5),
    font: t?.typography?.fonts?.base ?? FALLBACK.font,
    mono: t?.typography?.fonts?.mono ?? FALLBACK.mono
  };
};

/** The look on a canvas of another colour, light or dark whatever the host is. */
export const panelOn = (P: PanelLook, canvas: string): PanelLook => {
  const dark = contrast(canvas, FALLBACK.white) >= 3;
  const look = panelLook({
    background: { app: canvas, content: dark ? mix(canvas, 'white', 0.08) : FALLBACK.white },
    color: { defaultText: dark ? FALLBACK.white : FALLBACK.text, secondary: P.accent },
    appBorderColor: dark ? mix(canvas, 'white', 0.25) : FALLBACK.border
  });
  return { ...look, well: canvas, font: P.font, mono: P.mono };
};

/** The one hook every panel uses. Draws again when the host's theme changes. */
export const usePanel = (): PanelLook => panelLook(useTheme() as unknown as HostTheme);
