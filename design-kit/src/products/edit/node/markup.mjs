// Texts typed in markup (Node only): a Vue, Svelte or HTML file, or a template in the code (Lit's html`...`, Angular's template).
// Only a whole text between two tags, or a label given to a component, with no value from the code in it.
const squash = (s) => s.replace(/\s+/g, ' ').trim();
/** Files whose markup is read here. */
export const MARKUP = /\.(?:vue|svelte|html)$/;
const TAG = /<!--[\s\S]*?-->|<(script|style)\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?<\/\1\s*>|<\/?[a-zA-Z](?:"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\}|[^'">{])*>/g;
// what would end the text, or start a value, in one of these templates
const SIGNS = { '<': '&lt;', '>': '&gt;', '{': '&#123;', '}': '&#125;', '@': '&#64;', '`': '&#96;', '\\': '&#92;' };
const safe = (s) => s.replace(/&/g, '&amp;').replace(/[<>{}@`\\]/g, (c) => SIGNS[c]);

/** Every place `from` is typed in the markup, with what to put there; `splice` gives the smallest change; `display`: names of shown labels. */
export const locateMarkup = (source, from, to, splice, display) => {
  const want = squash(from);
  const hits = [];
  const text = (start, end) => {
    const run = source.slice(start, end);
    if (squash(run) !== want) return;
    const body = run.trim();
    const at = start + run.indexOf(body);
    const sp = splice(body, to);
    hits.push({ start: at + sp.start, end: at + sp.end, with: safe(sp.text), use: null });
  };
  let last = 0;
  for (const m of source.matchAll(TAG)) {
    text(last, m.index);
    last = m.index + m[0].length;
    if (m[0].startsWith('<!--') || m[1]) continue;
    for (const a of m[0].matchAll(/\s([\w-]+)=("|')([\s\S]*?)\2/g)) {
      if (squash(a[3]) !== want || !display.has(a[1].toLowerCase())) continue;
      const at = m.index + a.index + a[0].length - 1 - a[3].length;
      hits.push({ start: at, end: at + a[3].length, with: safe(to).replace(/"/g, '&quot;').replace(/'/g, '&#39;'), use: null });
    }
  }
  text(last, source.length);
  return hits;
};

/** The code in a markup file's script parts: [start, code] each. */
export const scriptsOf = (source) => [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/g)].map((m) => [m.index + m[0].indexOf('>') + 1, m[1]]);
