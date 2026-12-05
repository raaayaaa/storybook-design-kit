// What the stage tells the panel and the toolbar (separate React trees): a tiny store all of them read.
import { useSyncExternalStore } from 'react';
import type { Breakpoints } from './options.ts';

export type Status = {
  /** Why nothing is drawn (Storybook's canvas not found), else undefined. */
  note: string | undefined;
  scale: number;
  breakpoints: Breakpoints;
  /** The size shown while a grip or the width bar is held. */
  live: { w: number; h: number } | null;
  /** A zoom is picked (not Fit). */
  zoomed: boolean;
  /** Something is drawn on a story (the zoom control and keys only work then). */
  active: boolean;
  /** The view can be moved (zoomed in, or a long page). */
  canPan: boolean;
};

let current: Status = { note: undefined, scale: 1, breakpoints: { list: [], source: 'none' }, live: null, zoomed: false, active: false, canPan: false };
const listeners = new Set<() => void>();

export const getStatus = (): Status => current;
export const setStatus = (patch: Partial<Status>): void => {
  const next = { ...current, ...patch };
  if (JSON.stringify(next) === JSON.stringify(current)) return;
  current = next;
  listeners.forEach((l) => l());
};
export const subscribeStatus = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useStatus = (): Status => useSyncExternalStore(subscribeStatus, getStatus);
