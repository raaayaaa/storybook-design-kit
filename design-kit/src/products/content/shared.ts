// Content, shared by the manager and the preview: names, the plug-in types and the reader.
// No DOM and no Storybook import here.

import type { ContentReader, ScannedText, ContentItem } from '../../index';
export type { ContentBadge, ContentItem, ContentReader, ScannedText } from '../../index';

// Setting names (Storybook globals, so they travel in the address and in Share's link).
export const G_LANGUAGE = 'pretendLanguage';
export const G_DIGITS = 'pretendDigits';
export const G_LENGTH = 'pretendLength';
export const G_DIRECTION = 'direction';

export const LANGUAGES = [
  { value: 'off', label: 'Latin' },
  { value: 'persian', label: 'Persian-like (right to left)' },
  { value: 'mixed', label: 'Mixed (Persian-like + English)' },
  { value: 'cjk', label: 'Chinese / Japanese-like' },
  { value: 'tall', label: 'Thai-like (tall script)' }
] as const;
export const RTL_LANGUAGES: string[] = ['persian', 'mixed'];

export type Reading = { items: ContentItem[]; note?: string; error?: string };
/** Reads the texts through the plug-in (if any). `load` runs once, on the first read. A plug-in that throws never breaks the panel: its error comes back as one line and the plain texts are used. */
export const makeReading = () => {
  let loaded: Promise<void> | undefined;
  let failed = false;
  const read = async (reader: ContentReader | undefined, texts: readonly ScannedText[], ctx: { storyId: string; globals: Record<string, unknown> }): Promise<Reading> => {
    if (!reader) return { items: [...texts] };
    try {
      loaded ??= Promise.resolve(reader.load?.());
      try {
        await loaded;
      } catch (e) {
        failed = true; // not tried again on every read: only at the next open (reopen)
        throw e;
      }
      const { items, note } = reader.read(texts, ctx);
      return { items, note };
    } catch (e) {
      return { items: [...texts], error: e instanceof Error ? e.message : String(e) };
    }
  };
  /** The panel was opened: a load that failed is tried again now. */
  read.reopen = () => {
    if (failed) {
      failed = false;
      loaded = undefined;
    }
  };
  return read;
};
