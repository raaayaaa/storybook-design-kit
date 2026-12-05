// Script half of a single-file component, read with the TypeScript compiler already in this repo.
import { ts } from '../../ts.mjs';

export { ts };

export const lineOf = (n) => n.getSourceFile().getLineAndCharacterOfPosition(n.getStart()).line + 1;

const param = (n) => {
  const skip = new Set(['encodeURIComponent', 'decodeURIComponent', 'trim', 'toLowerCase', 'toUpperCase', 'String', 'value']);
  const ids = [...n.getText().matchAll(/[A-Za-z_$][\w$]*/g)].map((m) => m[0]).filter((w) => !skip.has(w));
  return ':' + (ids.at(-1) || 'id');
};

/** A string, a template, or `'...' + expr` -> an address pattern. Anything else is unread. */
export const addressOf = (node) => {
  if (!node) return undefined;
  if (ts.isParenthesizedExpression(node)) return addressOf(node.expression);
  if (ts.isStringLiteralLike(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text.startsWith('/') ? node.text.split(/[?#]/)[0] : undefined;
  if (ts.isTemplateExpression(node)) {
    let s = node.head.text;
    for (const sp of node.templateSpans) s += param(sp.expression) + sp.literal.text;
    return s.startsWith('/') ? s.split(/[?#]/)[0] : undefined;
  }
  // Angular's ['/plants', id] and ['/plants', id, 'edit']: the first part is the address, the rest its segments
  if (ts.isArrayLiteralExpression(node) && node.elements.length) {
    const [first, ...rest] = node.elements;
    let s = addressOf(first);
    if (!s) return undefined;
    for (const e of rest) s = `${s.endsWith('/') ? s.slice(0, -1) : s}/${ts.isStringLiteralLike(e) ? e.text.replace(/^\/+/, '') : param(e)}`;
    return s;
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = addressOf(node.left);
    if (!left) return undefined;
    const right = addressOf(node.right);
    return right ? left + right : `${left.endsWith('/') ? left.slice(0, -1) : left}/${param(node.right)}`;
  }
  return undefined;
};

const replaceState = (call) => {
  const o = call.arguments[1];
  return !!o && ts.isObjectLiteralExpression(o) && o.properties.some((p) => p.name?.getText() === 'replaceState' && p.initializer?.kind === ts.SyntaxKind.TrueKeyword);
};

/** router.push / router.replace / *.back / goto / navigation.navigate / Angular's navigateByUrl, or undefined. */
export const navOf = (call) => {
  const e = call.expression;
  const method = ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) ? e.name.text : '';
  if (method === 'back' || method === 'goBack') return { to: '(previous)', how: 'pop' };
  if (!['push', 'replace', 'navigate', 'navigateByUrl', 'goto'].includes(method)) return undefined;
  let how = method === 'replace' || replaceState(call) ? 'replace' : 'push';
  let p = call.parent;
  let ms;
  while (p) {
    if (ts.isCallExpression(p) && p.expression.getText() === 'setTimeout') {
      how = 'timer';
      if (p.arguments[1] && ts.isNumericLiteral(p.arguments[1])) ms = Number(p.arguments[1].text);
      break;
    }
    p = p.parent;
  }
  return { to: addressOf(call.arguments[0]), how, ms, call };
};

export const callsIn = (root) => {
  const out = [];
  const walk = (n) => {
    if (ts.isCallExpression(n)) {
      const nav = navOf(n);
      if (nav) out.push({ ...nav, line: lineOf(n) });
    }
    ts.forEachChild(n, walk);
  };
  walk(root);
  return out;
};

/** function save() / const save = () => {} */
export const functionsOf = (sf) => {
  const map = new Map();
  const walk = (n) => {
    if (ts.isFunctionDeclaration(n) && n.name) map.set(n.name.text, n);
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer)))
      map.set(n.name.text, n.initializer);
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return map;
};

/** Handler text (`save`, `{save}`, `() => goto('/x')`) -> the moves it performs. */
export const handlerMoves = (text, fns) => {
  let t = text.trim();
  if (t.startsWith('{') && t.endsWith('}')) t = t.slice(1, -1).trim();
  const id = /^([A-Za-z_$][\w$]*)\s*(?:\(\s*\))?$/.exec(t);
  if (id && fns.has(id[1])) return callsIn(fns.get(id[1]));
  return callsIn(ts.createSourceFile('h.tsx', `const __h = ${t}`, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
};

export const parseScript = (code, file) =>
  ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
