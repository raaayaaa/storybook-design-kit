// Part 2: what address does an expression hold?
// Follows constants, enums, object maps, template strings, helpers that build paths (with their arguments),
// and reports when the address comes from a function parameter (so the caller decides).
// Result: { values: Set<string>, params: [{ fn, index, prop? }] }   unknown pieces become ':x'

const MAX_DEPTH = 18;
const MAX_LITERALS = 4; // a type that allows more than this ('any page of the app') is not a target
const OBJECT_TARGET_KEYS = ['pathname', 'to', 'path', 'href', 'name', 'screen', 'route'];

function createResolver(cx) {
  const { ts, checker } = cx;
  const empty = () => ({ values: new Set(), params: [] });
  const merge = (out, r) => { r.values.forEach((v) => out.values.add(v)); out.params.push(...r.params); return out; };
  const pick = (r) => (r.values.size ? [...r.values] : [':x']);

  function literalTypes(e) {
    let ty;
    try { ty = checker.getTypeAtLocation(e); } catch { return null; }
    const parts = ty.isUnion() ? ty.types : [ty];
    const lits = parts.filter((x) => x.isStringLiteral && x.isStringLiteral());
    if (!lits.length || lits.length !== parts.length) return null;
    return lits.length <= MAX_LITERALS ? lits.map((x) => x.value) : [];
  }

  // env: Map(parameter declaration -> { expr, env }) when we are inside a helper called with known arguments
  let read = null; // asks the follower for a setting's or a list item's own values (item.path), when the code here does not say
  function evaluate(e, env, depth = 0) {
    const out = empty();
    e = cx.strip(e);
    if (!e || depth > MAX_DEPTH) return out;
    const next = (x, en = env) => evaluate(x, en, depth + 1);

    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) { out.values.add(e.text); return out; }
    if (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) {
      try { const c = checker.getConstantValue(e); if (typeof c === 'string' || typeof c === 'number') { out.values.add(String(c)); return out; } } catch {} // enums: text or number
    }
    if (ts.isIdentifier(e) || ts.isPropertyAccessExpression(e)) {
      const r = fromReference(e, env, depth);
      if (read && !(r && r.values.size)) { const ask = read; read = null; const own = ask(e); read = ask; if (own.length) { own.forEach((v) => out.values.add(v)); return out; } }
      if (r) return r;
    }
    if (ts.isTemplateExpression(e)) {
      let combos = [e.head.text];
      for (const span of e.templateSpans) {
        const r = next(span.expression);
        out.params.push(...r.params);
        combos = combos.flatMap((c) => pick(r).map((v) => c + v + span.literal.text)).slice(0, 24);
      }
      combos.forEach((c) => out.values.add(c));
      return out;
    }
    if (ts.isBinaryExpression(e)) {
      const op = e.operatorToken.kind;
      if (op === ts.SyntaxKind.PlusToken) {
        const a = next(e.left), b = next(e.right);
        out.params.push(...a.params, ...b.params);
        for (const x of pick(a)) for (const y of pick(b)) out.values.add(x + y);
        return out;
      }
      if (op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.BarBarToken) return merge(merge(out, next(e.left)), next(e.right));
    }
    if (ts.isConditionalExpression(e)) return merge(merge(out, next(e.whenTrue)), next(e.whenFalse));
    if (ts.isArrayLiteralExpression(e)) { // ['/orders', id]
      let combos = [''];
      for (const el of e.elements) {
        const r = next(el);
        out.params.push(...r.params);
        combos = combos.flatMap((c) => pick(r).map((v) => (c && !c.endsWith('/') && !v.startsWith('/') ? `${c}/${v}` : c + v))).slice(0, 24);
      }
      combos.forEach((c) => out.values.add(c));
      return out;
    }
    if (ts.isObjectLiteralExpression(e)) { // { pathname: '/x' } or { name: 'Home' }
      for (const k of OBJECT_TARGET_KEYS) { const p = cx.prop(e, k); if (p) return merge(out, next(cx.propValue(p))); }
      return out;
    }
    if (ts.isCallExpression(e)) return fromCall(e, env, depth);
    const lits = literalTypes(e);
    if (lits) lits.forEach((v) => out.values.add(v));
    return out;
  }

  // identifiers and property reads: parameters, destructured props, constants, object maps
  function fromReference(e, env, depth) {
    const out = empty();
    const next = (x, en = env) => evaluate(x, en, depth + 1);
    if (ts.isPropertyAccessExpression(e)) { // props.to, params.route
      const base = cx.strip(e.expression);
      if (ts.isIdentifier(base)) {
        const bd = cx.declOf(base);
        if (bd && (ts.isParameter(bd) || ts.isBindingElement(bd))) { const r = fromParameterProp(bd, e.name.text, env, depth); if (r) return r; }
      }
    }
    const d = cx.declOf(ts.isIdentifier(e) ? e : e.name);
    if (!d) return null;
    if (ts.isParameter(d)) return fromParameterProp(d, null, env, depth);
    if (ts.isBindingElement(d)) {
      const key = (d.propertyName || d.name).getText();
      let root = d.parent; while (root && !(ts.isParameter(root) || ts.isVariableDeclaration(root))) root = root.parent;
      if (!root) return null;
      if (ts.isParameter(root)) return fromParameterProp(root, key, env, depth);
      if (root.initializer) return valueOfProp(root.initializer, key, env, depth);
      return null;
    }
    if ((ts.isVariableDeclaration(d) || ts.isPropertyAssignment(d) || ts.isEnumMember(d) || ts.isPropertyDeclaration(d)) && d.initializer) {
      const sameScope = ts.isVariableDeclaration(d) ? env : null;
      return next(d.initializer, sameScope);
    }
    if (ts.isShorthandPropertyAssignment(d)) return next(d.name);
    return ts.isIdentifier(e) ? out : null; // type-only property: let the caller try literal types
  }

  function fromParameterProp(param, key, env, depth) {
    if (ts.isBindingElement(param)) { // ({ route }) => route.path
      const k = (param.propertyName || param.name).getText();
      let root = param.parent; while (root && !ts.isParameter(root)) root = root.parent;
      if (!root) return null;
      return fromParameterProp(root, key ? `${k}.${key}` : k, env, depth);
    }
    const fn = param.parent;
    if (!cx.isFn(fn)) return null;
    if (env && env.has(param)) {
      const a = env.get(param);
      if (!a.expr) return empty();
      return key ? valueOfProp(a.expr, key, a.env, depth) : evaluate(a.expr, a.env, depth + 1);
    }
    const r = empty();
    r.params.push({ fn, index: fn.parameters.indexOf(param), prop: key || undefined });
    return r;
  }

  function valueOfProp(objExpr, key, env, depth) {
    const o = cx.strip(objExpr);
    const [first, ...rest] = key.split('.');
    if (o && ts.isObjectLiteralExpression(o)) {
      const p = cx.prop(o, first);
      if (!p) return empty();
      const v = cx.propValue(p);
      return rest.length ? valueOfProp(v, rest.join('.'), env, depth + 1) : evaluate(v, env, depth + 1);
    }
    if (o && ts.isIdentifier(o)) {
      const d = cx.declOf(o);
      if (d && ts.isParameter(d)) return fromParameterProp(d, key, env, depth);
      if (d && ts.isVariableDeclaration(d) && d.initializer) return valueOfProp(d.initializer, key, env, depth + 1);
    }
    return empty();
  }

  function returnsOf(fn) {
    if (!fn.body) return [];
    if (!ts.isBlock(fn.body)) return [fn.body];
    const out = [];
    const walk = (n) => { if (ts.isReturnStatement(n) && n.expression) out.push(n.expression); if (!cx.isFn(n)) ts.forEachChild(n, walk); };
    ts.forEachChild(fn.body, walk);
    return out;
  }

  function fromCall(call, env, depth) {
    const out = empty();
    const sig = cx.signature(call);
    let d = sig && sig.declaration;
    // own helper: evaluate what it returns, with its parameters bound to this call's arguments
    if (d && cx.isFn(d) && cx.isOwnCode(d) && d.body) {
      const inner = new Map(env || []);
      d.parameters.forEach((p, i) => inner.set(p, { expr: call.arguments[i], env }));
      for (const r of returnsOf(d)) merge(out, evaluate(r, inner, depth + 1));
      return out;
    }
    // string methods keep the pattern: path.replace(':id', id)
    if (ts.isPropertyAccessExpression(call.expression) && ['replace', 'replaceAll', 'concat', 'trim', 'toLowerCase'].includes(call.expression.name.text)) {
      const method = call.expression.name.text;
      const base = evaluate(call.expression.expression, env, depth + 1);
      const args = call.arguments.map((a) => { const r = evaluate(a, env, depth + 1); return r.values.size === 1 ? [...r.values][0] : null; });
      if ((method === 'replace' || method === 'replaceAll') && typeof args[0] === 'string' && typeof args[1] === 'string') {
        return { values: new Set([...base.values].map((v) => v.split(args[0]).join(args[1]))), params: base.params };
      }
      if (method === 'concat' && args.every((x) => typeof x === 'string')) return { values: new Set([...base.values].map((v) => v + args.join(''))), params: base.params };
      return base; // the pattern stays: path.replace(':id', id)
    }
    // library helper returning a string: generatePath('/a/:id', p) keeps the pattern; urlJoin('/a', id) joins
    let returnsString = false;
    try { returnsString = !!sig && /string/.test(checker.typeToString(checker.getReturnTypeOfSignature(sig))); } catch {}
    const args = call.arguments.map((a) => evaluate(a, env, depth + 1));
    args.forEach((r) => out.params.push(...r.params));
    const firstPath = args.findIndex((r) => [...r.values].some((v) => v.startsWith('/')));
    if (returnsString && firstPath >= 0) {
      const base = [...args[firstPath].values].filter((v) => v.startsWith('/'));
      if (base.some((v) => v.includes(':')) || args.length === 1) base.forEach((v) => out.values.add(v));
      else for (const b of base) out.values.add([b, ...args.slice(firstPath + 1).map((r) => pick(r)[0])].join('/').replace(/\/+/g, '/'));
    }
    return out;
  }

  const evaluateWith = (e, reader) => { const before = read; read = reader; try { return evaluate(e, null, 0); } finally { read = before; } };
  return { evaluate: (e, reader = null) => evaluateWith(e, reader), returnsOf };
}

module.exports = { createResolver };
