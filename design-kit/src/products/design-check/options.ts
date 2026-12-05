// Design check: the kit option, read by preset.js only when the product is on (when Storybook starts). Finds the project's
// tokens (design-system/find.cjs) and hands them to the page, which reads them. No Storybook, no browser.
// @ts-expect-error plain JavaScript (Node)
import { findTokens } from '../../design-system/find.cjs';
import type { TokenFiles } from '../../design-system/types.ts';

declare const process: { cwd: () => string };

/** What goes to the page: the tokens found, a reason the option's path couldn't be used, or null (none found). */
export const readConfig = (option: unknown): TokenFiles | { error: string } | null => findTokens(process.cwd(), option);
