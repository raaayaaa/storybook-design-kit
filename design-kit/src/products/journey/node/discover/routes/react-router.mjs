// Routes of a route table in code: <Route path element={<X/>}> trees (React Router 6 and 7), <Route path component={X}>,
// render={() => <X/>} or a child element (React Router 5), an app's own route wrapper (any element with a path and a
// component, element or render), and route objects ({ path, element | Component, children }) such as the ones handed
// to a router factory. A path may be a constant, an enum member or a helper's return (paths.mjs). Nested paths are joined;
// a layout route gives its address to its index (or pathless) child; a "path/*" route whose component holds its
// own route table has that table read under "path".
import { relative } from 'node:path';
import { ts, parse, listFiles, importsOf, resolveSpec, aliasesOf, lazyImportOf } from '../source.mjs';
import { pathResolver } from '../paths.mjs';

const join = (base, p) => (p === undefined ? base : p.startsWith('/') ? p : `${base.replace(/\/$/, '')}/${p}`) || '/';
const tagOf = (e) => e && (ts.isJsxSelfClosingElement(e) ? e.tagName : ts.isJsxElement(e) ? e.openingElement.tagName : undefined)?.getText();
// An element={<X/>}, Component={X}, component={X} or render={() => <X/>} value as the component's name.
const compOf = (e) => {
  if (!e) return undefined;
  if (ts.isJsxExpression(e) || ts.isParenthesizedExpression(e)) return compOf(e.expression);
  if (ts.isArrowFunction(e) || ts.isFunctionExpression(e)) return compOf(ts.isBlock(e.body) ? e.body.statements.find(ts.isReturnStatement)?.expression : e.body);
  return ts.isIdentifier(e) ? e.text : tagOf(e)?.split('.')[0];
};
const attrsOf = (n) => {
  const open = ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : undefined;
  return open ? Object.fromEntries(open.attributes.properties.filter(ts.isJsxAttribute).map((x) => [x.name.getText(), x.initializer ?? true])) : undefined;
};
// <Route>, or an app's own wrapper around it: an element with a path and something to show
const isRouteEl = (n) => {
  if (tagOf(n) === 'Route') return true;
  const a = attrsOf(n);
  return Boolean(a && a.path && (a.component || a.element || a.Component || a.render));
};
// One route, JSX or object, as { path?, index, comp, children[] }.
const fieldsOf = (n) => {
  if (isRouteEl(n)) {
    const a = attrsOf(n);
    const kids = ts.isJsxElement(n) ? n.children.filter(isRouteEl) : [];
    // React Router 5: the element between the tags is what the route shows
    const child = ts.isJsxElement(n) && !kids.length ? n.children.find((c) => tagOf(c)) : undefined;
    return { path: a.path, index: a.index === true, comp: compOf(a.element) ?? compOf(a.Component) ?? compOf(a.component) ?? compOf(a.render) ?? compOf(child), children: kids, how: 'route element' };
  }
  const p = Object.fromEntries(n.properties.filter(ts.isPropertyAssignment).map((x) => [x.name.getText(), x.initializer]));
  const kids = p.children && ts.isArrayLiteralExpression(p.children) ? p.children.elements.filter(ts.isObjectLiteralExpression) : [];
  return { path: p.path, index: p.index?.kind === ts.SyntaxKind.TrueKeyword, comp: compOf(p.element) ?? compOf(p.Component), children: kids, how: 'route object' };
};
const isRouteObj = (n) => ts.isObjectLiteralExpression(n) && n.properties.some((x) => x.name?.getText() === 'path') && n.properties.some((x) => /^(element|Component|children)$/.test(x.name?.getText()));

export default (appDir) => {
  const problems = [];
  const pathsOf = pathResolver(appDir);
  const where = (file, node) => `${relative(appDir, file)}:${node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
  const read = (file, base) => {
    const out = [];
    const visit = (n, b) => {
      const f = fieldsOf(n);
      const given = f.path && f.path !== true ? pathsOf(f.path, file) : [];
      if (f.path && !given.length) return problems.push(`${where(file, n)}: route path could not be worked out (${f.path === true ? 'path' : (ts.isJsxExpression(f.path) ? f.path.expression : f.path).getText()}), skipped`);
      const childOwnsIt = f.children.some((c) => { const k = fieldsOf(c); return k.index || !k.path; });
      for (const p of f.index || !f.path ? [undefined] : given) {
        const path = f.index ? b : join(b, p);
        if (f.comp && !childOwnsIt) out.push({ address: path, from: file, name: f.comp, rule: `${f.how} in ${where(file, n)}` });
        for (const c of f.children) visit(c, path);
      }
    };
    const walk = (n) => (isRouteEl(n) || isRouteObj(n) ? visit(n, base) : ts.forEachChild(n, walk));
    walk(parse(file));
    return out;
  };
  // stories and tests mount routes only to show or test a screen: not the app's own table
  const files = listFiles(appDir).filter((f) => /\.[jt]sx?$/.test(f) && !/\.(stories|test|spec)\.|[\\/]__(tests|mocks)__[\\/]/.test(f));
  const byFile = new Map(files.map((f) => [f, read(f, '/')]));
  // A route whose component's file has its own route table is a layout (a section), not a screen: its table holds the
  // screens. "path/*" (React Router 6 and 7): that table is read under "path". React Router 5 sections write their
  // inner paths in full, so the table stays as read. The outer entry is dropped either way.
  const aliases = aliasesOf(appDir);
  for (const r of [...byFile.values()].flat()) {
    const imported = importsOf(r.from).get(r.name);
    const spec = imported ?? lazyImportOf(r.from, r.name)?.spec;
    const file = spec && resolveSpec(r.from, spec, aliases);
    if (!file || file === r.from || !byFile.get(file)?.length) continue;
    if (r.address.endsWith('/*')) byFile.set(file, read(file, r.address.slice(0, -2) || '/'));
    byFile.set(r.from, byFile.get(r.from).filter((x) => x !== r));
  }
  const routes = [...byFile.values()].flat();
  if (!routes.length) problems.push('no <Route> elements or route objects found');
  return { routes, problems };
};
