// The texts on the screen: Content reads them, Edit changes them. No DOM and no Storybook import here.
import type { ContentItem } from '../index';
import { lum, parseColor } from './contrast.ts';

export const EVT_OPEN = 'design-kit/content/open'; // Edit needs the texts
export const EVT_TEXTS = 'design-kit/content/texts'; // the screen's answer: TextsPayload
export const EVT_CLOSE = 'design-kit/content/close'; // stop reading
/** A DOM event on an element clicked on the screen: Content writes its text's id in detail.id. */
export const WHICH = 'design-kit-which';

export type TextsPayload = { storyId: string; items: ContentItem[]; note?: string; error?: string };

/** Black or white, whichever reads better on this colour (#rgb or #rrggbb). Undefined for anything else. */
export const readableOn = (color: string | undefined): string | undefined => {
  const c = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color ?? '') ? parseColor(color ?? '') : null;
  if (!c) return undefined;
  const light = lum(c);
  // Contrast with white is 1.05 / (lum + 0.05); with black (lum + 0.05) / 0.05. Take the larger.
  return 1.05 / (light + 0.05) >= (light + 0.05) / 0.05 ? '#FFFFFF' : '#000000';
};
