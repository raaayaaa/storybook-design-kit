// Review mode: the pure logic. No Storybook, no browser. Which stories count as work in progress, and what the options mean.

import type { ReviewModeSettings } from '../../index.ts';

/** The settings after cleaning: both lists always there, no empty or repeated names. */
export type ReviewModeConfig = { tags: string[]; keepTags: string[] };

export const DEFAULT_TAGS: readonly string[] = ['wip'];

const clean = (value: unknown): string[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((t): t is string => typeof t === 'string').map((t) => t.trim()).filter(Boolean))]
    : [];

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Cleans the option into a config. A missing or empty tag list falls back to the default tags. */
export const readConfig = (option: unknown): ReviewModeConfig => {
  const given: ReviewModeSettings = isObject(option) ? option : {};
  const tags = clean(given.tags);
  return { tags: tags.length > 0 ? tags : [...DEFAULT_TAGS], keepTags: clean(given.keepTags) };
};

/** Is a story work in progress? It is when it has one of the tags and none of the keep tags. */
export const isWip = (storyTags: readonly string[] | undefined, config: ReviewModeConfig): boolean => {
  if (!storyTags || storyTags.length === 0) return false;
  if (storyTags.some((t) => config.keepTags.includes(t))) return false;
  return storyTags.some((t) => config.tags.includes(t));
};
