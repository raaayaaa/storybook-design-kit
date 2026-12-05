// What the page knows about the product's options. The preset writes them into the page head (only when Review mode is on);
// this reads them back, with the defaults when they are missing.
import { readConfig, type ReviewModeConfig } from './options.ts';

/** The global the switch sets. Values: 'on' | 'off'. */
export const GLOBAL_KEY = 'reviewMode';
/** The name of the object the preset puts on `window`. */
export const WINDOW_KEY = '__designKitReviewMode';

export const pageConfig = (): ReviewModeConfig =>
  readConfig((window as unknown as Record<string, unknown>)[WINDOW_KEY]);
