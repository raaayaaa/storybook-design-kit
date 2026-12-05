// Part 4: the screens. One small reader per router style, all giving the same shape:
//   { path, decl, kind: 'screen' | 'redirect' | 'layout', redirectTo?: [values], via }
// Readers: route objects (React Router / TanStack-style config), <Route> JSX (and wrappers that take path + component),
// folders as addresses (Expo Router, Next.js app/ and pages/), React Navigation screens (JSX and static config).
const fs = require('fs');
const path = require('path');

function readRoutes(cx, idx, resolver) {
  const { ts, checker } = cx;
  const routes = [];
  const values = (e) => [...resolver.evaluate(e).values];
  const join = (prefix, p) => {
    if (p === undefined || p === null) return prefix || '/';
    if (p.startsWith('/')) return p;
    const base = (prefix || '').replace(/\/\*?$/, '');
    return `${base}/${p}`.replace(/\/+/g, '/');
  };

  // ---- the page component behind an element / component / lazy value ----
  function moduleSymbol(spec, fromFile) {
    const r = ts.resolveModuleName(spec, fromFile, cx.program.getCompilerOptions(), ts.sys);
    const f = r.resolvedModule && cx.program.getSourceFile(r.resolvedModule.resolvedFileName);
    return f && checker.getSymbolAtLocation(f);
  }
  function exportDecl(spec, fromFile, names) {
    const ms = moduleSymbol(spec, fromFile);
    if (!ms) return null;
    const exps = checker.getExportsOfModule(ms);
    for (const n of names) { const x = exps.find((e) => e.name === n); if (x) { const d = cx.declOfSym(x); if (d) return d; } }
    return null;
  }
  // lazy(() => import('./Page').then(m => ({ default: m.Page }))), () => require('./Page').default, lazy: () => import('./route')
  function fromLoader(node, names) {
    let spec, picked;
    const walk = (n) => {
      if (ts.isCallExpression(n) && (n.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(n.expression) && n.expression.text === 'require')) && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0])) spec = n.arguments[0].text;
      if (ts.isPropertyAccessExpression(n) && n.name.text !== 'then' && n.name.text !== 'default' && !picked && /^[A-Z]/.test(n.name.text)) picked = n.name.text;
      ts.forEachChild(n, walk);
    };
    walk(node);
    if (!spec) return null;
    return exportDecl(spec, node.getSourceFile().fileName, picked ? [picked, 'default'] : names);
  }
  function pageOf(expr) {
    expr = cx.strip(expr);
    if (!expr) return null;
    if ((ts.isArrowFunction(expr) || ts.isFunctionExpression(expr)) && !ts.isBlock(expr.body)) {
      const inner = cx.strip(expr.body);
      if (ts.isJsxElement(inner) || ts.isJsxSelfClosingElement(inner) || ts.isIdentifier(inner) || ts.isPropertyAccessExpression(inner)) expr = inner; // render={() => <Page/>}, getComponent={() => Page}
      else { const l = fromLoader(expr, ['default', 'Component']); if (l) return { decl: l }; }
    }
    let el = expr;
    // <Suspense><Guard><Page/></Guard></Suspense>: go down while there is exactly one child element
    while (ts.isJsxElement(el)) {
      const kids = el.children.filter((c) => ts.isJsxElement(c) || ts.isJsxSelfClosingElement(c));
      if (kids.length !== 1) break;
      el = kids[0];
    }
    const opening = ts.isJsxElement(el) ? el.openingElement : ts.isJsxSelfClosingElement(el) ? el : null;
    const tag = opening ? opening.tagName : el;
    let d = cx.declOf(ts.isPropertyAccessExpression(tag) && opening ? tag.name : tag);
    if (opening && cx.inRouter(d)) { // element={<Navigate to="/x" />}
      const to = cx.jsxValue(cx.jsxAttr(opening, 'to', 'href'));
      return { redirect: to ? values(to) : ['?'] };
    }
    d = realComponent(d);
    return d && cx.isOwnCode(d) ? { decl: d } : null;
  }
  // follow aliases and wrappers down to the component itself:
  // const X = Page as any | memo(Page) | connect(map)(withTheme(Page)) | lazy(() => import('./Page')) | export default Page
  function realComponent(d, depth = 0) {
    if (!d || depth > 6) return d;
    if (ts.isExportAssignment(d)) { const e = cx.strip(d.expression); const dd = ts.isIdentifier(e) ? cx.declOf(e) : null; return dd ? realComponent(dd, depth + 1) : d; }
    if (!ts.isVariableDeclaration(d) || !d.initializer) return d;
    const init = cx.strip(d.initializer);
    const l = fromLoader(init, ['default', 'Component']);
    if (l) return realComponent(l, depth + 1);
    if (ts.isIdentifier(init) || ts.isPropertyAccessExpression(init)) { const dd = cx.declOf(init); return dd && dd !== d && cx.isOwnCode(dd) ? realComponent(dd, depth + 1) : d; }
    if (ts.isCallExpression(init)) { // the wrapped component is an argument somewhere in the call chain
      let found = null;
      const walk = (n) => {
        if (found) return;
        if (ts.isCallExpression(n)) { for (const a of n.arguments) { const x = cx.strip(a); if (ts.isIdentifier(x)) { const dd = cx.declOf(x); if (dd && cx.isOwnCode(dd) && (cx.isFn(dd) || ts.isClassDeclaration(dd) || ts.isVariableDeclaration(dd))) { found = dd; return; } } } walk(n.expression); }
      };
      walk(init);
      if (found && found !== d) return realComponent(found, depth + 1);
    }
    return d;
  }
  const componentFn = (d) => (cx.isFn(d) ? d : ts.isVariableDeclaration(d) && d.initializer && cx.isFn(cx.strip(d.initializer)) ? cx.strip(d.initializer) : null);
  // a component that only redirects (returns <Navigate/> or null) is not a screen
  function redirectTargets(decl) {
    const fn = componentFn(decl);
    if (!fn || !fn.body) return null;
    const rets = resolver.returnsOf(fn);
    if (!rets.length) return null;
    const targets = [];
    for (const r of rets) {
      const e = cx.strip(r);
      if (e.kind === ts.SyntaxKind.NullKeyword) continue;
      const op = ts.isJsxSelfClosingElement(e) ? e : ts.isJsxElement(e) && e.children.every((c) => ts.isJsxText(c) && !c.text.trim()) ? e.openingElement : null;
      if (!op || !cx.inRouter(cx.declOf(op.tagName))) return null;
      const to = cx.jsxValue(cx.jsxAttr(op, 'to', 'href'));
      if (!to) return null;
      targets.push(...values(to));
    }
    return targets.length ? targets : null;
  }
  function push(p, page, kind, via, node = null, dir = null) {
    if (!page) return;
    if (page.redirect) return routes.push({ path: p, decl: null, kind: 'redirect', redirectTo: page.redirect, via, node });
    const rt = kind === 'screen' ? redirectTargets(page.decl) : null;
    routes.push(rt ? { path: p, decl: page.decl, kind: 'redirect', redirectTo: rt, via, node, dir } : { path: p, decl: page.decl, kind, via, node, dir });
  }
  const parentRoute = new Map(); // route node -> the route it is mounted under
  const listedIn = new Set(); // the routes whose parent lists them in its children

  // ---- where a route sits: one rule for route objects and <Route> JSX ----
  // Climb from the route through arrays, fragments, calls, returns, variables and components until it lands
  // under a parent route (children: [...], a parent <Route path>, or the element of a route): that route's address is the prefix.
  const ROUTE_ELEMENT_KEYS = ['element', 'Component', 'component', 'lazy', 'getComponent'];
  const JSX_ELEMENT_ATTRS = ['element', 'component', 'Component', 'render'];
  const isRouteObject = (n) => ts.isObjectLiteralExpression(n) && (
    (!!(cx.prop(n, 'path') || cx.prop(n, 'index')) && !!(ROUTE_ELEMENT_KEYS.some((k) => cx.prop(n, k)) || cx.prop(n, 'children'))) ||
    (!!cx.prop(n, 'children') && ROUTE_ELEMENT_KEYS.some((k) => cx.prop(n, k)))); // a layout with no address of its own
  const isRouteJsx = (n) => (ts.isJsxSelfClosingElement(n) || ts.isJsxOpeningElement(n)) && !!cx.jsxAttr(n, 'path') && !!cx.jsxAttr(n, ...JSX_ELEMENT_ATTRS);
  const ownPaths = (r) => {
    const pv = ts.isObjectLiteralExpression(r) ? cx.propValue(cx.prop(r, 'path')) : cx.jsxValue(cx.jsxAttr(r, 'path'));
    if (!pv) return [null]; // index route: the parent's address
    const v = values(pv);
    return v.length ? v : [':x'];
  };
  const fullMemo = new Map();
  function fullPaths(r, depth = 0) {
    if (fullMemo.has(r)) return fullMemo.get(r);
    fullMemo.set(r, ownPaths(r).map((p) => join('', p || ''))); // guard while computing
    const start = ts.isJsxOpeningElement(r) ? r.parent : r;
    const mounts = climb(start, depth, new Set(), r);
    const res = [...new Set((mounts.length ? mounts : ['']).flatMap((pre) => ownPaths(r).map((p) => (p === null ? pre || '/' : join(pre, p)))))].slice(0, 8);
    fullMemo.set(r, res);
    return res;
  }
  function usesOfFunction(fn) {
    const holder = ts.isVariableDeclaration(fn.parent) ? fn.parent : fn;
    const calls = idx.callsByDecl.get(fn) || [];
    const refs = (idx.refsByDecl.get(holder) || [])
      .filter((r) => !(ts.isCallExpression(r.parent) && r.parent.expression === r))
      .map((r) => (ts.isJsxOpeningElement(r.parent) ? r.parent.parent : r));
    return calls.concat(refs);
  }
  function climb(n, depth, seen, child) {
    // listed in a route's children wins over being handed to a route's element (a provider that only reads the routes)
    const under = (parent, inChildren) => {
      if (child && (!parentRoute.has(child) || (inChildren && !listedIn.has(child)))) parentRoute.set(child, parent);
      if (child && inChildren) listedIn.add(child);
      return fullPaths(parent, depth + 1);
    };
    if (depth > 10 || seen.has(n)) return [];
    seen.add(n);
    for (let p = n.parent; p; p = p.parent) {
      if (ts.isPropertyAssignment(p) && ts.isObjectLiteralExpression(p.parent)) {
        const key = p.name.getText();
        if ((key === 'children' || ROUTE_ELEMENT_KEYS.includes(key)) && isRouteObject(p.parent)) return under(p.parent, key === 'children');
        return [];
      }
      if (ts.isJsxAttribute(p) && JSX_ELEMENT_ATTRS.includes(p.name.getText()) && isRouteJsx(p.parent.parent)) return under(p.parent.parent);
      if (ts.isJsxElement(p) && isRouteJsx(p.openingElement)) return under(p.openingElement, true);
      if (cx.isFn(p)) {
        if (ts.isCallExpression(p.parent) && p.parent.arguments.includes(p)) continue; // list.map(x => <Route/>)
        return [...new Set(usesOfFunction(p).flatMap((u) => climb(u, depth + 1, seen, child)))];
      }
      if (ts.isVariableDeclaration(p)) return [...new Set((idx.refsByDecl.get(p) || []).flatMap((u) => climb(u, depth + 1, seen, child)))];
      if (ts.isSourceFile(p) || ts.isClassDeclaration(p)) return [];
    }
    return [];
  }

  // ---- reader 1: route objects { path, element | Component | lazy, children } ----
  // ---- reader 2: <Route path element|component /> and wrappers that take the same props ----
  for (const f of cx.files) {
    const visit = (n) => {
      if (isRouteObject(n)) {
        const elKey = ROUTE_ELEMENT_KEYS.map((k) => cx.prop(n, k)).find(Boolean);
        if (elKey) {
          const ch = cx.strip(cx.propValue(cx.prop(n, 'children')));
          const hasChildren = !!ch && !(ts.isArrayLiteralExpression(ch) && ch.elements.length === 0) && !ts.isJsxElement(ch);
          const v = cx.propValue(elKey);
          const lazy = elKey.name.getText() === 'lazy' ? fromLoader(v, ['Component', 'default']) : null;
          const page = lazy ? { decl: lazy } : pageOf(v);
          for (const p of fullPaths(n)) push(p || '/', page, hasChildren ? 'layout' : 'screen', 'route object', n);
        }
      } else if (isRouteJsx(n)) {
        const nested = ts.isJsxOpeningElement(n) && n.parent.children.some((c) => (ts.isJsxElement(c) && isRouteJsx(c.openingElement)) || (ts.isJsxSelfClosingElement(c) && isRouteJsx(c)));
        const page = pageOf(cx.jsxValue(cx.jsxAttr(n, ...JSX_ELEMENT_ATTRS)));
        for (const p of fullPaths(n)) push(p || '/', page, nested ? 'layout' : 'screen', '<Route>', n);
      }
      ts.forEachChild(n, visit);
    };
    visit(f);
  }

  // ---- reader 3: folders as addresses (Expo Router, Next.js) ----
  for (const dir of ['app', 'src/app', 'pages', 'src/pages'].map((d) => path.join(cx.root, d))) {
    if (!fs.existsSync(dir)) continue;
    const inDir = cx.files.filter((f) => f.fileName.startsWith(dir + '/') && /\.(tsx|ts|jsx|js)$/.test(f.fileName));
    const expo = cx.hasPackage('expo-router') && inDir.some((f) => /\/_layout\.(tsx|jsx|ts|js)$/.test(f.fileName));
    const nextApp = cx.hasPackage('next') && inDir.some((f) => /\/page\.(tsx|jsx|ts|js)$/.test(f.fileName));
    const nextPages = cx.hasPackage('next') && /\/pages$/.test(dir) && !nextApp;
    if (!expo && !nextApp && !nextPages) continue;
    for (const f of inDir) {
      let r = path.relative(dir, f.fileName).replace(/\.(tsx|ts|jsx|js)$/, '');
      const base = path.basename(r);
      if (nextApp && base !== 'page') continue;
      if (base === '_layout' || (nextApp && base === 'layout')) {
        const lm = checker.getSymbolAtLocation(f);
        const ld = lm && checker.getExportsOfModule(lm).find((x) => x.name === 'default');
        const d = ld && cx.declOfSym(ld);
        if (d) routes.push({ path: '', decl: d, kind: 'layout', via: 'layout file', dir: path.dirname(f.fileName) });
        continue;
      }
      if (/^[_+]/.test(base) || /(^|\/)api(\/|$)/.test(r) || /(^|\/)(components|hooks|utils|lib|_components)\//.test(r)) continue;
      if (nextApp) r = path.dirname(r);
      const addr = '/' + r.split('/').filter((s) => s && s !== '.' && s !== 'index' && !/^\(.*\)$/.test(s) && !s.startsWith('@')).map((s) => s.replace(/^\[\[?\.\.\.(.+?)\]?\]$/, '*').replace(/^\[(.+)\]$/, ':$1')).join('/');
      const ms = checker.getSymbolAtLocation(f);
      const def = ms && checker.getExportsOfModule(ms).find((x) => x.name === 'default');
      const d = def && cx.declOfSym(def);
      if (d) push(addr.replace(/\/+$/, '') || '/', { decl: d }, 'screen', expo ? 'expo folders' : 'next folders', null, path.dirname(f.fileName));
    }
  }

  // a navigator screen: its tag comes from React Navigation, or its props are a navigator screen's (name + component + getComponent)
  function isNavigatorScreen(n) {
    const tag = n.tagName;
    if (cx.inRouter(cx.declOf(ts.isPropertyAccessExpression(tag) ? tag.name : tag))) return true;
    let t;
    try { t = checker.getContextualType(n.attributes); } catch {}
    if (!t) return false;
    const shapes = t.isUnion && t.isUnion() ? t.types : [t];
    const has = (k) => shapes.some((x) => x.getProperty && x.getProperty(k));
    return has('name') && has('getComponent') && (has('component') || has('children'));
  }

  // ---- reader 4: React Navigation screens: <Stack.Screen name component />, static config, or a table looped into screens ----
  // A screen table is an object { Name: Component | { screen: C } | wrap({ screen: C }) | () => require('./C') }.
  function screenTableEntries(obj) {
    const out = [];
    for (const p of obj.properties) {
      if (!p.name) continue;
      const names = ts.isComputedPropertyName(p.name) ? values(p.name.expression) : [p.name.getText().replace(/['"]/g, '')];
      let v = cx.strip(cx.propValue(p));
      if (v && ts.isCallExpression(v) && v.arguments[0] && ts.isObjectLiteralExpression(cx.strip(v.arguments[0]))) v = cx.strip(v.arguments[0]); // wrap({ screen: C })
      if (v && ts.isObjectLiteralExpression(v)) v = cx.propValue(cx.prop(v, 'screen', 'component', 'getComponent'));
      for (const nm of names) out.push([nm, v]);
    }
    return out;
  }
  // the object literals an expression can hold: itself, a const's value, or what callers pass for a parameter
  function objectsFor(e, depth = 0) {
    e = cx.strip(e);
    if (!e || depth > 4) return [];
    if (ts.isObjectLiteralExpression(e)) return [e];
    if (!ts.isIdentifier(e)) return [];
    const d = cx.declOf(e);
    if (d && ts.isVariableDeclaration(d) && d.initializer) return objectsFor(d.initializer, depth + 1);
    if (d && ts.isParameter(d) && cx.isFn(d.parent)) {
      const fn = d.parent, i = fn.parameters.indexOf(d);
      const calls = (idx.callsByDecl.get(fn) || []).concat(ts.isVariableDeclaration(fn.parent) ? idx.callsByDecl.get(fn.parent) || [] : []);
      return calls.flatMap((c) => objectsFor(c.arguments[i], depth + 1));
    }
    return [];
  }
  // <Screen name={name} getComponent={get} /> inside entries(table).map(([name, get]) => ...)
  function loopedTable(el) {
    const nameExpr = cx.strip(cx.jsxValue(cx.jsxAttr(el, 'name')));
    const d = nameExpr && ts.isIdentifier(nameExpr) ? cx.declOf(nameExpr) : null;
    if (!d || !ts.isBindingElement(d) || !ts.isArrayBindingPattern(d.parent)) return null;
    let fn = d.parent; while (fn && !cx.isFn(fn)) fn = fn.parent;
    const loop = fn && fn.parent;
    if (!loop || !ts.isCallExpression(loop) || !ts.isPropertyAccessExpression(loop.expression)) return null;
    const source = cx.strip(loop.expression.expression); // entries(table)
    const tableExpr = source && ts.isCallExpression(source) ? source.arguments[0] : null;
    return tableExpr ? objectsFor(tableExpr).flatMap(screenTableEntries) : null;
  }
  for (const f of cx.files) {
    const visit = (n) => {
      if ((ts.isJsxSelfClosingElement(n) || ts.isJsxOpeningElement(n)) && cx.jsxAttr(n, 'name') && isNavigatorScreen(n)) {
        const table = loopedTable(n);
        if (table) for (const [nm, v] of table) push(nm, pageOf(v), 'screen', 'react-navigation');
        else {
          const c = cx.jsxAttr(n, 'component', 'getComponent');
          let page = c ? pageOf(cx.jsxValue(c)) : null;
          if (!page && ts.isJsxOpeningElement(n)) { // <Stack.Screen name="X">{(props) => <Page {...props} />}</Stack.Screen>
            const kid = n.parent.children.find((k) => ts.isJsxExpression(k) && k.expression);
            if (kid) page = pageOf(kid.expression);
          }
          for (const v of values(cx.jsxValue(cx.jsxAttr(n, 'name')))) push(v, page, 'screen', 'react-navigation');
        }
      }
      if (ts.isCallExpression(n) && n.arguments[0] && ts.isObjectLiteralExpression(n.arguments[0])) { // createXNavigator({ screens: {...} })
        const sig = cx.signature(n);
        const sc = sig && cx.inRouter(sig.declaration) && cx.prop(n.arguments[0], 'screens');
        for (const o of sc ? objectsFor(cx.propValue(sc)) : []) for (const [nm, v] of screenTableEntries(o)) push(nm, pageOf(v), 'screen', 'react-navigation');
      }
      ts.forEachChild(n, visit);
    };
    visit(f);
  }
  // ---- reader 5: React Navigation linking table: screen name -> address ----
  // { screens: { [SCREENS.PROFILE]: 'settings/profile', Home: { path: 'home', screens: {...} } } }
  const aliases = new Map(); // name -> [address]
  function readLinking(obj, prefix) {
    const sc = cx.prop(obj, 'screens');
    const so = sc && cx.strip(cx.propValue(sc));
    if (!so || !ts.isObjectLiteralExpression(so)) return;
    for (const p of so.properties) {
      if (!p.name) continue;
      const names = ts.isComputedPropertyName(p.name) ? values(p.name.expression) : [p.name.getText().replace(/['"]/g, '')];
      const v = cx.strip(cx.propValue(p));
      if (!v) continue;
      let own = null, exact = false;
      if (ts.isObjectLiteralExpression(v)) {
        const pp = cx.prop(v, 'path');
        own = pp ? values(cx.propValue(pp))[0] : null;
        exact = !!cx.prop(v, 'exact');
      } else own = values(v)[0];
      const full = own == null ? prefix : exact || !prefix ? own : `${prefix}/${own}`;
      if (own != null) for (const nm of names) { if (!aliases.has(nm)) aliases.set(nm, []); aliases.get(nm).push('/' + String(full).replace(/^\/+/, '')); }
      if (ts.isObjectLiteralExpression(v)) readLinking(v, full);
    }
  }
  for (const f of cx.files) {
    const visit = (n) => {
      if (ts.isObjectLiteralExpression(n) && cx.prop(n, 'screens')) {
        let ct;
        try { ct = checker.getContextualType(n); } catch {}
        const ps = ct && ct.getProperty && ct.getProperty('screens');
        if (ps && cx.inRouter(ps.declarations && ps.declarations[0])) { readLinking(n, ''); return; }
      }
      ts.forEachChild(n, visit);
    };
    visit(f);
  }
  // an app's own table of screen name -> address: an object whose keys are mostly known screen names and whose values are addresses
  const named = new Set(routes.filter((r) => r.via === 'react-navigation').map((r) => r.path));
  if (named.size) for (const f of cx.files) {
    const visit = (n) => {
      if (ts.isObjectLiteralExpression(n) && n.properties.length >= 3) {
        const valuesOf = (e) => { e = cx.strip(e); return e && ts.isArrayLiteralExpression(e) ? e.elements.flatMap(valuesOf) : values(e); }; // Home: ['/', '/download']
        const pairs = n.properties.filter((p) => p.name && ts.isPropertyAssignment(p)).map((p) => [p.name.getText().replace(/['"]/g, ''), valuesOf(p.initializer)]);
        const hits = pairs.filter(([k, v]) => named.has(k) && v.length && v.every((x) => x.startsWith('/')));
        if (hits.length >= 3 && hits.length >= pairs.length * 0.6) for (const [k, v] of hits) { if (!aliases.has(k)) aliases.set(k, []); aliases.get(k).push(...v); }
      }
      ts.forEachChild(n, visit);
    };
    visit(f);
  }
  for (const r of [...routes]) if (r.via === 'react-navigation' && aliases.has(r.path)) for (const a of aliases.get(r.path)) routes.push({ ...r, path: a, via: 'linking table' });

  // which pages sit inside each layout (route tree, or folder for file-based routers)
  const layoutChildren = new Map();
  const screensByNode = new Map();
  for (const r of routes) if (r.kind === 'screen' && r.decl && r.node) screensByNode.set(r.node, r.decl);
  for (const l of routes.filter((x) => x.kind === 'layout' && x.decl)) {
    const kids = new Set();
    if (l.node) for (const [node, decl] of screensByNode) { for (let p = parentRoute.get(node); p; p = parentRoute.get(p)) if (p === l.node) { kids.add(decl); break; } }
    if (l.dir) for (const r of routes) if (r.kind === 'screen' && r.decl && r.dir && (r.dir === l.dir || r.dir.startsWith(l.dir + '/'))) kids.add(r.decl);
    if (kids.size) { const prev = layoutChildren.get(l.decl) || new Set(); kids.forEach((k) => prev.add(k)); layoutChildren.set(l.decl, prev); }
  }
  routes.layoutChildren = layoutChildren;
  return routes;
}

module.exports = { readRoutes };
