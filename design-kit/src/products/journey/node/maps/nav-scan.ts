// Journey maps from the code, Node side: finds where each screen's code sends the person next. Pure Node (no browser,
// no Storybook) and only erasable TypeScript, so the tests run it as it is. The TypeScript compiler is loaded lazily.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { matchRoute } from '../core/routes.ts';
import type { NavEdge, NavGraph, NavScreenInfo } from '../core/nav-graph.ts';

type TS = typeof import('typescript');
type Node = import('typescript').Node;
type SourceFile = import('typescript').SourceFile;

/** One place the code navigates to, before it is matched to a screen. */
export type NavTarget = { address: string; label?: string; line: number; via: string; auto?: boolean; back?: true };
/** The address of a back move (navigate(-1), router.back()): the screen the person came from. */
export const PREVIOUS = '(previous)';

let tsCache: TS | undefined;
/** The TypeScript compiler of the host project (loaded on first use). */
export const loadTs = (from: string = process.cwd()): TS => {
  if (tsCache) return tsCache;
  tsCache = createRequire(join(from, 'noop.js'))('typescript') as TS;
  return tsCache;
};

// Attributes that hold an address. A back link's own label is "Back" (the element's title is the page's).
const NAV_ATTRS = new Set(['to', 'href', 'backTo', 'backHref', 'redirectTo', 'navigateTo']);
const NAV_PROPS = new Set(['to', 'href']);
const LABEL_ATTRS = ['aria-label', 'label', 'title', 'text', 'name'];
const PRESS_ATTRS = /^(onClick|onPress|onPressIn|onPressOut|onSubmit|onSelect)$/;
const ROUTER_METHODS = new Set(['push', 'replace', 'navigate']);
const ROUTER_OWNERS = new Set(['router', 'navigation', 'history']);
const BACK_METHODS = new Set(['back', 'goBack', 'pop']);

/** navigate(-1), router.back(), navigation.goBack(), history.go(-1): a move back to the previous screen. */
const isBackCall = (ts: TS, n: import('typescript').CallExpression): boolean => {
  const c = n.expression;
  const a = n.arguments[0];
  const minusOne = !!a && ts.isPrefixUnaryExpression(a) && a.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(a.operand) && a.operand.text === '1';
  if (ts.isIdentifier(c)) return c.text === 'navigate' && minusOne;
  if (!ts.isPropertyAccessExpression(c)) return false;
  const owner = ts.isIdentifier(c.expression) ? c.expression.text : ts.isPropertyAccessExpression(c.expression) ? c.expression.name.text : '';
  if (!ROUTER_OWNERS.has(owner) && owner !== 'navigate') return false;
  return BACK_METHODS.has(c.name.text) || ((c.name.text === 'go' || c.name.text === 'navigate') && minusOne);
};

/** '/(app)/(tabs)/orders' -> '/orders'; '[id]' -> ':id'. */
export const cleanAddress = (raw: string): string | undefined => {
  let a = raw.trim();
  if (!a.startsWith('/')) return undefined;
  a = a.split(/[#?]/, 1)[0] ?? '';
  const parts = a
    .split('/')
    .filter((p) => p !== '' && !/^\(.*\)$/.test(p))
    .map((p) => p.replace(/^\[\.\.\.(\w+)\]$/, '*').replace(/^\[(\w+)\]$/, ':$1'));
  return `/${parts.join('/')}`;
};

// A string, a template ('/a/${x}' becomes '/a/:x') or an object with pathname / href, as an address.
const addressOfExpr = (ts: TS, node: Node | undefined): string | undefined => {
  if (!node) return undefined;
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))
    return addressOfExpr(ts, node.expression);
  if (ts.isStringLiteralLike(node)) return cleanAddress(node.text);
  if (ts.isTemplateExpression(node)) {
    let text = node.head.text;
    for (const span of node.templateSpans) {
      const e = span.expression;
      const name = ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) ? e.name.text : 'param';
      text += `:${name}${span.literal.text}`;
    }
    return cleanAddress(text);
  }
  if (ts.isObjectLiteralExpression(node)) {
    for (const p of node.properties) {
      if (ts.isPropertyAssignment(p) && /^(pathname|href|to)$/.test(p.name.getText()))
        return addressOfExpr(ts, p.initializer);
    }
  }
  return undefined;
};

