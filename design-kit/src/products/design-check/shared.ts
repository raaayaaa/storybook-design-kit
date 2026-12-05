// Design check, shared by the manager, the preview and the kit option: what a design system is once read, and the events.
// No DOM, no Storybook import.

import type { Token } from '../../design-system/types.ts';
export type { Kind, Token } from '../../design-system/types.ts';

import type { Source } from '../../design-system/page.ts';
export type { Source } from '../../design-system/page.ts';

export type System = { source: Source; from: string; themes: string[]; tokens: Token[] };

/**
 * How far off the system a value is, loudest first: a variable set nowhere (broken), not in it, almost a token (a slip), a
 * token's value typed by hand where the token changes with the theme (won't follow it).
 */
export const LEVELS = ['broken', 'off', 'near', 'theme'] as const;
export type IssueLevel = (typeof LEVELS)[number];
/** Where on the element the value is. */
export type Prop = 'copy' | 'look' | 'drawn' | 'token' | 'icon' | 'iconSet' | 'iconSize' | 'text' | 'background' | 'border' | 'padding' | 'margin' | 'gap' | 'radius' | 'fontSize' | 'lineHeight' | 'fontWeight' | 'fontFamily';

/** One value off the system, with every element that has it (grouped: one fix for all). */
export type Issue = {
  id: string;
  n: number;
  level: IssueLevel;
  prop: Prop;
  value: string;
  token?: string;
  tokenValue?: string;
  themes?: string[];
  count: number;
  /** broken: the variable's name. */
  to?: string;
  /** House style: how many places use the common value this one is close to. */
  common?: number;
  /** A look the element has only in a state, from the page's CSS: hover, focus, pressed. */
  state?: string;
};

/** What the card shows: what the screen was compared with, and what's off it. */
export type Summary = { storyId: string; source: Source; from: string; note?: string; issues: Issue[] };

/** What the screen shows: every issue outlined, or one picked issue's elements only. */
export const EVT_SHOW = `${__KIT_NAME__}/design-check/show`;
export type Show = { outline: boolean; pick: string | null };

/** The card opened (the Design kit tab shows): the preview reads the system, and again after each change of the page. */
export const EVT_OPEN = `${__KIT_NAME__}/design-check/open`;
export const EVT_CLOSE = `${__KIT_NAME__}/design-check/close`;
/** The preview's answer: a Summary. */
export const EVT_SYSTEM = `${__KIT_NAME__}/design-check/system`;
