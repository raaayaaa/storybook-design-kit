// Share: builds the links. Pure functions, no Storybook imports, so they can be tested alone.
//
// A link uses this story plus the settings the person changed, nothing else.

import { encodeGlobals } from '../../kit-ui/address.ts';

export type StoryRef = { id: string; type: 'story' | 'docs' };

/** The folder the Storybook is served from, e.g. `https://host/sb/`. Works for `/`, `/kit`, `/kit/`, `/kit/index.html`, `/kit/iframe.html`. */
export const storybookDir = (origin: string, pathname: string): string => {
  const folder = pathname.replace(/\/(index|iframe)\.html$/, '/');
  return `${origin}${folder.endsWith('/') ? folder : `${folder}/`}`;
};

/** Opens the whole Storybook on this story or docs page. */
export const storybookLink = (
  dir: string,
  story: StoryRef,
  globals: Record<string, unknown> = {},
  defaults: Record<string, unknown> = {}
): string => {
  const kind = story.type === 'docs' ? 'docs' : 'story';
  const set = encodeGlobals(globals, defaults);
  return `${dir}?path=/${kind}/${story.id}${set ? `&globals=${set}` : ''}`;
};

/** Opens just the screen (or map, or docs page) without Storybook around it. Also the Embed link. */
export const screenLink = (dir: string, story: StoryRef): string =>
  `${dir}iframe.html?id=${story.id}&viewMode=${story.type === 'docs' ? 'docs' : 'story'}`;

/** True when the address only works on this computer (a phone cannot open it). */
export const isThisComputerOnly = (hostname: string): boolean => {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  return host === 'localhost' || host === '::1' || host === '0.0.0.0' || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host);
};

/** Puts the story's own settings over Storybook's start settings, one level deep (so `backgrounds.value` and `backgrounds.grid` stay separate). */
export const mergeGlobals = (...layers: Array<Record<string, unknown> | undefined>): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
  for (const layer of layers) {
    for (const [key, value] of Object.entries(layer ?? {})) {
      out[key] = isObject(value) && isObject(out[key]) ? { ...(out[key] as Record<string, unknown>), ...value } : value;
    }
  }
  return out;
};

/**
 * What the person changed, minus what the story locks. Storybook's rule: story settings win over the person's
 * settings for that story, and its own address is the person's settings against the start settings. So a setting
 * (or a part of one, like `backgrounds.value`) the story sets is never written, and a setting the story leaves alone is.
 */
export const withoutStoryLocked = (
  userGlobals: Record<string, unknown> = {},
  storyGlobals: Record<string, unknown> = {},
  startGlobals: Record<string, unknown> = {}
): Record<string, unknown> => {
  const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(userGlobals)) {
    if (!(key in storyGlobals)) {
      out[key] = value;
      continue;
    }
    const locked = storyGlobals[key];
    if (isObject(value) && isObject(locked)) {
      // A locked part is not written as the story's or the person's value: it stays at the start value.
      const start = isObject(startGlobals[key]) ? (startGlobals[key] as Record<string, unknown>) : {};
      const rest = Object.fromEntries(Object.entries(value).filter(([sub]) => !(sub in locked)));
      if (Object.keys(rest).length) out[key] = { ...Object.fromEntries(Object.keys(locked).filter((sub) => sub in start).map((sub) => [sub, start[sub]])), ...rest };
    }
  }
  return out;
};
