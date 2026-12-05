// The address a piece of code stands for, worked out from the code: written out, a template, a constant (in the file
// or imported), an enum or object member, a helper function's return with its arguments, or a URL-joining library
// call. A part that can't be known (a value only the running app has) becomes ":name". undefined: nothing can be told.
import { ts, parse, resolveSpec, declaringFile, aliasesOf } from './source.mjs';

const MAX_DEPTH = 12;
const unwrap = (e) => {
  while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e) || ts.isTypeAssertionExpression?.(e) || ts.isSatisfiesExpression?.(e) || ts.isJsxExpression(e))) e = e.expression;
  return e;
};
// libraries whose call joins URL parts with "/" (the call's arguments in order)
const joinsUrl = (spec, member) => (spec === 'url-join' && !member) || (/^(node:)?path(\/posix)?$|^path-browserify$/.test(spec) && member === 'join');
const joinParts = (parts) => parts.join('/').replace(/\/{2,}/g, '/');
const clean = (s) => (s === undefined ? undefined : s.split(/[?#]/)[0] || '/');

export const pathResolver = (appDir) => {
  const aliases = aliasesOf(appDir);
  const files = new Map();
  // a file's top-level declarations by name, and its imports (local name -> { spec, name })
  const info = (file) => {
    if (files.has(file)) return files.get(file);
    let sf;
    try {
      sf = parse(file);
    } catch {
      files.set(file, undefined);
      return undefined;
    }
    const decls = new Map();
    const imports = new Map();
    for (const s of sf.statements) {
      if (ts.isImportDeclaration(s) && s.importClause && ts.isStringLiteral(s.moduleSpecifier)) {
        const spec = s.moduleSpecifier.text;
        if (s.importClause.name) imports.set(s.importClause.name.text, { spec, name: 'default' });
        const nb = s.importClause.namedBindings;
        if (nb && ts.isNamedImports(nb)) for (const e of nb.elements) imports.set(e.name.text, { spec, name: (e.propertyName ?? e.name).text });
        if (nb && ts.isNamespaceImport(nb)) imports.set(nb.name.text, { spec, name: '*' });
      } else if (ts.isVariableStatement(s)) {
        for (const d of s.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) decls.set(d.name.text, d.initializer);
      } else if ((ts.isFunctionDeclaration(s) || ts.isEnumDeclaration(s)) && s.name) {
        decls.set(s.name.text, s);
      }
    }
    const out = { decls, imports };
    files.set(file, out);
    return out;
  };

  // where a name used in a file is declared: { node, file } | { spec, member? } (a package) | undefined
  const lookup = (name, file) => {
    const i = info(file);
    if (!i) return undefined;
    if (i.decls.has(name)) return { node: i.decls.get(name), file };
    const imp = i.imports.get(name);
    if (!imp) return undefined;
    const target = resolveSpec(file, imp.spec, aliases);
    if (!target) return { spec: imp.spec };
    if (imp.name === '*') return { namespace: target };
    const real = imp.name === 'default' ? target : (declaringFile(target, imp.name, aliases) ?? target);
    const ri = info(real);
    return ri?.decls.has(imp.name) ? { node: ri.decls.get(imp.name), file: real } : undefined;
  };

  // a function's return expression, from an arrow, a function expression or a declaration
  const returnOf = (fn) => {
    if (!fn?.body) return undefined;
    if (!ts.isBlock(fn.body)) return fn.body;
    const r = fn.body.statements.find(ts.isReturnStatement);
    return r?.expression;
  };
  const memberOf = (node, file, key, scope, depth) => {
    if (ts.isEnumDeclaration(node)) {
      const m = node.members.find((x) => x.name.getText() === key);
      return m?.initializer ? value(m.initializer, file, scope, depth + 1) : undefined;
    }
    const obj = unwrap(node);
    if (obj && ts.isObjectLiteralExpression(obj)) {
      const p = obj.properties.find((x) => ts.isPropertyAssignment(x) && x.name.getText().replace(/^['"]|['"]$/g, '') === key);
      return p ? value(p.initializer, file, scope, depth + 1) : undefined;
    }
    return undefined;
  };

  const value = (expr, file, scope = new Map(), depth = 0) => {
    const e = unwrap(expr);
    if (!e || depth > MAX_DEPTH) return undefined;
    if (ts.isStringLiteralLike(e)) return e.text;
    if (ts.isTemplateExpression(e)) return e.head.text + e.templateSpans.map((s) => (value(s.expression, file, scope, depth + 1) ?? `:${s.expression.getText().split('.').pop()}`) + s.literal.text).join('');
    if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const a = value(e.left, file, scope, depth + 1);
      const b = value(e.right, file, scope, depth + 1);
      return a === undefined && b === undefined ? undefined : `${a ?? ':value'}${b ?? ''}`;
    }
    if (ts.isIdentifier(e)) {
      if (scope.has(e.text)) return scope.get(e.text);
      const d = lookup(e.text, file);
      return d?.node && !ts.isFunctionDeclaration(d.node) && !ts.isEnumDeclaration(d.node) ? value(d.node, d.file, new Map(), depth + 1) : undefined;
    }
    if (ts.isPropertyAccessExpression(e) || (ts.isElementAccessExpression(e) && ts.isStringLiteralLike(e.argumentExpression))) {
      const key = ts.isPropertyAccessExpression(e) ? e.name.text : e.argumentExpression.text;
      const base = unwrap(e.expression);
      if (!ts.isIdentifier(base)) return undefined;
      const d = lookup(base.text, file);
      if (d?.namespace) {
        const real = declaringFile(d.namespace, key, aliases) ?? d.namespace;
        const node = info(real)?.decls.get(key);
        return node ? value(node, real, new Map(), depth + 1) : undefined;
      }
      return d?.node ? memberOf(d.node, d.file, key, scope, depth) : undefined;
    }
    if (ts.isCallExpression(e)) {
      const callee = unwrap(e.expression);
      const args = e.arguments.map((a) => value(a, file, scope, depth + 1));
      // a URL-joining library
      const lib = ts.isIdentifier(callee) ? lookup(callee.text, file) : ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression) ? { ...lookup(callee.expression.text, file), member: callee.name.text } : undefined;
      if (lib?.spec && joinsUrl(lib.spec, lib.member)) return joinParts(args.map((a, i) => a ?? `:${e.arguments[i].getText().replace(/\W+/g, '') || 'value'}`));
      // a helper of the app's own: its return, with its parameters set to the call's arguments
      if (!ts.isIdentifier(callee)) return undefined;
      const d = lookup(callee.text, file);
      const fn = d?.node && (ts.isFunctionDeclaration(d.node) ? d.node : unwrap(d.node));
      if (!fn || !(ts.isFunctionDeclaration(fn) || ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) return undefined;
      const inner = new Map();
      fn.parameters.forEach((p, i) => {
        const name = ts.isIdentifier(p.name) ? p.name.text : `value${i}`;
        const given = args[i] ?? (p.initializer && i >= args.length ? value(p.initializer, d.file, new Map(), depth + 1) : undefined);
        inner.set(name, given ?? `:${name}`);
      });
      return value(returnOf(fn), d.file, inner, depth + 1);
    }
    return undefined;
  };

  /** The address(es) a route's path or a navigation target stands for, without query or hash; [] when unknown. */
  return (expr, file) => {
    const e = unwrap(expr);
    const list = e && ts.isArrayLiteralExpression(e) ? e.elements : [e];
    return list.map((x) => clean(value(x, file))).filter((x) => x !== undefined);
  };
};
