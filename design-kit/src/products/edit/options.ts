// Edit mode: the project's design system tokens, found when Storybook starts (preset.js, only when Edit is on and Design
// check is off: Design check hands the same tokens to the page). Colour and spacing pickers offer only these.
// @ts-expect-error plain JavaScript (Node)
import { findTokens } from '../../design-system/find.cjs';
import type { TokenFiles } from '../../design-system/types.ts';

declare const process: { cwd: () => string };

/** What goes to the page: the tokens found, a reason they couldn't be read, or null (none found). */
export const readConfig = (option: unknown): TokenFiles | { error: string } | null => findTokens(process.cwd(), option);
