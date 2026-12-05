// Design check: how a value on the screen compares with the design system's tokens. Numbers in, answers out: no page.
// Levels (research, Figma's "Match" and "Suggestion", TailTrace's exact / fuzzy / unknown):
//   ok    the value is a token's value
//   near  close to a token but not it (a colour that looks almost the same, a size 1 or 2 px off): most likely a slip
//   off   not in the system at all (the nearest token is named as the likely fix)
// A value that is a token's but typed as a plain value in the code (not var(--token)) is 'theme' when the token changes between
// themes: then the screen won't follow a theme change. Else it is fine.
import type { Kind, Token } from './types.ts';
import { deltaE } from '../kit-ui/contrast.ts';
import { colourOf } from './tokens.ts';

export type Level = 'ok' | 'near' | 'off';
export type Match = { level: Level; token?: Token; tokenValue?: string | number };

/** Under this two colours look the same; up to NEAR_DE, almost the same (a slip). */
export const SAME_DE = 1;
export const NEAR_DE = 5;
/** Up to this far (px) a size is a slip off a token; beyond it, not in the system. */
export const NEAR_PX = 2;
const SAME_PX = 0.5;
const SAME_ALPHA = 0.02;

const valuesOf = (t: Token) => Object.values(t.values);

// a screen has few colours and many elements: each is compared once
const known = new WeakMap<readonly Token[], Map<string, Match>>();
/** A colour against the colour tokens (every theme's values: a colour right in any theme is the system's). */
export const matchColour = (tokens: readonly Token[], value: string): Match => {
  const seen = known.get(tokens) ?? new Map<string, Match>();
  known.set(tokens, seen);
  const m = seen.get(value) ?? compare(tokens, value);
  seen.set(value, m);
  return m;
};
const compare = (tokens: readonly Token[], value: string): Match => {
  const c = colourOf(value);
  if (!c) return { level: 'ok' };
  let best: { t: Token; v: string; d: number } | null = null;
  for (const t of tokens) {
    if (t.kind !== 'colour') continue;
    for (const v of valuesOf(t)) {
      const k = colourOf(String(v));
      if (!k || Math.abs(k[3] - c[3]) > SAME_ALPHA) continue;
      const d = deltaE([c[0], c[1], c[2]], [k[0], k[1], k[2]]);
      if (!best || d < best.d) best = { t, v: String(v), d };
    }
  }
  // the nearest by look when none has the same see-through
  if (!best)
    for (const t of tokens)
      if (t.kind === 'colour')
        for (const v of valuesOf(t)) {
          const k = colourOf(String(v));
          if (!k) continue;
          const d = deltaE([c[0], c[1], c[2]], [k[0], k[1], k[2]]) + Math.abs(k[3] - c[3]) * 100;
          if (!best || d < best.d) best = { t, v: String(v), d };
        }
  if (!best) return { level: 'ok' };
  const level: Level = best.d < SAME_DE ? 'ok' : best.d <= NEAR_DE ? 'near' : 'off';
  return { level, token: best.t, tokenValue: best.v };
};

/** A size against the tokens of one kind. Spacing and radius 0 are always fine; a pill (radius >= half the height) too. */
export const matchNumber = (tokens: readonly Token[], kind: Kind, n: number, opts: { exactOnly?: boolean } = {}): Match => {
  // Tailwind 4 has one spacing token and counts in halves of it
  const unit = kind === 'space' && tokens.find((t) => t.ref === 'var(--spacing)')?.values[''];
  if (typeof unit === 'number' && unit > 0 && Math.abs((n / unit) * 2 - Math.round((n / unit) * 2)) < 0.01) return { level: 'ok' };
  let best: { t: Token; v: number; d: number } | null = null;
  for (const t of tokens) {
    if (t.kind !== kind) continue;
    for (const v of valuesOf(t)) {
      if (typeof v !== 'number') continue;
      const d = Math.abs(v - n);
      if (!best || d < best.d || (d === best.d && t.name.length < best.t.name.length)) best = { t, v, d };
    }
  }
  if (!best) return { level: 'ok' };
  const level: Level = best.d <= SAME_PX ? 'ok' : !opts.exactOnly && best.d <= NEAR_PX ? 'near' : 'off';
  return { level, token: best.t, tokenValue: best.v };
};

/** A line height: a px token, or a ratio token times the text size. */
export const matchLineHeight = (tokens: readonly Token[], px: number, fontPx: number): Match => {
  const asPx: Token[] = tokens
    .filter((t) => t.kind === 'lineHeight')
    .map((t) => ({ ...t, values: Object.fromEntries(Object.entries(t.values).map(([k, v]) => [k, typeof v === 'number' && v < 4 ? Math.round(v * fontPx * 100) / 100 : v])) }));
  return matchNumber(asPx, 'lineHeight', px);
};

/** A font: its first family against the system's first families (case and quotes ignored). */
export const firstFamily = (f: string) =>
  (f.split(',')[0] ?? '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .toLowerCase();
export const matchFamily = (tokens: readonly Token[], family: string): Match => {
  const fams = tokens.filter((t) => t.kind === 'fontFamily');
  if (!fams.length) return { level: 'ok' };
  const mine = firstFamily(family);
  const hit = fams.find((t) => valuesOf(t).some((v) => firstFamily(String(v)) === mine));
  return hit ? { level: 'ok', token: hit, tokenValue: valuesOf(hit)[0] } : { level: 'off', token: fams[0], tokenValue: valuesOf(fams[0] as Token)[0] };
};

/** The themes in which a token has another value than this one: where a typed copy of it won't follow. */
export const themesWhereDifferent = (t: Token, value: string | number): string[] => {
  const same = (v: string | number) => (typeof value === 'number' ? v === value : String(v).toLowerCase() === String(value).toLowerCase());
  return Object.entries(t.values)
    .filter(([theme, v]) => theme && !same(v))
    .map(([theme]) => theme);
};

/** Which kinds the system has tokens for: a kind without any is not checked (nothing to compare with). */
export const kindsIn = (tokens: readonly Token[]) => new Set(tokens.map((t) => t.kind));
