// Accessibility: the kit option, read by preset.js only when the product is on. No Storybook, no browser.
import type { A11yConfig } from './shared.ts';

/** The settings to send to the preview, or null when there are none (the defaults then stand and the head stays as it was). */
export const readConfig = (option: unknown): A11yConfig | null => {
  if (typeof option !== 'object' || option === null || Array.isArray(option)) return null;
  const n = Number((option as { minTextPx?: unknown }).minTextPx);
  return Number.isFinite(n) && n > 0 && n < 100 ? { minTextPx: n } : null;
};
