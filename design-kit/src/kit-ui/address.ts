// Storybook's settings as its address carries them: Share's links and the frames of 3 sizes. Pure.

// Written the way Storybook reads globals from the address (checked against Storybook 10.6):
// words and numbers as they are, colours as `!hex(333333)`, `true` as `!true`, `false` as `!false`.
const WORDS = /^[A-Za-z0-9 _-]+$/;
const NUMBER = /^-?[0-9]+(\.[0-9]+)?$/;
const HEX = /^#([a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8})$/i;
const COLOUR = /^(rgba?|hsla?)\(([0-9]{1,3}),\s?([0-9]{1,3})%?,\s?([0-9]{1,3})%?,?\s?([0-9](\.[0-9]{1,2})?)?\)$/i;

const KEY = /^[A-Za-z0-9_-]+$/;

const encodeValue = (value: unknown): string | undefined => {
  if (typeof value === 'boolean') return `!${value}`;
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : undefined;
  if (typeof value !== 'string') return undefined;
  if (HEX.test(value)) return `!hex(${value.slice(1)})`;
  if (COLOUR.test(value)) return `!${value.replace(/[\s%]/g, '')}`;
  if (WORDS.test(value) || NUMBER.test(value)) return value;
  return undefined;
};

/**
 * `{ value: 'dark' }` becomes `backgrounds.value:dark`, `{ value: '#333333' }` becomes `backgrounds.value:!hex(333333)`,
 * `true` and `false` become `!true` and `!false`. Anything else is left out.
 * `defaults` are the story's own values: a setting equal to its default is not written.
 */
export const encodeGlobals = (globals: Record<string, unknown>, defaults: Record<string, unknown> = {}): string => {
  const parts: string[] = [];
  const add = (key: string, value: unknown, base: unknown) => {
    if (value === base) return;
    const text = encodeValue(value);
    if (text !== undefined) parts.push(`${key}:${text}`);
  };
  // Every setting the person changed travels (the caller leaves out start values and what the story locks); values that are not plain text are skipped.
  for (const [key, value] of Object.entries(globals)) {
    if (!KEY.test(key)) continue; // a name that would break the address is left out
    if (value === undefined || value === null) continue;
    const base = defaults[key];
    if (Array.isArray(value)) continue;
    if (typeof value === 'object') {
      const baseObject = base && typeof base === 'object' ? (base as Record<string, unknown>) : {};
      // Storybook puts a setting from the address over the start one as a whole (not part by part), so when one part
      // differs, every part is written: `backgrounds.grid` alone would drop `backgrounds.value`.
      const entries = Object.entries(value as Record<string, unknown>).filter(([sub]) => KEY.test(sub));
      const anyDiffers = entries.some(([sub, inner]) => inner !== baseObject[sub]);
      for (const [sub, inner] of entries) add(`${key}.${sub}`, inner, anyDiffers ? undefined : baseObject[sub]);
    } else add(key, value, base);
  }
  return parts.join(';');
};