const textOfExpr = (ts: TS, node: Node | undefined): string | undefined => {
  if (!node) return undefined;
  if (ts.isStringLiteralLike(node)) return node.text.trim() || undefined;
  if (ts.isJsxExpression(node)) return textOfExpr(ts, node.expression);
  return undefined;
};

// Words that come from data ({r.title}): shown as [r.title], so the arrow says what it is.
const dataText = (ts: TS, node: Node | undefined): string | undefined =>
  node && ts.isJsxExpression(node) && node.expression && !ts.isStringLiteralLike(node.expression)
    ? `[${node.expression.getText().replace(/\s+/g, ' ').slice(0, 30)}]`
    : undefined;

const MAX_LABEL = 40;

const attrOf = (ts: TS, attrs: import('typescript').JsxAttributes, name: string) =>
  attrs.properties.find(
    (p): p is import('typescript').JsxAttribute => ts.isJsxAttribute(p) && p.name.getText() === name
  );

// The visible words of a JSX element: a label-like attribute first, else its text children. A form speaks through its submit button.
const labelOfElement = (ts: TS, el: Node): string | undefined => {
  const opening = ts.isJsxElement(el) ? el.openingElement : ts.isJsxSelfClosingElement(el) ? el : undefined;
  if (!opening) return undefined;
  if (opening.tagName.getText() === 'form' && ts.isJsxElement(el)) {
    let submit: string | undefined;
    const find = (n: Node) => {
      if (submit) return;
      if (ts.isJsxElement(n) && n.openingElement.attributes.getText().includes('submit'))
        submit = labelOfElement(ts, n);
      ts.forEachChild(n, find);
    };
    el.children.forEach(find);
    return submit ?? 'Submit';
  }
  for (const n of LABEL_ATTRS) {
    const a = attrOf(ts, opening.attributes, n);
    if (!a?.initializer) continue;
    const t = ts.isStringLiteral(a.initializer) ? a.initializer.text.trim() : textOfExpr(ts, a.initializer);
    if (t) return t;
    const data = dataText(ts, a.initializer);
    if (data) return data;
  }
  if (ts.isJsxElement(el)) {
    const words: string[] = [];
    const collect = (n: Node) => {
      if (ts.isJsxText(n)) words.push(n.text);
      else if (ts.isJsxExpression(n)) {
        const t = textOfExpr(ts, n) ?? dataText(ts, n);
        if (t) words.push(t);
      } else if (ts.isJsxElement(n)) n.children.forEach(collect);
    };
    el.children.forEach(collect);
    const joined = words.join(' ').replace(/\s+/g, ' ').trim();
    // A long run of words is the element's whole content, not its label.
    if (joined && joined.length <= MAX_LABEL) return joined;
  }
  return undefined;
};

const enclosing = (node: Node, test: (n: Node) => boolean): Node | undefined => {
  for (let n: Node | undefined = node.parent; n; n = n.parent) if (test(n)) return n;
  return undefined;
};
const isJsxEl = (ts: TS) => (n: Node) => ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n);

