// Text edits (Node only): change one text a person reads on the screen, where it is typed in the code. Only string
// literals and JSX text count (the TypeScript compiler reads the file). Exactly one place must hold the old text, and it
// must be shown text, not a setting (a variant, an id, a link). Looked for in the story file and in the screen's own
// component file. When it can't be changed, the answer says where the text comes from.
import { readdirSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { tsApi } from './csf.mjs';
import { locateMarkup, MARKUP, scriptsOf } from './markup.mjs';

// names whose string is text a person reads
const DISPLAY = new Set(['label', 'title', 'text', 'children', 'description', 'placeholder', 'aria-label', 'arialabel', 'alt', 'hint', 'subtitle', 'heading', 'header', 'message', 'caption', 'body', 'eyebrow', 'unit', 'centertext', 'action', 'cta', 'name', 'summary', 'content']);
// a string given to a component as a JSX prop is shown text, unless its name is one of these settings
const NON_DISPLAY = new Set(['variant', 'size', 'tone', 'icontone', 'to', 'href', 'id', 'key', 'classname', 'style', 'testid', 'type', 'name', 'value', 'icon', 'role', 'target', 'rel', 'src', 'srcset', 'htmlfor', 'for', 'color', 'align', 'direction', 'position', 'as', 'lang', 'dir', 'autocomplete', 'inputmode', 'pattern', 'accept', 'method', 'action', 'ref', 'kind', 'status', 'mode', 'layout']);
const isSetting = (name) => {
  const n = name.toLowerCase();
  if (n.startsWith('data-')) return true;
  if (n.startsWith('aria-')) return n !== 'aria-label' && n !== 'aria-description' && n !== 'aria-placeholder';
  return NON_DISPLAY.has(n);
};
const LISTS = new Set(['lines', 'items', 'paragraphs', 'labels', 'texts', 'steps', 'bullets']);
const squash = (s) => s.replace(/\s+/g, ' ').trim();
export const LOCK_VALUE_PART = 'Part of this text is a value from the code. Change only the words around it.';

const wordsOf = (s) => Array.from(s.matchAll(/\S+/g), (m) => ({ text: m[0], start: m.index ?? 0, end: (m.index ?? 0) + m[0].length }));
/** The smallest change to a JSX text body that gives `to`: only the changed words; the file's own line breaks stay. */
export const spliceWords = (body, to) => {
  const o = wordsOf(body);
  const n = to.split(/\s+/).filter(Boolean);
  let p = 0;
  while (p < o.length && p < n.length && o[p]?.text === n[p]) p++;
  let q = 0;
  while (q < o.length - p && q < n.length - p && o[o.length - 1 - q]?.text === n[n.length - 1 - q]) q++;
  const mo = o.slice(p, o.length - q);
  const mn = n.slice(p, n.length - q);
  const first = mo[0];
  const last = mo[mo.length - 1];
  if (!first || !last) {
    if (!mn.length) return { start: 0, end: 0, text: '' };
    const prev = o[p - 1];
    if (prev) return { start: prev.end, end: prev.end, text: ` ${mn.join(' ')}` };
    const at = o[0]?.start ?? 0;
    return { start: at, end: at, text: `${mn.join(' ')} ` };
  }
  if (!mn.length) {
    const prev = o[p - 1];
    if (prev) return { start: prev.end, end: last.end, text: '' };
    return { start: first.start, end: o[p + mo.length]?.start ?? last.end, text: '' };
  }
  // the old gaps between the replaced words stay (a line break stays a line break)
  const text = mn.map((w, i) => (i < mn.length - 1 ? w + (i < mo.length - 1 ? body.slice(mo[i]?.end, mo[i + 1]?.start) : ' ') : w)).join('');
  return { start: first.start, end: last.end, text };
};

// the typed parts of a template with values (`Hi ${name}`) inside `shown`, as [start, end] each
const fitTemplate = (parts, shown) => {
  const letters = parts.join('').replace(/[^\p{L}\p{N}]/gu, '').length;
  if (letters < 3 || shown.length < parts.join('').length) return null;
  const first = parts[0] ?? '';
  const last = parts[parts.length - 1] ?? '';
  if (!shown.startsWith(first)) return null;
  const out = [[0, first.length]];
  let cursor = first.length;
  const tailAt = shown.length - last.length;
  for (let k = 1; k < parts.length - 1; k++) {
    const p = parts[k] ?? '';
    const at = shown.indexOf(p, cursor);
    if (at < 0 || at + p.length > tailAt) return null;
    out.push([at, at + p.length]);
    cursor = at + p.length;
  }
  if (tailAt < cursor || !shown.endsWith(last)) return null;
  out.push([tailAt, shown.length]);
  return out;
};

/** Every place `from` is typed in the source (a string or JSX text), with what to put there instead. */
export const locateText = (source, from, to) => {
  const ts = tsApi();
  const sf = ts.createSourceFile('file.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const hits = [];
  // a story file's own objects: its default export (or the variable it names), its exported stories, and the object given
  // to meta() / meta.story() (Storybook's newer format). In them only `args` holds text the screen shows.
  const unwrapped = (n) => {
    let x = n;
    while (x.parent && (ts.isParenthesizedExpression(x.parent) || ts.isAsExpression(x.parent) || (ts.isSatisfiesExpression?.(x.parent) ?? false))) x = x.parent;
    return x;
  };
  const defaultName = sf.statements.find((st) => ts.isExportAssignment(st) && !st.isExportEquals)?.expression;
  const isCsf = !!defaultName && (ts.isObjectLiteralExpression(unwrappedInner(defaultName)) || ts.isIdentifier(defaultName) || ts.isCallExpression(defaultName));
  function unwrappedInner(e) {
    let x = e;
    while (ts.isParenthesizedExpression(x) || ts.isAsExpression(x) || (ts.isSatisfiesExpression?.(x) ?? false)) x = x.expression;
    return x;
  }
  const isStoryObject = (obj) => {
    const at = unwrapped(obj);
    const up = at.parent;
    if (!up) return false;
    if (ts.isExportAssignment(up)) return true;
    if (ts.isCallExpression(up) && up.arguments[0] === at && ts.isPropertyAccessExpression(up.expression) && /^(story|meta|extend)$/.test(up.expression.name.text)) return true;
    if (ts.isVariableDeclaration(up) && up.initializer === at && ts.isIdentifier(up.name)) {
      if (defaultName && ts.isIdentifier(defaultName) && defaultName.text === up.name.text) return true;
      const exported = up.parent?.parent && ts.isVariableStatement(up.parent.parent) && up.parent.parent.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
      return !!exported && isCsf;
    }
    return false;
  };
  // the setting a property of a story's own object is (title, name, argTypes ...); null: not in one, or under args
  const storySetting = (prop) => {
    let key = prop;
    for (let obj = prop.parent; obj && ts.isObjectLiteralExpression(obj); ) {
      if (isStoryObject(obj)) {
        const name = key.name.getText(sf).replace(/^['"]|['"]$/g, '');
        return name === 'args' ? null : name;
      }
      const holder = unwrapped(obj).parent;
      if (!holder || !ts.isPropertyAssignment(holder)) return null;
      key = holder;
      obj = holder.parent;
    }
    return null;
  };
  // where a string sits: null when it is shown text, else the setting it is used as
  const placeOf = (node) => {
    let at = node;
    let up = at.parent;
    // a text picked by a condition ({a ? 'x' : 'y'}, {a && 'x'}, {a ?? 'x'}) is shown as it is
    const through = (u, child) =>
      ts.isParenthesizedExpression(u) ||
      ts.isAsExpression(u) ||
      ts.isNonNullExpression(u) ||
      (ts.isConditionalExpression(u) && u.condition !== child) ||
      (ts.isBinaryExpression(u) &&
        [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(u.operatorToken.kind) &&
        (u.right === child || u.operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken));
    while (up && through(up, at)) {
      at = up;
      up = up.parent;
    }
    if (up && ts.isJsxExpression(up)) {
      at = up;
      up = up.parent;
    }
    if (!up) return 'a value';
    if (ts.isJsxElement(up) || ts.isJsxFragment(up)) return null;
    const named = (name) => (DISPLAY.has(name.toLowerCase()) ? null : name);
    if (ts.isJsxAttribute(up)) return isSetting(up.name.getText(sf)) ? up.name.getText(sf) : null;
    // a word in a list given to a component ('lines', 'items'): shown text, like a label
    if (ts.isArrayLiteralExpression(up)) {
      const holder = up.parent && ts.isJsxExpression(up.parent) ? up.parent.parent : up.parent;
      if (holder && ts.isJsxAttribute(holder) && LISTS.has(holder.name.getText(sf).toLowerCase())) return null;
      return 'a value';
    }
    if (ts.isPropertyAssignment(up)) {
      if (up.initializer !== at) return 'a key';
      const setting = storySetting(up);
      return setting ? `the story's ${setting}` : named(up.name.getText(sf).replace(/^['"]|['"]$/g, ''));
    }
    if (ts.isBinaryExpression(up) || ts.isCaseClause(up)) return 'a comparison';
    return 'a value';
  };
  const want = squash(from);
  // a template that is markup: Lit's html`...`, Angular's template: `...`
  const isMarkup = (node) => {
    const up = node.parent;
    if (!up || !(ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node))) return false;
    return (ts.isTaggedTemplateExpression(up) && /^(html|svg)$/.test(up.tag.getText(sf))) || (ts.isPropertyAssignment(up) && up.name.getText(sf) === 'template');
  };
  const visit = (node) => {
    const parent = node.parent;
    if (isMarkup(node)) {
      const start = node.getStart(sf) + 1;
      let body = source.slice(start, node.getEnd() - 1);
      // values from the code are no text: out of the way at the same length
      const values = node.templateSpans ?? [];
      for (const v of values) body = body.slice(0, v.expression.getStart(sf) - start) + '\u0001'.repeat(v.expression.getEnd() - v.expression.getStart(sf)) + body.slice(v.expression.getEnd() - start);
      for (const h of locateMarkup(body, from, to, spliceWords, DISPLAY)) hits.push({ ...h, start: h.start + start, end: h.end + start });
      for (const v of values) visit(v.expression);
      return;
    }
    const inModuleSpecifier = parent && (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent) || ts.isExternalModuleReference(parent));
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && !inModuleSpecifier) {
      if (node.text === from) {
        const inAttr = parent && ts.isJsxAttribute(parent);
        const quote = source[node.getStart(sf)];
        let next;
        if (inAttr) next = /["]/.test(to) ? `{${JSON.stringify(to)}}` : `"${to}"`;
        else if (ts.isNoSubstitutionTemplateLiteral(node)) next = `\`${to.replace(/[\\`]|\$\{/g, (m) => `\\${m}`)}\``;
        else if (quote === "'") next = `'${to.replace(/[\\']/g, (m) => `\\${m}`)}'`;
        else next = JSON.stringify(to);
        hits.push({ start: node.getStart(sf), end: node.getEnd(), with: next, use: placeOf(node) });
      }
    } else if (ts.isTemplateExpression(node) && !inModuleSpecifier) {
      // a template with values: the typed parts can change, the values cannot
      const pieces = [node.head, ...node.templateSpans.map((sp) => sp.literal)];
      const parts = pieces.map((p) => p.text);
      // a part with escapes (\n, \u...) is left alone: its text in the file is not what the page shows
      const at = pieces.every((p) => p.rawText === p.text) ? fitTemplate(parts, want) : null;
      if (at) {
        const use = placeOf(node);
        let i = 0;
        while (i < want.length && i < to.length && want[i] === to[i]) i++;
        let k = 0;
        while (k < want.length - i && k < to.length - i && want[want.length - 1 - k] === to[to.length - 1 - k]) k++;
        const j = want.length - k;
        const added = to.slice(i, to.length - k);
        const home = at.findIndex(([a, b]) => i >= a && j <= b);
        const piece = pieces[home];
        const range = at[home];
        if (!piece || !range) hits.push({ start: 0, end: 0, with: '', use, blocked: LOCK_VALUE_PART });
        else {
          // the typed part's own text starts after the backtick (head) or the closing brace (the others)
          const textStart = piece.getStart(sf) + 1;
          const esc = added.replace(/[\\`]|\$\{/g, (m) => `\\${m}`);
          hits.push({ start: textStart + (i - range[0]), end: textStart + (j - range[0]), with: esc, use });
        }
      }
    } else if (ts.isJsxText(node)) {
      if (squash(node.text) === want) {
        const raw = node.getText(sf);
        const lead = raw.length - raw.trimStart().length;
        const body = raw.trim();
        const at = node.getStart(sf) + lead;
        if (/[{}<>&]/.test(to)) hits.push({ start: at, end: at + body.length, with: `{${JSON.stringify(to)}}`, use: null });
        else {
          const sp = spliceWords(body, to);
          hits.push({ start: at + sp.start, end: at + sp.end, with: sp.text, use: null });
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return hits;
};

/** The same for any file: in markup the texts between tags, and the script parts as code. */
const locateIn = (file, source, from, to) =>
  MARKUP.test(file)
    ? [...locateMarkup(source, from, to, spliceWords, DISPLAY), ...scriptsOf(source).flatMap(([at, code]) => locateText(code, from, to).map((h) => ({ ...h, start: h.start + at, end: h.end + at })))]
    : locateText(source, from, to);

const EXTS = ['.tsx', '.ts', '.jsx', '.js', '.mjs'];
/** The screen's own component file: what the story file's `component:` names, when it is imported from a relative path. */
export const componentPathOf = (storySource, storyFile) => {
  const ts = tsApi();
  const sf = ts.createSourceFile('story.tsx', storySource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let name;
  const find = (node) => {
    if (!name && ts.isPropertyAssignment(node) && node.name.getText(sf) === 'component' && ts.isIdentifier(node.initializer)) name = node.initializer.text;
    ts.forEachChild(node, find);
  };
  find(sf);
  if (!name) return null;
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue;
    const c = st.importClause;
    const has = c && (c.name?.text === name || (c.namedBindings && ts.isNamedImports(c.namedBindings) && c.namedBindings.elements.some((e) => e.name.text === name)));
    if (!has) continue;
    const spec = st.moduleSpecifier.text;
    if (!spec.startsWith('.')) return null;
    const base = resolve(dirname(storyFile), spec);
    return extname(base) ? [base] : [...EXTS.map((e) => base + e), ...EXTS.map((e) => join(base, `index${e}`))];
  }
  return null;
};

/** The files a story draws by a tag name (Lit: component: 'app-home', import './home'): the tag, and the files it imports for their effect. */
export const elementPathsOf = (storySource, storyFile) => {
  const ts = tsApi();
  const sf = ts.createSourceFile('story.tsx', storySource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let tag = '';
  const find = (node) => {
    if (!tag && ts.isPropertyAssignment(node) && node.name.getText(sf) === 'component' && ts.isStringLiteral(node.initializer)) tag = node.initializer.text;
    ts.forEachChild(node, find);
  };
  find(sf);
  const specs = sf.statements.filter((st) => ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier) && st.moduleSpecifier.text.startsWith('.')).map((st) => resolve(dirname(storyFile), st.moduleSpecifier.text));
  return { tag, paths: tag ? specs.flatMap((base) => (extname(base) ? [base, `${base.slice(0, -extname(base).length)}.ts`] : EXTS.map((e) => base + e))) : [] };
};

const SKIP = /^(\..*|node_modules|dist|build|storybook-static|coverage)$/;
const LOOK = /\.(?:[cm]?[jt]sx?|json|vue|svelte|html)$/;
/** The project's code and content files, the first `max`. */
export const codeFiles = (root, max = 20000) => {
  const out = [];
  const walk = (dir) => {
    let list = [];
    try {
      list = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of list) {
      if (out.length >= max) return;
      if (e.isSymbolicLink()) continue;
      const p = join(dir, e.name);
      if (e.isDirectory()) {
        if (!SKIP.test(e.name)) walk(p);
      } else if (LOOK.test(e.name)) out.push(p);
    }
  };
  walk(root);
  return out;
};
/** Where else in the project a text is typed (first few files), to say where it comes from. */
export const whereTyped = (root, from, readText, files = codeFiles(root)) => {
  const found = [];
  for (const p of files) {
    if (readText(p)?.includes(from)) found.push(relative(root, p).split(sep).join('/'));
    if (found.length >= 3) break;
  }
  return found;
};

const TRANSLATION = /(^|[/\\])(locales?|i18n|translations?|lang|messages|copy)([/\\]|$)|\.(json)$/i;
/** A few words on why a text can't be changed here, naming where it comes from when that can be found. */
export const whyNot = (where, storyFile) => {
  const others = where.filter((f) => f !== storyFile);
  if (!others.length) return 'Made by the code';
  const f = others[0];
  if (TRANSLATION.test(f)) return `Typed in a translation or content file: ${f}`;
  return `Typed in ${f}, outside this screen`;
};

/**
 * Where one text change goes: { ok, file, text } with the file's new text, or { ok: false, error }.
 * `files`: the story file and the screen's component file, as [path, source] (missing ones left out).
 */
export const placeText = (files, from, to, elsewhere) => {
  if (!from.trim()) return { ok: false, error: 'There is no text to change.' };
  if (/[\r\n]/.test(to)) return { ok: false, error: 'The new text has to stay on one line.' };
  // a story's own title or name with the same words is not a place the screen shows them: left out when another place is
  const found = files.flatMap(([file, source]) => locateIn(file, source, from, to).map((h) => ({ file, source, h })));
  const shown = found.filter((x) => !x.h.use?.startsWith("the story's "));
  const all = shown.length ? shown : found;
  if (all.length > 1) return { ok: false, error: `Typed in ${all.length} places` };
  if (!all.length) return { ok: false, error: elsewhere() };
  const [{ file, source, h }] = all;
  if (h.blocked) return { ok: false, error: h.blocked };
  if (h.use !== null) return { ok: false, error: `Also used as ${h.use.startsWith('a ') ? h.use : `a setting (${h.use})`} in the code` };
  return { ok: true, file, text: source.slice(0, h.start) + h.with + source.slice(h.end) };
};
