// JSX handler wiring -> move evidence (`from` is file#prop), following two container renames with this repo's TypeScript.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { ts } from './script.mjs';

const CODE = /\.[cm]?[jt]sx?$/;
const OMIT = /(?:^|\/)(?:node_modules|dist|build|coverage|\.git)(?:\/|$)|\.(?:test|spec|stories)\.[^.]+$/;
const posix = (s) => s.replaceAll('\\', '/');
const filesIn = (dir) => readdirSync(dir).flatMap((name) => {
  const file = resolve(dir, name);
  if (OMIT.test(posix(file))) return [];
  let stat;
  try { stat = statSync(file); } catch { return []; }
  return stat.isDirectory() ? filesIn(file) : CODE.test(name) && !name.endsWith('.d.ts') ? [file] : [];
});
const source = (file) => ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true,
  /\.tsx?$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.JSX);
const line = (node) => node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1;
const nameOf = (node) => ts.isIdentifier(node) ? node.text : node?.name && ts.isIdentifier(node.name) ? node.name.text : undefined;
const jsxName = (node) => node.tagName.getText().split('.')[0];
const expression = (attr) => attr.initializer && ts.isJsxExpression(attr.initializer) ? attr.initializer.expression : undefined;

const cleanAddress = (value) => {
  if (!value?.startsWith('/')) return undefined;
  let out = value.split(/[?#]/)[0].replace(/\/\([^/]+\)(?=\/|$)/g, '').replace(/\/+/g, '/');
  out = out.replace(/\[\.\.\.(\w+)\]/g, '*$1').replace(/\[(\w+)\]/g, ':$1');
  return out || '/';
};
const param = (node) => ':' + ([...node.getText().matchAll(/[A-Za-z_$][\w$]*/g)].at(-1)?.[0] ?? 'id');

/** @param {import('typescript').Expression} node */
const literalAddress = (node, ctx, seen = new Set()) => {
  if (!node) return undefined;
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))
    return literalAddress(node.expression, ctx, seen);
  if (ts.isStringLiteralLike(node)) return cleanAddress(node.text);
  if (ts.isTemplateExpression(node)) {
    let value = node.head.text;
    for (const span of node.templateSpans) value += param(span.expression) + span.literal.text;
    return cleanAddress(value);
  }
  if (ts.isObjectLiteralExpression(node)) {
    const pathname = node.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText() === 'pathname');
    return pathname && literalAddress(pathname.initializer, ctx, seen);
  }
  if (ts.isIdentifier(node) && !seen.has(node.text)) {
    seen.add(node.text);
    return literalAddress(ctx.bindings.get(node.text)?.node ?? globals.get(node.text)?.node, ctx, seen);
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = literalAddress(node.left, ctx, seen);
    if (!left) return undefined;
    const right = literalAddress(node.right, ctx, seen);
    return cleanAddress(right ? left + right : `${left.replace(/\/$/, '')}/${param(node.right)}`);
  }
};

const globals = new Map();
const components = [];
const hooks = new Map();

const propsOf = (parameter) => {
  const aliases = new Map();
  let object;
  if (parameter && ts.isObjectBindingPattern(parameter.name))
    for (const e of parameter.name.elements) if (ts.isIdentifier(e.name)) aliases.set(e.name.text, (e.propertyName ?? e.name).getText());
  else if (parameter && ts.isIdentifier(parameter.name)) object = parameter.name.text;
  return { aliases, object };
};
const returned = (fn) => {
  if (ts.isArrowFunction(fn) && !ts.isBlock(fn.body)) return [fn.body];
  const out = [];
  const walk = (n) => {
    if (n !== fn && (ts.isFunctionLike(n) || ts.isClassLike(n))) return;
    if (ts.isReturnStatement(n) && n.expression) out.push(n.expression);
    ts.forEachChild(n, walk);
  };
  walk(fn.body);
  return out;
};

const buildContext = (sf, file) => {
  const ctx = { sf, file, bindings: new Map(), functions: new Map() };
  const addFn = (name, fn) => { if (name) ctx.functions.set(name, fn); };
  const walk = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      ctx.bindings.set(n.name.text, { node: n.initializer, ctx });
      if (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer)) addFn(n.name.text, n.initializer);
    }
    if (ts.isFunctionDeclaration(n) && n.name) addFn(n.name.text, n);
    ts.forEachChild(n, walk);
  };
  walk(sf);
  for (const [name, fn] of ctx.functions) {
    if (name.startsWith('use')) hooks.set(name, { fn, ctx });
    if (/^[A-Z]/.test(name)) {
      const comp = { name, file, fn, ctx, props: propsOf(fn.parameters[0]) };
      components.push(comp);
    }
  }
  for (const [name, binding] of ctx.bindings) if (!globals.has(name)) globals.set(name, binding);
};

