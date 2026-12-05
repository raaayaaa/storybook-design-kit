// Routes of Angular route tables: plain Routes arrays, RouterModule.forRoot/forChild, nested children,
// lazy loadComponent, and loadChildren to another local route file.
import { dirname, relative, resolve } from 'node:path';
import { ts, parse, listFiles, importsOf, resolveSpec, aliasesOf } from '../source.mjs';

const join = (base, p) => (p.startsWith('/') ? p : `${base.replace(/\/$/, '')}/${p}`.replace(/\/$/, '') || '/');
const props = (o) => Object.fromEntries(o.properties.filter(ts.isPropertyAssignment).map((x) => [x.name.getText(), x.initializer]));
const str = (e) => (e && ts.isStringLiteralLike(e) ? e.text : undefined);
const line = (n) => n.getSourceFile().getLineAndCharacterOfPosition(n.getStart()).line + 1;
const importSpecOf = (e) => {
  const body = e && (ts.isArrowFunction(e) || ts.isFunctionExpression(e)) ? e.body : undefined;
  if (!body || !ts.isCallExpression(body)) return undefined;
  if (body.expression.kind === ts.SyntaxKind.ImportKeyword) return ts.isStringLiteralLike(body.arguments[0]) ? body.arguments[0].text : undefined;
  const base = ts.isPropertyAccessExpression(body.expression) && body.expression.name.getText() === 'then' ? body.expression.expression : undefined;
  return base && ts.isCallExpression(base) && base.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteralLike(base.arguments[0]) ? base.arguments[0].text : undefined;
};
const loadComp = (e) => {
  const spec = importSpecOf(e);
  const body = e && (ts.isArrowFunction(e) || ts.isFunctionExpression(e)) ? e.body : undefined;
  const thenCall = body && ts.isCallExpression(body) && ts.isPropertyAccessExpression(body.expression) && body.expression.name.getText() === 'then' ? body : undefined;
  const f = thenCall?.arguments[0];
  if (!f || !ts.isArrowFunction(f) || !ts.isPropertyAccessExpression(f.body)) return {};
  return spec ? { spec, name: f.body.name.getText() } : {};
};
const loadKids = (e) => {
  const spec = importSpecOf(e);
  return spec ? { spec } : {};
};

export default (appDir) => {
  const aliases = aliasesOf(appDir);
  const files = listFiles(appDir).filter((f) => /\.[jt]s$/.test(f) && !/\.stories\./.test(f));
  const problems = [];
  const seen = new Set();
  const routes = [];
  const read = (file, base = '/') => {
    const key = `${file}#${base}`;
    if (seen.has(key)) return;
    seen.add(key);
    const imps = importsOf(file);
    const visit = (o, at) => {
      const p = props(o);
      const path = join(at, str(p.path) ?? '');
      if (p.redirectTo) return;
      const comp = p.component && ts.isIdentifier(p.component) ? { name: p.component.text } : loadComp(p.loadComponent);
      if (comp.name || comp.spec) routes.push({ address: path, from: file, ...comp, rule: `angular route in ${relative(appDir, file)}:${line(o)}` });
      if (p.children && ts.isArrayLiteralExpression(p.children))
        for (const c of p.children.elements) if (ts.isObjectLiteralExpression(c)) visit(c, path);
      const kids = loadKids(p.loadChildren);
      if (!kids.spec) return;
      const child = resolveSpec(file, kids.spec, aliases) ?? resolve(dirname(file), kids.spec);
      if (child) read(child, path);
      else problems.push(`${relative(appDir, file)}:${line(o)}: could not resolve loadChildren("${kids.spec}")`);
    };
    const walk = (n) => {
      if (ts.isObjectLiteralExpression(n) && n.properties.some((x) => x.name?.getText() === 'path')) visit(n, base);
      if (ts.isCallExpression(n) && /\.for(?:Root|Child)$/.test(n.expression.getText())) {
        const arr = n.arguments[0];
        if (arr && ts.isArrayLiteralExpression(arr))
          for (const c of arr.elements) if (ts.isObjectLiteralExpression(c)) visit(c, base);
      }
      ts.forEachChild(n, walk);
    };
    walk(parse(file));
  };
  for (const file of files.filter((f) => /(^|\/)(app|src\/app)\.routes\.[jt]s$|\.routes\.[jt]s$/.test(f))) read(file);
  if (!routes.length) problems.push('no Angular routes found');
  return { routes, problems };
};