// The label for a call: the element whose press attribute holds it; else the element that hands the call's function
// (`const save = () => navigate('/x')` ... `onClick={save}`) to a press attribute.
const labelOfCall = (ts: TS, sf: SourceFile, call: Node): string | undefined => {
  const attr = enclosing(call, (n) => ts.isJsxAttribute(n) && PRESS_ATTRS.test(n.name.getText()));
  if (attr) {
    const el = enclosing(attr, isJsxEl(ts));
    if (el) {
      const t = labelOfElement(ts, el);
      if (t) return t;
    }
  }
  const fn = enclosing(call, (n) => ts.isVariableDeclaration(n) && !!n.initializer);
  const name = fn && ts.isVariableDeclaration(fn) && ts.isIdentifier(fn.name) ? fn.name.text : undefined;
  if (!name) return undefined;
  let found: string | undefined;
  let formLabel: string | undefined;
  const visit = (n: Node) => {
    if (found) return;
    if (ts.isJsxAttribute(n) && n.initializer && ts.isJsxExpression(n.initializer)) {
      const e = n.initializer.expression;
      const names = (x: Node | undefined): boolean => !!x && ts.isIdentifier(x) && x.text === name;
      const callsIt =
        e && ts.isArrowFunction(e) && ts.isCallExpression(e.body) && names(e.body.expression)
          ? true
          : e && ts.isArrowFunction(e) && ts.isBlock(e.body)
            ? e.body.statements.some(
                (s) =>
                  ts.isExpressionStatement(s) && ts.isCallExpression(s.expression) && names(s.expression.expression)
              )
            : false;
      if (names(e) || callsIt) {
        const el = enclosing(n, isJsxEl(ts));
        const t = el && labelOfElement(ts, el);
        const isForm = el && /^<form\b/.test(el.getText());
        if (t && !isForm) found = t;
        else if (t) formLabel ??= t;
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return found ?? formLabel;
};

/** Every navigation target in one file's code, with the label of what triggers it. */
/** Works out an address the reader can't (a constant, an enum member, a helper's return): ../discover/paths.mjs. */
export type ResolvePath = (expr: Node, file: string) => string[];

export const scanSource = (ts: TS, code: string, fileName = 'file.tsx', resolvePath?: ResolvePath): NavTarget[] => {
  const kind = /\.(tsx|jsx)$/.test(fileName) ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, kind);
  const out: NavTarget[] = [];
  const lineOf = (n: Node) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
  const addressOf = (e: Node | undefined) => {
    const own = addressOfExpr(ts, e);
    if (own || !e || !resolvePath) return own;
    const found = resolvePath(e, fileName)[0];
    return found ? cleanAddress(found) : undefined;
  };
  const visit = (n: Node) => {
    if (ts.isJsxAttribute(n) && NAV_ATTRS.has(n.name.getText()) && n.initializer) {
      const value = ts.isStringLiteral(n.initializer)
        ? n.initializer
        : ts.isJsxExpression(n.initializer)
          ? n.initializer.expression
          : undefined;
      const address = addressOf(value);
      if (address) {
        const el = enclosing(n, isJsxEl(ts));
        out.push({
          address,
          label: /^back/i.test(n.name.getText()) ? 'Back' : el ? labelOfElement(ts, el) : undefined,
          line: lineOf(n),
          via: `${n.name.getText()}=`
        });
      }
    } else if (ts.isPropertyAssignment(n) && NAV_PROPS.has(n.name.getText()) && !ts.isJsxAttribute(n.parent)) {
      // A table of tabs or links: { label: 'Home', to: '/' }.
      const address = ts.isStringLiteralLike(n.initializer) ? cleanAddress(n.initializer.text) : undefined;
      if (address && ts.isObjectLiteralExpression(n.parent)) {
        const sibling = n.parent.properties.find(
          (p) => ts.isPropertyAssignment(p) && /^(label|title|name|text)$/.test(p.name.getText())
        );
        const spread = enclosing(n, (p) => ts.isJsxSpreadAttribute(p));
        const owner = spread && enclosing(spread, isJsxEl(ts));
        const label =
          sibling && ts.isPropertyAssignment(sibling)
            ? textOfExpr(ts, sibling.initializer)
            : owner
              ? labelOfElement(ts, owner)
              : undefined;
        out.push({ address, label, line: lineOf(n), via: `${n.name.getText()}:` });
      }
    } else if (ts.isCallExpression(n) && isBackCall(ts, n)) {
      // a back move pressed by a button (a back the app makes by itself is not a way the person goes)
      if (enclosing(n, (x) => ts.isJsxAttribute(x) && PRESS_ATTRS.test(x.name.getText())))
        out.push({ address: PREVIOUS, label: labelOfCall(ts, sf, n), line: lineOf(n), via: `${n.expression.getText()}()`, back: true });
    } else if (ts.isCallExpression(n)) {
      const c = n.expression;
      const direct = ts.isIdentifier(c) && c.text === 'navigate';
      const owned =
        ts.isPropertyAccessExpression(c) &&
        ROUTER_METHODS.has(c.name.text) &&
        (ts.isIdentifier(c.expression)
          ? ROUTER_OWNERS.has(c.expression.text)
          : ts.isPropertyAccessExpression(c.expression) && ROUTER_OWNERS.has(c.expression.name.text));
      if (direct || owned) {
        const address = addressOf(n.arguments[0]);
        if (address) {
          // Not fired by a button: a call inside an effect, a timer or a promise happens by itself.
          const pressed = !!enclosing(n, (x) => ts.isJsxAttribute(x) && PRESS_ATTRS.test(x.name.getText()));
          const byItself =
            !pressed &&
            !!enclosing(n, (x) => {
              if (!ts.isCallExpression(x) || x === n) return false;
              const f = x.expression;
              const name = ts.isIdentifier(f) ? f.text : ts.isPropertyAccessExpression(f) ? f.name.text : '';
              return /^(useEffect|useLayoutEffect|setTimeout|setInterval)$/.test(name);
            });
          out.push({
            address,
            label: labelOfCall(ts, sf, n),
            line: lineOf(n),
            via: `${direct ? 'navigate' : c.getText()}()`,
            ...(byItself ? { auto: true } : {})
          });
        }
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
};

const EXTS = ['.tsx', '.ts', '.jsx', '.js'];
const fileAt = (base: string): string | undefined => {
  const tries = [base, ...EXTS.map((e) => base + e), ...EXTS.map((e) => join(base, `index${e}`))];
  return tries.find((p) => /\.[jt]sx?$/.test(p) && existsSync(p));
};

type Alias = { prefix: string; star: boolean; targets: string[] };
const aliasCache = new Map<string, Alias[]>();
/** The tsconfig "paths" nearest above a file ("@/*": ["./src/*"]), as absolute targets. Follows a relative "extends". */
const aliasesFor = (ts: TS, fromFile: string): Alias[] => {
  let dir = dirname(fromFile);
  for (let n = 0; n < 12; n++, dir = dirname(dir)) {
    const cfg = join(dir, 'tsconfig.json');
    if (existsSync(cfg)) {
      const hit = aliasCache.get(cfg);
      if (hit) return hit;
      const out = readAliases(ts, cfg, 0);
      aliasCache.set(cfg, out);
      return out;
    }
    if (dirname(dir) === dir) break;
  }
  return [];
};
const readAliases = (ts: TS, cfg: string, depth: number): Alias[] => {
  const json = ts.readConfigFile(cfg, ts.sys.readFile).config as
    | { extends?: unknown; compilerOptions?: { baseUrl?: string; paths?: Record<string, string[]> } }
    | undefined;
  if (!json) return [];
  const base = json.compilerOptions?.baseUrl ? resolve(dirname(cfg), json.compilerOptions.baseUrl) : dirname(cfg);
  const own = Object.entries(json.compilerOptions?.paths ?? {}).map(([k, v]) => ({
    prefix: k.replace(/\*$/, ''),
    star: k.endsWith('*'),
    targets: v.map((t) => resolve(base, t.replace(/\*$/, '')))
  }));
  const parent = typeof json.extends === 'string' && json.extends.startsWith('.') && depth < 4;
  if (own.length || !parent) return own;
  const next = resolve(dirname(cfg), json.extends as string);
  return readAliases(ts, next.endsWith('.json') ? next : `${next}.json`, depth + 1);
};

/** An import to a file on disk (with an extension tried, or /index): a relative one, or one through tsconfig paths ("@/"). */
export const resolveLocal = (fromFile: string, spec: string, ts?: TS): string | undefined => {
  if (spec.startsWith('.')) return fileAt(resolve(dirname(fromFile), spec));
  if (!ts) return undefined;
  for (const a of aliasesFor(ts, fromFile)) {
    if (a.star ? !spec.startsWith(a.prefix) : spec !== a.prefix) continue;
    const rest = a.star ? spec.slice(a.prefix.length) : '';
    for (const t of a.targets) {
      const found = fileAt(join(t, rest));
      if (found && !found.includes('node_modules')) return found;
    }
  }
  return undefined;
};

const importsOf = (ts: TS, code: string, fileName: string): { name: string; file: string }[] => {
  const sf = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: { name: string; file: string }[] = [];
  for (const s of sf.statements) {
    if (!ts.isImportDeclaration(s) || !ts.isStringLiteral(s.moduleSpecifier)) continue;
    const file = resolveLocal(fileName, s.moduleSpecifier.text, ts);
    const c = s.importClause;
    if (!file || !c) continue;
    if (c.name) out.push({ name: c.name.text, file });
    if (c.namedBindings && ts.isNamedImports(c.namedBindings))
      for (const e of c.namedBindings.elements) out.push({ name: e.name.text, file });
  }
  return out;
};

/** The file of the component a stories file shows: its meta's `component`, else its first local component in JSX. */
export const componentFileOf = (
  ts: TS,
  storiesFile: string,
  code: string,
  metaComponent?: string
): string | undefined => {
  const imports = importsOf(ts, code, storiesFile);
  const named = metaComponent && imports.find((i) => i.name === metaComponent);
  if (named) return named.file;
  const used = jsxNames(ts, code, storiesFile);
  const tag = [...used].find((t) => imports.some((i) => i.name === t));
  return imports.find((i) => i.name === tag)?.file;
};

/** The names used as JSX tags (first name of "A.B"), in order. A name only used as a type ("useState<Step>") is not one. */
const jsxNames = (ts: TS, code: string, fileName: string): Set<string> => {
  const sf = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out = new Set<string>();
  const visit = (n: Node) => {
    if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
      let t: import('typescript').Node = n.tagName;
      while (ts.isPropertyAccessExpression(t)) t = t.expression;
      if (ts.isIdentifier(t) && /^[A-Z]/.test(t.text)) out.add(t.text);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
};

// The component files a file's JSX actually uses (its local imports one level deep).
const usedImports = (ts: TS, code: string, fileName: string): string[] => {
  const used = jsxNames(ts, code, fileName);
  return [
    ...new Set(
      importsOf(ts, code, fileName)
        .filter((i) => used.has(i.name) && !/\.stories\./.test(i.file))
        .map((i) => i.file)
    )
  ];
};

// The local components a screen renders, and the ones they render in turn (a layout holding the tab bar), a few levels
// deep. Another screen's own file is never entered: its links are that screen's.
const DEEP = 3;
const usedImportsDeep = (
  ts: TS,
  file: string,
  code: string,
  read: (f: string) => string | undefined,
  screenFiles: ReadonlySet<string>
): string[] => {
  const seen = new Set<string>([file]);
  const out: string[] = [];
  let level = [{ file, code }];
  for (let d = 0; d < DEEP && level.length; d++) {
    const next: { file: string; code: string }[] = [];
    for (const l of level)
      for (const f of usedImports(ts, l.code, l.file)) {
        if (seen.has(f) || screenFiles.has(f)) continue;
        seen.add(f);
        out.push(f);
        next.push({ file: f, code: read(f) ?? '' });
      }
    level = next;
  }
  return out;
};

// Files beside a screen's file that render it (a container that holds the navigation while the screen only gets handlers).
// A file that imports several screens (a layout, a tab bar) is not the container of any of them.
const containersOf = (
  ts: TS,
  file: string,
  read: (f: string) => string | undefined,
  screenFiles: ReadonlySet<string>
): string[] => {
  let names: string[] = [];
  try {
    names = readdirSync(dirname(file));
  } catch {
    return [];
  }
  return names
    .filter((n) => /\.[jt]sx?$/.test(n) && !/\.(test|spec|stories)\./.test(n))
    .map((n) => join(dirname(file), n))
    .filter((f) => {
      if (f === file) return false;
      const imported = importsOf(ts, read(f) ?? '', f).map((i) => i.file);
      return imported.includes(file) && new Set(imported.filter((i) => screenFiles.has(i))).size === 1;
    });
};

/** The route table with route groups and bracket names cleaned, the way the targets are. */
export const cleanRoutes = (routes: Record<string, string> | undefined): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(routes ?? {})) {
    const key = cleanAddress(k.endsWith('/*') ? k : k);
    if (key) out[key] = v;
  }
  return out;
};

export type ScreenInput = { id: string; title?: string; name?: string; storiesFile: string; metaComponent?: string };

/**
 * The graph: for every screen story, the navigation found in its component's file and in the local files that
 * component uses, each matched to a screen story by the pack's routes.
 */
export const buildNavGraph = (
  ts: TS,
  screens: ScreenInput[],
  routes: Record<string, string> | undefined,
  read: (file: string) => string | undefined = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : undefined),
  resolvePath?: ResolvePath
): NavGraph => {
  const table = cleanRoutes(routes);
  const known = new Set(screens.map((s) => s.id));
  const cache = new Map<string, NavTarget[]>();
  const scanFile = (file: string) => {
    let hit = cache.get(file);
    if (!hit) {
      const code = read(file);
      hit = code === undefined ? [] : scanSource(ts, code, file, resolvePath);
      cache.set(file, hit);
    }
    return hit;
  };
  const edges: NavEdge[] = [];
  const unresolved: NavEdge[] = [];
  const info: Record<string, NavScreenInfo> = {};
  const fileOf = new Map<string, string | undefined>();
  for (const s of screens) {
    const storiesCode = read(s.storiesFile);
    const file =
      storiesCode === undefined ? undefined : componentFileOf(ts, s.storiesFile, storiesCode, s.metaComponent);
    fileOf.set(s.id, file);
    info[s.id] = { title: s.title ?? '', name: s.name ?? '', file };
  }
  const screenFiles = new Set([...fileOf.values()].filter((f): f is string => Boolean(f)));
  const scanned = new Set<string>();
  for (const s of screens) {
    const file = fileOf.get(s.id);
    if (!file) continue;
    const code = read(file) ?? '';
    const files = [
      file,
      ...usedImportsDeep(ts, file, code, read, screenFiles),
      ...containersOf(ts, file, read, screenFiles)
    ];
    const seen = new Set<string>();
    for (const f of files) {
      scanned.add(f);
      for (const t of scanFile(f)) {
        const to = t.back ? undefined : matchRoute(table, t.address);
        const key = `${t.address}|${t.label ?? ''}|${f}|${t.line}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const edge: NavEdge = {
          from: s.id,
          to: to ?? '',
          label: t.label,
          address: t.address,
          file: f,
          line: t.line,
          ...(t.auto ? { auto: true } : {}),
          ...(t.back ? { back: true as const } : {})
        };
        if (to && known.has(to)) edges.push(edge);
        else unresolved.push(edge);
      }
    }
  }
  return { screens: screens.map((s) => s.id), edges, unresolved, info, scanned: [...scanned] };
};
