// Screen sizes: what the host can set in main.ts, and where the breakpoints come from. Pure (the preset reads this file as a
// small CommonJS bundle, only when the product is on), so it imports nothing but types.
import type { ScreenSizesSettings } from '../../index.ts';
import { STORYBOOK_OWN_SELECTOR } from './adapter.ts';

export type ScreenSizesConfig = { breakpoints: number[]; start: 'phone' | 'desktop' };

/** Whole widths in px, positive, no repeats, smallest first. Anything else (text, zero, NaN) is dropped. */
export const cleanWidths = (value: unknown): number[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0).map((n) => Math.round(n)))].sort((a, b) => a - b)
    : [];

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Cleans the option (`true`, `{}` or `{ breakpoints }`) into a config; `start` is the preset's, from the app's packages. */
export const readConfig = (option: unknown): ScreenSizesConfig => {
  const given: ScreenSizesSettings & { start?: unknown } = isObject(option) ? option : {};
  return { breakpoints: cleanWidths(given.breakpoints), start: given.start === 'desktop' ? 'desktop' : 'phone' };
};

export type BreakpointSource = 'option' | 'css' | 'none';
export type Breakpoints = { list: number[]; source: BreakpointSource };

/**
 * Where the snap points come from, first one that has any: the option, the widths found in the story's own CSS (`detected`: the
 * preview reads them, see widthsInMedia), else none (a free width bar). Storybook's viewports are device sizes, not breakpoints.
 */
export const resolveBreakpoints = (given: { option?: unknown; detected?: unknown }): Breakpoints => {
  const fromOption = cleanWidths(given.option);
  if (fromOption.length) return { list: fromOption, source: 'option' };
  const fromCss = cleanWidths(given.detected);
  if (fromCss.length) return { list: fromCss, source: 'css' };
  return { list: [], source: 'none' };
};

/**
 * The widths a page's CSS switches at, from its media conditions (`(min-width: 600px)`, `(max-width: 37.5em)`, `(width >= 1024px)`).
 * em and rem count as 16 px. A max-width of 599 or 599.98 is the same switch as a min-width of 600, so it is rounded up to it.
 * Only widths between 200 and 4000 count (anything else is not a screen width). Pure: the preview hands it the texts.
 */
export const widthsInMedia = (conditions: readonly string[]): number[] => {
  const found: number[] = [];
  const unit = (n: string, u: string) => Number(n) * (u === 'px' ? 1 : 16);
  for (const text of conditions) {
    for (const m of text.matchAll(/(min|max)-width\s*:\s*([\d.]+)(px|em|rem)/g)) {
      const v = unit(m[2] as string, m[3] as string);
      found.push(m[1] === 'max' ? Math.ceil(v + 0.01) : v);
    }
    for (const m of text.matchAll(/width\s*(>=|>|<=|<)\s*([\d.]+)(px|em|rem)/g)) {
      const v = unit(m[2] as string, m[3] as string);
      found.push(m[1] === '<=' || m[1] === '>' ? Math.ceil(v + 0.01) : v);
    }
  }
  // 1024 and 1025 ("up to 1024" next to "from 1024") are one switch: the lower one
  return cleanWidths(found.filter((n) => n >= 200 && n <= 4000)).filter((n, i, all) => n - (all[i - 1] ?? 0) > 1);
};

/** A media rule that only styles Storybook's own preview page (its `sb-` classes, `#storybook-` ids) is not the story's: skipped. */
export const onlyStorybookOwn = (selectors: readonly string[]): boolean =>
  selectors.length > 0 && selectors.every((sel) => sel.split(',').every((part) => STORYBOOK_OWN_SELECTOR.test(part.trim())));

/** A selector without its states and drawn parts (`:hover`, `::before`), so it finds the element whatever it is doing now. */
export const atRest = (selector: string): string =>
  selector.replace(/(?<!\\)(::[\w-]+(\([^)]*\))?|:(before|after|hover|focus|focus-visible|focus-within|active|visited|target|checked|disabled|enabled|open|placeholder-shown)(?![\w-]))/g, ':is(*)');
