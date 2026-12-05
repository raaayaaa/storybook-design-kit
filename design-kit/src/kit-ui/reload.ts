// Storybook's Reload story button: a fresh start. The kit also redraws a story itself (Edit mode); that is not a reload.
import { FORCE_REMOUNT } from 'storybook/internal/core-events';

type Channel = { on: (event: string, fn: (e?: { redraw?: boolean }) => void) => unknown; off: (event: string, fn: (e?: { redraw?: boolean }) => void) => unknown };
/** Runs `fn` when the person presses Reload; returns how to stop. */
export const onReload = (channel: Channel, fn: () => void) => {
  const hear = (e?: { redraw?: boolean }) => {
    if (!e?.redraw) fn();
  };
  channel.on(FORCE_REMOUNT, hear);
  return () => void channel.off(FORCE_REMOUNT, hear);
};
/** The settings to put back: the ones that differ from how Storybook started. */
export const changedSince = (start: Record<string, unknown>, now: Record<string, unknown>) =>
  Object.fromEntries(Object.keys({ ...start, ...now }).filter((k) => JSON.stringify(start[k]) !== JSON.stringify(now[k])).map((k) => [k, start[k]]));
