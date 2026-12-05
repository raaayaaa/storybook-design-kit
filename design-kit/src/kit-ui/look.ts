// THE ONE PLACE for the kit's look: every colour a product draws with comes from here, so a change here shows
// everywhere and an inconsistency is easy to catch. Products never write a colour of their own.
//
// Two kinds of values:
//  - from the host's Storybook theme (panel colours, accents, fonts: theme.ts reads them), so the kit sits in any Storybook;
//  - the kit's own fixed ones in colours.ts.
// Change a fixed value: edit KIT in colours.ts. Change how a theme colour is used: edit kitLook.
import { KIT } from './colours';
import { contrast, ensureContrast } from './contrast';
import { usePanel, type PanelLook } from './theme';

export { KIT };

export type KitLook = PanelLook & {
  /** The host is dark. */
  dark: boolean;
  /** The canvas round a sized screen. */
  canvas: string;
  /** The canvas's dots. */
  dot: string;
  /** Text and marks on the canvas. */
  ink: string;
  /** Drag grips on the canvas. */
  grip: string;
  /** Focus rings. */
  focus: string;
};

/** The dots of a canvas, from the text colour on it. */
export const dotOn = (ink: string, dark: boolean) => `color-mix(in srgb, ${ink} ${dark ? 18 : 12}%, transparent)`;

/** Builds the kit's look from the panel look (theme.ts). Pure: easy to test. */
export const kitLook = (P: PanelLook): KitLook => {
  const dark = contrast(P.card, '#FFFFFF') >= 3;
  return {
    ...P,
    dark,
    canvas: P.well,
    dot: dotOn(dark ? P.text : KIT.inkLight, dark),
    ink: dark ? P.text : KIT.inkLight,
    grip: dark ? P.muted : KIT.gripLight,
    focus: P.accentText
  };
};

/** The look on a canvas of another colour: what is drawn on it stays readable. */
export const onCanvas = (look: KitLook, canvas: string): KitLook => ({
  ...look,
  canvas,
  dot: dotOn(ensureContrast(look.ink, canvas, ''), contrast(canvas, '#FFFFFF') >= 3),
  ink: ensureContrast(look.ink, canvas, ''),
  grip: ensureContrast(look.grip, canvas, '', 3),
  focus: ensureContrast(look.focus, canvas, '', 3)
});

/** The hook every product uses for colours. Draws again when the host's theme changes. */
export const useKitLook = (): KitLook => kitLook(usePanel());
