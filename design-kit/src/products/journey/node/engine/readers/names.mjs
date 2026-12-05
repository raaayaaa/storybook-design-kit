// Name-based navigation -> move evidence (source 'code').
// navigation.navigate('Plant'), navigation.replace('Tabs', { screen: 'Home' }), navigation.goBack().
// A name becomes an address through the app's linking config (config.screens) the same way
// discover/routes/react-navigation.mjs does. The control is the Pressable (onPress) whose text
// is the words; a handler name (onPress={save}) is followed to its function. setTimeout -> how 'timer'.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { move } from '../evidence.mjs';
import { functionsOf, lineOf, parseScript, ts } from './script.mjs';

const SKIP = new Set(['node_modules', 'dist', 'build', '.git']);

const walk = (dir) =>
  readdirSync(dir).flatMap((n) => {
    if (n.startsWith('.') || SKIP.has(n)) return [];
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx|jsx|ts)$/.test(n) && !/\.stories\./.test(n) && !n.endsWith('.d.ts') ? [p] : [];
  });

const props = (o) => Object.fromEntries(o.properties.filter(ts.isPropertyAssignment).map((x) => [x.name.getText().replace(/^['"]|['"]$/g, ''), x.initializer]));

/** name -> address, from linking `config.screens` (nested screens join under the parent path). */
export const pathsOf = (sf) => {
  const paths = new Map();
  const leaf = (screens, base) => {
    for (const [name, v] of Object.entries(props(screens))) {
      const p = ts.isStringLiteralLike(v) ? { path: v } : ts.isObjectLiteralExpression(v) ? props(v) : {};
      const own = p.path && ts.isStringLiteralLike(p.path) ? p.path.text : undefined;
      const path = [base, own].filter(Boolean).join('/');
      if (p.screens && ts.isObjectLiteralExpression(p.screens)) leaf(p.screens, own === undefined ? base : path);
      else if (own !== undefined) paths.set(name, `/${path}` || '/');
    }
  };
  const walkNode = (n) => {
    if (ts.isPropertyAssignment(n) && n.name.getText() === 'config' && ts.isObjectLiteralExpression(n.initializer)) {
      const s = props(n.initializer).screens;
      if (s && ts.isObjectLiteralExpression(s)) leaf(s, '');
    }
    ts.forEachChild(n, walkNode);
  };
  walkNode(sf);
  return paths;
};

const screenOf = (call) => {
  const e = call.expression;
  if (!ts.isPropertyAccessExpression(e)) return undefined;
  const method = e.name.text;
  if (method === 'goBack' || method === 'back') return { to: '(previous)', how: 'pop' };
  if (!['navigate', 'push', 'replace'].includes(method)) return undefined;
  const arg = call.arguments[0];
  if (!arg || !ts.isStringLiteralLike(arg) || arg.text.startsWith('/')) return undefined;
  let name = arg.text;
  const opt = call.arguments[1];
  if (opt && ts.isObjectLiteralExpression(opt)) {
    const nested = opt.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText() === 'screen');
    if (nested && ts.isStringLiteralLike(nested.initializer)) name = nested.initializer.text;
  }
  let how = method === 'replace' ? 'replace' : 'push';
  let ms;
  let p = call.parent;
  while (p) {
    if (ts.isCallExpression(p) && p.expression.getText() === 'setTimeout') {
      how = 'timer';
      if (p.arguments[1] && ts.isNumericLiteral(p.arguments[1])) ms = Number(p.arguments[1].text);
    }
    p = p.parent;
  }
  return { name, how, ms, call };
};

const screenCalls = (root) => {
  const out = [];
  const walkNode = (n) => {
    if (ts.isCallExpression(n)) {
      const s = screenOf(n);
      if (s) out.push(s);
    }
    ts.forEachChild(n, walkNode);
  };
  walkNode(root);
  return out;
};

const textOf = (el) => {
  if (!ts.isJsxElement(el)) return '';
  return el.children.map((c) => (ts.isJsxText(c) ? c.text : ts.isJsxElement(c) ? textOf(c) : '')).join('').replace(/\s+/g, ' ').trim();
};

/** @param {string} code @param {string} file @param {Map<string, string>} paths */
export const readNames = (code, file, paths) => {
  const sf = parseScript(code, file);
  const fns = functionsOf(sf);
  const taken = new Set();
  const out = [];
  const emit = (s, line, words) => {
    const to = s.to ?? paths.get(s.name);
    if (!to) return;
    if (s.call) taken.add(s.call);
    out.push(move(file, to, { role: 'button', words }, { how: s.how, source: 'code', file, line, ...(s.ms ? { ms: s.ms } : {}) }));
  };
  const fromExpr = (expr) => {
    if (!expr) return [];
    if (ts.isIdentifier(expr) && fns.has(expr.text)) return screenCalls(fns.get(expr.text));
    return screenCalls(expr);
  };
  const walkNode = (n) => {
    const open = ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : undefined;
    if (open) {
      for (const a of open.attributes.properties) {
        if (!ts.isJsxAttribute(a) || !/^(onPress|onClick)$/.test(a.name.getText())) continue;
        const expr = a.initializer && ts.isJsxExpression(a.initializer) ? a.initializer.expression : undefined;
        for (const s of fromExpr(expr)) emit(s, lineOf(open), textOf(n));
      }
    }
    ts.forEachChild(n, walkNode);
  };
  walkNode(sf);
  for (const s of screenCalls(sf)) if (s.how === 'timer' && !taken.has(s.call)) emit(s, lineOf(s.call), '');
  return out;
};

/** Every JSX file under an app, resolved with that app's linking config. */
// Kept on purpose, not used yet: part of the older code reader kept for journey maps in Vue, Svelte and other apps.
export const nameMoves = (appDir) => {
  const files = walk(appDir);
  const paths = new Map();
  const parsed = files.map((f) => ({ file: relative(appDir, f), code: readFileSync(f, 'utf8') }));
  for (const f of parsed) for (const [k, v] of pathsOf(parseScript(f.code, f.file))) paths.set(k, v);
  return parsed.flatMap((f) => readNames(f.code, f.file, paths));
};
