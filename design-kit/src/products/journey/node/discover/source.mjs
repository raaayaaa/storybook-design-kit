// Source helpers for discovery: list an app's files, resolve an import to a file on disk, and read which
// components a file imports and renders (JSX files, and the script + markup of single-file components).
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ts } from '../ts.mjs';

export { ts };

const EXTS = ['.tsx', '.ts', '.jsx', '.js', '.mjs', '.vue', '.svelte'];
/** Folders never read: dependencies, build output, hidden folders. One list for the whole scan. */
export const SKIP_DIRS = /^(node_modules|dist|build|out|coverage|web-build|.*-static|\..*)$/;
const isSfc = (f) => /\.(vue|svelte)$/.test(f);

/**
 * Every file under a folder. Links (symlinks) are skipped, so a broken link never stops the scan and a link back up the
 * folders never loops; a folder that can't be read is left out and named in `unreadable`.
 */
export const walkFiles = (dir, unreadable = []) => {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    if (existsSync(dir)) unreadable.push({ dir, e });
    return [];
  }
  return entries.flatMap((d) =>
    d.isSymbolicLink() ? [] : d.isDirectory() ? (SKIP_DIRS.test(d.name) ? [] : walkFiles(join(dir, d.name), unreadable)) : [join(dir, d.name)]
  );
};

/** Every source file under a folder (hidden files, build folders and links skipped). */
export const listFiles = (dir) => walkFiles(dir).filter((p) => EXTS.some((e) => p.endsWith(e)) && !basename(p).startsWith('.'));

export const parse = (file, code = readFileSync(file, 'utf8')) =>
  ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

const fileAt = (base) =>
  [base, ...EXTS.map((e) => base + e), ...EXTS.map((e) => join(base, `index${e}`))].find(
    (p) => existsSync(p) && statSync(p).isFile()
  );
