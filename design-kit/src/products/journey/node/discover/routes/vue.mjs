// Routes of a routes array in code: { path, component | components.default, children } objects, the component an imported name
// or a lazy import of a component file. Nested paths are joined.
import { relative } from 'node:path';
import { ts, parse, listFiles } from '../source.mjs';

const join = (base, p) => (p.startsWith('/') ? p : `${base.replace(/\/$/, '')}/${p}`.replace(/\/$/, '') || '/');

// component: X, or () => import('./file'); anything else is not followed (reported instead).
const target = (e) => {
  if (!e) return {};
  if (ts.isIdentifier(e)) return { name: e.text };
  const body = ts.isArrowFunction(e) || ts.isFunctionExpression(e) ? e.body : undefined;
  const call = body && ts.isCallExpression(body) ? body : undefined;
  if (call?.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteralLike(call.arguments[0])) return { spec: call.arguments[0].text };
  return {};
};

export default (appDir) => {
  const routes = [];
  const problems = [];
  const visit = (o, base, file) => {
    const p = Object.fromEntries(o.properties.filter(ts.isPropertyAssignment).map((x) => [x.name.getText(), x.initializer]));
    const path = join(base, p.path && ts.isStringLiteralLike(p.path) ? p.path.text : '');
    const line = o.getSourceFile().getLineAndCharacterOfPosition(o.getStart()).line + 1;
    const def = p.components && ts.isObjectLiteralExpression(p.components) ? p.components.properties.find((x) => x.name?.getText() === 'default') : undefined;
    const t = target(p.component ?? def?.initializer);
    if (t.name || t.spec) routes.push({ address: path, from: file, ...t, rule: `routes array entry in ${relative(appDir, file)}:${line}` });
    else if (p.component || p.components) problems.push(`${path}: component at ${relative(appDir, file)}:${line} is not a name or a lazy import`);
    if (p.children && ts.isArrayLiteralExpression(p.children))
      for (const c of p.children.elements) if (ts.isObjectLiteralExpression(c)) visit(c, path, file);
  };
  const has = (n, k) => n.properties.some((x) => x.name?.getText() === k);
  const isRoute = (n) => ts.isObjectLiteralExpression(n) && has(n, 'path') && ['component', 'components', 'children'].some((k) => has(n, k));
  for (const file of listFiles(appDir).filter((f) => /\.[jt]s$/.test(f) && !/\.stories\./.test(f))) {
    const walk = (n) => (isRoute(n) ? visit(n, '/', file) : ts.forEachChild(n, walk));
    walk(parse(file));
  }
  if (!routes.length) problems.push('no routes array entries ({ path, component }) found');
  return { routes, problems };
};
