// The house style of an app with no design system: the values this screen uses most are its style; a value used once or
// twice that sits close to one used much more is most likely a slip.
import type { Used } from '../../design-system/page.ts';

/** A house value is "common" when used at least this often. */
const COMMON = 3;
/**
 * The house style as a system: the common values only. A rare value near one of these is a slip; a rare value near none is
 * the app's own choice (not flagged: with no system there's nothing to say it's wrong).
 */
export const commonValues = (used: readonly Used[]): Used[] => used.filter((u) => u.uses >= COMMON);
/** A rare value's uses must be at most this share of the common one's to be called a slip. */
export const RARE_SHARE = 1 / 3;
