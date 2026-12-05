// Small shared helpers for words, ids and addresses. No rules live here, only how things are compared.

const ENTITIES = { '&apos;': "'", '&#39;': "'", '&quot;': '"', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ' };

/** Words as shown: entities decoded, spaces collapsed. */
export const shown = (s) => (s ?? '').replace(/&[#\w]+;/g, (e) => ENTITIES[e] ?? e).replace(/\s+/g, ' ').trim();

/** A label part written as data ("[p.name]") rather than words. */
export const DATA = /\[[^\]]*\]/g;
/** True when a label has a data part ("Today's plant [today.name]", "[p.name]"). */
export const hasData = (s) => !!s && /\[[^\]]*\]/.test(s);
/** True when a label is only data ("[p.name]"): no words of its own. */
export const isData = (s) => hasData(s) && !shown(s).replace(DATA, '').trim();

/** Words for comparing: shown, data parts removed, lower case. */
export const norm = (s) => shown(s).replace(DATA, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

/** "a b" is a prefix of "a b c" at a word boundary (the same control read more or less fully). */
export const samePrefix = (a, b) => !!a && !!b && (a === b || b.startsWith(a + ' ') || a.startsWith(b + ' '));

export const slug = (s) => (s ?? '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'x';

/** "Screens/Add plant" -> "Add plant"; folder -> "Screens". */
export const lastPart = (title) => (title ?? '').split('/').pop().trim();
export const folderOf = (title) => (title ?? '').split('/').slice(0, -1).join('/');

const parts = (p) => p.split('/').filter(Boolean);
export const paramCount = (pattern) => parts(pattern).filter((x) => x.startsWith(':') || x.startsWith('[')).length;
export const hasParam = (pattern) => paramCount(pattern) > 0;

/** Does a concrete address ("/plants/fern") fit a pattern ("/plants/:id")? */
export const fits = (pattern, address) => {
  const a = parts(address.split(/[?#]/)[0]);
  const p = parts(pattern);
  return a.length === p.length && p.every((x, i) => x.startsWith(':') || x.startsWith('[') || x === a[i]);
};

/**
 * A catch-all address: one that matches any address ('*', '/*', '/docs/**', '[...slug]', '[[...slug]]', '/:rest*',
 * '/:pathMatch(.*)*'). It shows a "not found" page, never a page of a journey.
 */
export const isCatchAll = (pattern) => {
  const last = parts(String(pattern ?? '')).at(-1) ?? String(pattern ?? '').trim();
  return /^\*{1,2}$/.test(last) || /^\[\[?\.\.\./.test(last) || /^:\w+(\(.*\))?[*+]$/.test(last) || /\(\.\*\)/.test(last);
};

/** The first part of an address: '/' and '/x/y' -> '' and 'x'. */
export const topOf = (pattern) => parts(pattern)[0] ?? '';

export const byString = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
