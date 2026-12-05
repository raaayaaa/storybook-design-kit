// Accessibility: the one list of what the cards show. Each row is one item; the cards draw themselves from this list, in this
// order. To add something later: one line here, and (when it changes the screen) one file in views/ plus one line in views/index.ts.
// No DOM, no Storybook import.
import { G_FORCED, G_INVERT, G_MOTION, G_ORDER, G_REFLOW, G_RING, G_SPACING, G_TAP, G_TEXT_SIZE, G_VISION } from './shared.ts';
import { W } from './words.ts';

export type Card = 'simulate' | 'highlight';
export type Item = {
  global: string;
  card: Card;
  /** pick: a choice from a list; slider: Text size; switch: on or off. */
  control: 'pick' | 'slider' | 'switch';
  label: string;
  /** Read from one screen's own page: not on a journey map. */
  screenOnly?: boolean;
};

export const ITEMS: Item[] = [
  { global: G_VISION, card: 'simulate', control: 'pick', label: W.vision },
  { global: G_TEXT_SIZE, card: 'simulate', control: 'slider', label: W.textSize },
  { global: G_REFLOW, card: 'simulate', control: 'switch', label: W.reflow },
  { global: G_INVERT, card: 'simulate', control: 'switch', label: W.invert },
  { global: G_SPACING, card: 'simulate', control: 'switch', label: W.spacing },
  { global: G_MOTION, card: 'simulate', control: 'switch', label: W.motion },
  { global: G_FORCED, card: 'simulate', control: 'switch', label: W.forced },
  { global: G_TAP, card: 'highlight', control: 'switch', label: W.tap },
  { global: G_ORDER, card: 'highlight', control: 'switch', label: W.order, screenOnly: true },
  { global: G_RING, card: 'highlight', control: 'switch', label: W.ring, screenOnly: true }
];
