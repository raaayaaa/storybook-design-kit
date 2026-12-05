// What the page knows about the product's options. The preset writes them into the page head (only when Screen sizes is on);
// this reads them back, with the defaults when they are missing.
import { readConfig, type ScreenSizesConfig } from './options.ts';

/** The name of the object the preset puts on `window`. */
export const WINDOW_KEY = '__designKitScreenSizes';

export const pageConfig = (): ScreenSizesConfig => readConfig((window as unknown as Record<string, unknown>)[WINDOW_KEY]);
