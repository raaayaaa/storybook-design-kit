// Routes of a name-based navigator: the linking config (config.screens: name -> path, nested screens joined
// under a parent's path) gives each name an address; the navigator's <X.Screen name component> (or a static
// screens: { Name: Component } object) gives each name its component.
import { relative } from 'node:path';
import { ts, parse, listFiles } from '../source.mjs';

const props = (o) => Object.fromEntries(o.properties.filter(ts.isPropertyAssignment).map((x) => [x.name.getText().replace(/^['"]|['"]$/g, ''), x.initializer]));
const lineOf = (n) => n.getSourceFile().getLineAndCharacterOfPosition(n.getStart()).line + 1;

export default (appDir) => {
  const files = listFiles(appDir).filter((f) => /\.[jt]sx?$/.test(f) && !/\.stories\./.test(f));
  const paths = []; // { name, address, where }
  const comps = new Map(); // name -> { name: component, from, where }
  const leaf = (screens, base, file) => {
    for (const [name, v] of Object.entries(props(screens))) {
      const p = ts.isStringLiteralLike(v) ? { path: v } : ts.isObjectLiteralExpression(v) ? props(v) : {};
      const own = p.path && ts.isStringLiteralLike(p.path) ? p.path.text : undefined;
      const path = [base, own].filter(Boolean).join('/');
      if (p.screens && ts.isObjectLiteralExpression(p.screens)) leaf(p.screens, own === undefined ? base : path, file);
      else if (own !== undefined) paths.push({ name, address: `/${path}`, where: `${relative(appDir, file)}:${lineOf(v)}` });
    }
  };
  for (const file of files) {
    const walk = (n) => {
      if (ts.isPropertyAssignment(n) && n.name.getText() === 'config' && ts.isObjectLiteralExpression(n.initializer)) {
        const s = props(n.initializer).screens;
        if (s && ts.isObjectLiteralExpression(s)) leaf(s, '', file);
      }
      const open = ts.isJsxSelfClosingElement(n) ? n : ts.isJsxElement(n) ? n.openingElement : undefined;
      if (open && /\.Screen$/.test(open.tagName.getText())) {
        const a = Object.fromEntries(open.attributes.properties.filter(ts.isJsxAttribute).map((x) => [x.name.getText(), x.initializer]));
        const comp = a.component && ts.isJsxExpression(a.component) && a.component.expression;
        if (a.name && ts.isStringLiteralLike(a.name) && comp && ts.isIdentifier(comp))
          comps.set(a.name.text, { name: comp.text, from: file, where: `${relative(appDir, file)}:${lineOf(open)}` });
      }
      const arg = ts.isCallExpression(n) && /^create\w*Navigator$/.test(n.expression.getText()) && n.arguments[0];
      const statics = arg && ts.isObjectLiteralExpression(arg) && props(arg).screens;
      if (statics && ts.isObjectLiteralExpression(statics))
        for (const [name, v] of Object.entries(props(statics))) {
          const c = ts.isIdentifier(v) ? v : ts.isObjectLiteralExpression(v) ? props(v).screen : undefined;
          if (c && ts.isIdentifier(c)) comps.set(name, { name: c.text, from: file, where: `${relative(appDir, file)}:${lineOf(v)}` });
        }
      ts.forEachChild(n, walk);
    };
    walk(parse(file));
  }
  const routes = [];
  const problems = [];
  for (const p of paths) {
    const c = comps.get(p.name);
    if (c) routes.push({ address: p.address, from: c.from, name: c.name, rule: `linking name "${p.name}" (${p.where}) -> navigator screen (${c.where})` });
    else problems.push(`${p.address}: linking name "${p.name}" has no navigator screen with a component`);
  }
  if (!paths.length) problems.push('no linking config (config.screens) found');
  return { routes, problems };
};