const propRef = (node, comp) => {
  if (ts.isIdentifier(node)) return comp.props.aliases.get(node.text);
  if (ts.isPropertyAccessExpression(node) && comp.props.object === node.expression.getText()) return node.name.text;
};
const navCall = (call, ctx) => {
  const method = ts.isIdentifier(call.expression) ? call.expression.text
    : ts.isPropertyAccessExpression(call.expression) ? call.expression.name.text : '';
  if (['back', 'goBack'].includes(method))
    return { to: '(previous)', how: 'pop', file: ctx.file, line: line(call) };
  if (!['push', 'replace', 'navigate', 'goto'].includes(method)) return undefined;
  if (method === 'navigate' && ts.isPrefixUnaryExpression(call.arguments[0])
    && call.arguments[0].operator === ts.SyntaxKind.MinusToken && call.arguments[0].operand.getText() === '1')
    return { to: '(previous)', how: 'pop', file: ctx.file, line: line(call) };
  const to = literalAddress(call.arguments[0], ctx);
  return to ? { to, how: method === 'replace' ? 'replace' : 'push', file: ctx.file, line: line(call) } : undefined;
};

const inspect = (root, ctx, comp, depth = 0, seen = new Set()) => {
  const navs = [], props = [];
  const visit = (node, here = ctx) => {
    const ref = comp && propRef(node, comp);
    if (ref) props.push(ref);
    if (ts.isCallExpression(node)) {
      const nav = navCall(node, here);
      if (nav) navs.push(nav);
      const called = ts.isIdentifier(node.expression) && (here.functions.get(node.expression.text) ?? here.bindings.get(node.expression.text)?.node);
      if (called && !seen.has(called)) { seen.add(called); visit(called, here); }
      const hook = depth < 1 && ts.isIdentifier(node.expression) && hooks.get(node.expression.text);
      if (hook) for (const value of returned(hook.fn)) visit(value, hook.ctx);
    }
    if (ts.isIdentifier(node) && !ref) {
      const binding = here.bindings.get(node.text);
      if (binding && !seen.has(binding.node)) { seen.add(binding.node); visit(binding.node, binding.ctx); }
    }
    ts.forEachChild(node, (child) => visit(child, here));
  };
  visit(root);
  return { navs: [...new Map(navs.map((n) => [`${n.file}:${n.line}:${n.to}`, n])).values()], props: [...new Set(props)] };
};

export const readWiring = (appDir, extraDirs = []) => {
  globals.clear(); components.length = 0; hooks.clear();
  const base = resolve(appDir);
  for (const file of [...new Set([base, ...extraDirs.map((dir) => resolve(dir))].flatMap(filesIn))])
    buildContext(source(file), posix(relative(base, file)));
  const uses = [], wires = [];
  for (const comp of components) {
    const walk = (node) => {
      const open = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : undefined;
      if (open) for (const attr of open.attributes.properties) if (ts.isJsxAttribute(attr)) {
        const expr = expression(attr); if (!expr) continue;
        const handler = /^(?:on|goto)[A-Z]/.test(attr.name.text);
        const found = inspect(expr, comp.ctx, comp);
        // a screen's own handler prop given to a control, directly (onPress={onBack}) or inside another setting
        // (action={{ onPress: onBack }}, action={make(label, onBack)}): the control calls it
        if (/^on(?:Press|Click|Submit|Tap|Action|LongPress)$/.test(attr.name.text) || !handler)
          for (const prop of found.props) if (/^(?:on|goto)[A-Z]/.test(prop) && !/^on(?:Press|Click|Submit|Tap|Action|LongPress)$/.test(prop)) uses.push({ comp, prop });
        if (handler) wires.push({ child: jsxName(open), prop: attr.name.text, parent: comp, navs: found.navs, forwards: found.props });
      }
      ts.forEachChild(node, walk);
    };
    walk(comp.fn.body);
  }
  const out = [];
  const follow = (origin, comp, prop, via, renames, seen) => {
    const key = `${comp.file}#${comp.name}#${prop}`; if (seen.has(key)) return;
    for (const wire of wires.filter((w) => w.child === comp.name && w.prop === prop)) {
      const chain = [...via, wire.parent.file];
      for (const nav of wire.navs) out.push({ type: 'move', from: `${origin.comp.file}#${origin.prop}`, to: nav.to,
        control: { role: 'button', name: origin.prop }, how: nav.how, source: 'code', file: nav.file, line: nav.line,
        action: origin.prop, via: [...new Set(chain)] });
      if (renames < 2) for (const next of wire.forwards) follow(origin, wire.parent, next, chain, renames + 1, new Set([...seen, key]));
    }
  };
  for (const origin of uses) follow(origin, origin.comp, origin.prop, [origin.comp.file], 0, new Set());
  return [...new Map(out.map((m) => [`${m.from}|${m.to}|${m.file}:${m.line}`, m])).values()];
};

