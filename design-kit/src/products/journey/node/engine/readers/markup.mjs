// Tolerant markup scan for single-file components. No HTML parser: tags, quoted attributes, and `{...}` so a
// `>` inside an handler does not end the tag. Used by vue.mjs and svelte.mjs.
const lineAt = (code, i) => code.slice(0, i).split('\n').length;

/** @returns {{ tag: string, attrs: string, line: number, text: string }[]} */
export const tags = (code) => {
  const out = [];
  for (let i = 0; i < code.length; i++) {
    if (code[i] !== '<' || code[i + 1] === '/' || code[i + 1] === '!') continue;
    const name = /^([A-Za-z][\w:-]*)/.exec(code.slice(i + 1));
    if (!name) continue;
    let j = i + 1 + name[1].length;
    let quote = '';
    let braces = 0;
    for (; j < code.length; j++) {
      const c = code[j];
      if (quote) { if (c === quote && code[j - 1] !== '\\') quote = ''; continue; }
      if (c === '"' || c === "'") { quote = c; continue; }
      if (c === '{') braces++;
      else if (c === '}') braces = Math.max(0, braces - 1);
      else if (c === '>' && braces === 0) break;
    }
    const attrs = code.slice(i + 1 + name[1].length, j);
    const self = code[j - 1] === '/';
    let text = '';
    const close = j + 1;
    if (!self) {
      let depth = 1;
      let k = close;
      const openRe = new RegExp(`<${name[1]}\\b`, 'g');
      const closeRe = new RegExp(`</${name[1]}\\s*>`, 'g');
      while (depth && k < code.length) {
        openRe.lastIndex = closeRe.lastIndex = k;
        const o = openRe.exec(code);
        const c = closeRe.exec(code);
        if (!c) break;
        if (o && o.index < c.index) { depth++; k = o.index + o[0].length; }
        else { depth--; if (depth === 0) text = code.slice(close, c.index); k = c.index + c[0].length; }
      }
    }
    out.push({ tag: name[1], attrs, line: lineAt(code, i), text: words(text) });
    i = j;
  }
  return out;
};

// Visible text: drop nested tags and bindings (`{{ x }}`, `{x}`). A row of `{{ plant.name }}` has no words.
const words = (s) => s.replace(/<[^>]*>/g, ' ').replace(/\{\{[\s\S]*?\}\}|\{[^{}]*\}/g, ' ').replace(/\s+/g, ' ').trim();

/** First matching attribute. A `{...}` value is brace-balanced, so `() => goto('/a')` stays whole. */
export const attr = (attrs, ...names) => {
  for (const n of names) {
    const re = new RegExp(`(?:^|\\s)${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\.[\\w.-]+)?\\s*=\\s*`);
    const m = re.exec(attrs);
    if (!m) continue;
    const i = m.index + m[0].length;
    const q = attrs[i];
    if (q === '"' || q === "'") return attrs.slice(i + 1, attrs.indexOf(q, i + 1));
    if (q === '{') {
      let d = 0;
      for (let j = i; j < attrs.length; j++) {
        if (attrs[j] === '{') d++;
        else if (attrs[j] === '}' && --d === 0) return attrs.slice(i, j + 1);
      }
    }
    const bare = /[^\s]+/.exec(attrs.slice(i));
    if (bare) return bare[0];
  }
  return undefined;
};

/** `/plants/${id}` or `/plants/{plant.id}` -> `/plants/:id`. A plain literal stays a literal. */
export const pattern = (raw) => {
  let s = String(raw).trim();
  if (s.startsWith('`') && s.endsWith('`')) s = s.slice(1, -1);
  const param = (e) => ':' + ((/(\w+)\s*$/.exec(e) ?? [])[1] || 'id');
  s = s.replace(/\$\{\s*([^}]+)\s*\}/g, (_, e) => param(e)).replace(/\{\s*([^}]+)\s*\}/g, (_, e) => param(e));
  if (!s.startsWith('/')) return undefined;
  return s.split(/[?#]/)[0].replace(/\/+/g, '/');
};