const text = (e) => (e && ts.isStringLiteralLike(e) ? e.text : undefined);
const props = (o) => Object.fromEntries(o.properties.filter(ts.isPropertyAssignment).map((p) => [p.name.getText().replace(/^['"]|['"]$/g, ''), p.initializer]));
const relPathOf = (e) => {
  if (!e) return undefined;
  const lit = text(e);
  if (lit) return lit;
  if (ts.isCallExpression(e) && e.expression.getText() === 'fileURLToPath') {
    const u = e.arguments[0];
    const made = u && (ts.isCallExpression(u) || ts.isNewExpression(u)) && u.expression.getText() === 'URL' ? u.arguments?.[0] : undefined;
    return made && ts.isStringLiteralLike(made) ? made.text : undefined;
  }
  if (ts.isCallExpression(e) && /(^|\.)(resolve)$/.test(e.expression.getText())) {
    const last = [...e.arguments].reverse().find((a) => ts.isStringLiteralLike(a));
    return last ? last.text : undefined;
  }
  return undefined;
};
const aliasFrom = (key, value, appDir) => {
  const k = key.endsWith('/*') || key.endsWith('*') ? key.replace(/\*$/, '*') : `${key}/*`;
  const v = value.endsWith('/*') || value.endsWith('*') ? value.replace(/\*$/, '*') : `${value}/*`;
  return [{ key, targets: [resolve(appDir, value)] }, { key: k, targets: [resolve(appDir, v)] }];
};
const bundlerAliases = (appDir) => {
  const out = [];
  const files = ['vite.config.ts', 'vite.config.js', 'vite.config.mjs', 'webpack.config.ts', 'webpack.config.js', 'webpack.config.mjs']
    .map((f) => join(appDir, f)).filter(existsSync);
  for (const file of files) {
    const walk = (n) => {
      if (ts.isPropertyAssignment(n) && n.name.getText() === 'alias') {
        if (ts.isObjectLiteralExpression(n.initializer))
          for (const [k, v] of Object.entries(props(n.initializer))) {
            const target = relPathOf(v) ?? (ts.isArrayLiteralExpression(v) ? relPathOf(v.elements[0]) : undefined);
            if (target?.startsWith('.')) out.push(...aliasFrom(k, target, appDir));
          }
        if (ts.isArrayLiteralExpression(n.initializer))
          for (const e of n.initializer.elements) {
            if (!ts.isObjectLiteralExpression(e)) continue;
            const p = props(e);
            const key = text(p.find) ?? text(p.alias);
            const value = relPathOf(p.replacement) ?? relPathOf(p.use) ?? relPathOf(p.path);
            if (key && value?.startsWith('.')) out.push(...aliasFrom(key, value, appDir));
          }
      }
      ts.forEachChild(n, walk);
    };
    walk(parse(file));
  }
  return out;
};

// Import aliases an app declares: its tsconfig "paths" (a relative "extends" followed) and package.json "imports".
const aliasCache = new Map();
/** Forgets the aliases read so far: each scan reads the project's config files again (they may have changed). */
export const forgetAliases = () => aliasCache.clear();
export const aliasesOf = (appDir, extra = []) => {
  if (aliasCache.has(appDir)) return [...aliasCache.get(appDir), ...extra];
  const out = [];
  for (let cfg = join(appDir, 'tsconfig.json'), n = 0; cfg && existsSync(cfg) && n < 4; n++) {
    const json = ts.readConfigFile(cfg, ts.sys.readFile).config ?? {};
    const base = resolve(dirname(cfg), json.compilerOptions?.baseUrl ?? '.');
    for (const [k, v] of Object.entries(json.compilerOptions?.paths ?? {})) out.push({ key: k, targets: v.map((t) => resolve(base, t)) });
    cfg = typeof json.extends === 'string' && json.extends.startsWith('.') ? resolve(dirname(cfg), json.extends) : undefined;
  }
  const pkg = JSON.parse(readFileSync(join(appDir, 'package.json'), 'utf8'));
  for (const [k, v] of Object.entries(pkg.imports ?? {})) if (typeof v === 'string') out.push({ key: k, targets: [resolve(appDir, v)] });
  out.push(...bundlerAliases(appDir));
  aliasCache.set(appDir, out);
  return [...out, ...extra];
};

/** The file an import points to, or undefined (a package, or an alias the app does not declare). */
export const resolveSpec = (fromFile, spec, aliases) => {
  if (spec.startsWith('.')) return fileAt(resolve(dirname(fromFile), spec));
  for (const { key, targets } of aliases) {
    const star = key.endsWith('*');
    const prefix = star ? key.slice(0, -1) : key;
    if (star ? !spec.startsWith(prefix) : spec !== key) continue;
    for (const t of targets) {
      const hit = fileAt(star ? t.replace('*', spec.slice(prefix.length)) : t);
      if (hit) return hit;
    }
  }
  return workspaceFile(fromFile, spec);
};

// A workspace package (a monorepo's own, linked into node_modules): its source file for the import. Libraries from the
// registry are never followed (their real path stays inside node_modules).
const workspaceFile = (fromFile, spec) => {
  const parts = spec.split('/');
  const name = spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
  const sub = parts.slice(spec.startsWith('@') ? 2 : 1).join('/');
  if (!name) return undefined;
  for (let dir = dirname(fromFile); ; dir = dirname(dir)) {
    const link = join(dir, 'node_modules', name);
    if (existsSync(link)) {
      let real;
      try {
        real = realpathSync(link);
      } catch {
        return undefined;
      }
      if (real.split(/[\\/]/).includes('node_modules')) return undefined;
      let pkg = {};
      try {
        pkg = JSON.parse(readFileSync(join(real, 'package.json'), 'utf8'));
      } catch {
        // no package file: its folder as is
      }
      const exp = pkg.exports && typeof pkg.exports === 'object' ? pkg.exports[sub ? `./${sub}` : '.'] : undefined;
      // conditions can nest ({ import: { development: …, default: … } }): down to the first file name
      const pick = (e, depth = 0) => (typeof e === 'string' ? e : e && typeof e === 'object' && depth < 4 ? pick(e.source ?? e['react-native'] ?? e.import ?? e.default, depth + 1) : undefined);
      const entry = pick(exp) ?? (sub ? sub : (pkg.source ?? pkg['react-native'] ?? pkg.module ?? pkg.main ?? 'index'));
      // an entry in a build folder: the package's own source when it has one (src/<sub>, src/index)
      const built = typeof entry === 'string' && /^(\.\/)?(dist|build|lib|out)\//.test(entry);
      return (built && fileAt(resolve(real, 'src', sub || 'index'))) || fileAt(resolve(real, typeof entry === 'string' ? entry : 'index'));
    }
    if (dirname(dir) === dir) return undefined;
  }
};

/** Where a name is really declared: through a barrel's `export { X } from './x'` and `export * from './y'` (a few steps). */
export const declaringFile = (file, name, aliases, depth = 0) => {
  if (!file || depth > 4) return undefined;
  let code;
  try {
    code = readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
  if (declares(file, name) || new RegExp(`export\\s+default\\s+(function|class)\\s+${escape(name)}\\b`).test(code)) return file;
  for (const m of code.matchAll(/export\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
    const names = (m[1] ?? '').split(',').map((x) => x.trim().split(/\s+as\s+/));
    const hit = names.find((n) => (n[1] ?? n[0]) === name);
    if (hit) return declaringFile(resolveSpec(file, m[2] ?? '', aliases), hit[0] === 'default' ? name : (hit[0] ?? name), aliases, depth + 1);
  }
  for (const m of code.matchAll(/export\s*\*\s*from\s*['"]([^'"]+)['"]/g)) {
    const f = declaringFile(resolveSpec(file, m[1] ?? '', aliases), name, aliases, depth + 1);
    if (f) return f;
  }
  return undefined;
};

/** The code of a file as script: a single-file component's <script> blocks, else the whole file. */
const scriptOf = (file, code) =>
  isSfc(file) ? [...code.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n') : code;

/** Local name -> import specifier, for every import in a file. */
export const importsOf = (file) => {
  const out = new Map();
  for (const s of parse(file, scriptOf(file, readFileSync(file, 'utf8'))).statements) {
    if (!ts.isImportDeclaration(s) || !s.importClause || !ts.isStringLiteral(s.moduleSpecifier)) continue;
    const spec = s.moduleSpecifier.text;
    if (s.importClause.name) out.set(s.importClause.name.text, spec);
    const nb = s.importClause.namedBindings;
    if (nb && ts.isNamedImports(nb)) for (const e of nb.elements) out.set(e.name.text, spec);
    if (nb && ts.isNamespaceImport(nb)) out.set(nb.name.text, spec);
  }
  return out;
};

const pascal = (kebab) => kebab.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());

// Shown on top of the page, not the page itself: opened by a setting (open, isOpen, visible). A screen shown under a
// condition ({loading ? <Spinner/> : <Page/>}) is still a screen: apps swap screens that way.
const shownOnTop = (el) => el.attributes?.properties.some((a) => ts.isJsxAttribute(a) && /^(open|isOpen|visible)$/.test(a.name.getText()));

/** The component names a file renders (first part of "A.B"), in order; only inside `local` when it is given.
 * screensOnly: leave out what is shown on top of the page (a dialog, a sheet). */
export const renderedIn = (file, local, screensOnly = false) => {
  const code = readFileSync(file, 'utf8');
  if (isSfc(file)) {
    const markup = code.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/g, '');
    const tags = [...markup.matchAll(/<([A-Z]\w*|[a-z]+(?:-[a-z]+)+)[\s/>.]/g)].map((m) => pascal(m[1]));
    return [...new Set(tags)];
  }
  let root = parse(file, code);
  if (local) {
    const decl = (n) => (ts.isFunctionDeclaration(n) || ts.isVariableDeclaration(n) || ts.isClassDeclaration(n)) && n.name?.getText() === local;
    const find = (n) => (decl(n) ? n : ts.forEachChild(n, find));
    root = find(root) ?? root;
  }
  const out = new Set();
  const walk = (n) => {
    if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
      const first = n.tagName.getText().split('.')[0];
      if (/^[A-Z]/.test(first) && !(screensOnly && shownOnTop(n))) out.add(first);
    }
    ts.forEachChild(n, walk);
  };
  walk(root);
  return [...out];
};

/** True when a file declares `name` itself (a function, class or const). */
// a name is matched as written: a $ or another pattern character in it never changes the search
const escape = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const declares = (file, name) => new RegExp(`(^|[^\\w$])(function|class|const|let|var|enum)\\s+${escape(name)}(?![\\w$])`).test(readFileSync(file, 'utf8'));

/** The innermost components a file renders (tags with no element inside them), for a story with no meta component. */
export const innermostRendered = (file) => {
  const out = new Set();
  const walk = (n) => {
    const leaf = ts.isJsxSelfClosingElement(n) || (ts.isJsxElement(n) && !n.children.some((c) => ts.isJsxElement(c) || ts.isJsxSelfClosingElement(c)));
    const tag = ts.isJsxSelfClosingElement(n) ? n.tagName : ts.isJsxElement(n) ? n.openingElement.tagName : undefined;
    if (leaf && /^[A-Z]/.test(tag.getText())) out.add(tag.getText().split('.')[0]);
    ts.forEachChild(n, walk);
  };
  walk(parse(file));
  return [...out];
};

/** A lazily loaded component, `const X = lazy(() => import('./x'))` (any wrapper call, `.then(m => ({ default: m.X }))`
 * picks a named export): { spec, name } of the file it loads and the export it shows, or undefined. */
export const lazyImportOf = (file, local) => {
  let sf;
  try {
    sf = parse(file);
  } catch {
    return undefined;
  }
  let found;
  const inDecl = (n) => {
    if (found) return;
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0])) {
      found = { spec: n.arguments[0].text, name: 'default' };
      // import('./x').then((m) => ({ default: m.X })) or .then((m) => m.X)
      const then = n.parent && ts.isPropertyAccessExpression(n.parent) && n.parent.name.text === 'then' ? n.parent.parent : undefined;
      const fn = then && ts.isCallExpression(then) ? then.arguments[0] : undefined;
      const param = fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) && fn.parameters[0] && ts.isIdentifier(fn.parameters[0].name) ? fn.parameters[0].name.text : undefined;
      const pick = (x) => {
        if (!found || found.name !== 'default' || !param) return;
        if (ts.isPropertyAccessExpression(x) && ts.isIdentifier(x.expression) && x.expression.text === param) found.name = x.name.text;
        else ts.forEachChild(x, pick);
      };
      if (fn) pick(fn.body);
      return;
    }
    ts.forEachChild(n, inDecl);
  };
  const visit = (n) => {
    if (found) return;
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === local && n.initializer) return inDecl(n.initializer);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return found;
};
