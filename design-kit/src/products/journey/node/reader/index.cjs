// journey: a React / React Native app's journey from its code, in three levels. No running app, no AI.
//   Level 0  sitemap      every page, as a tree
//   Level 1  user flow    page -> page, with the element that does it
//   Level 2  per page     every interactive element and where it ends; with --edge also the page's states
// Every element ends as one of: page | outside | back | opens / closes pop-up | action (no move)
//   | ⚠ needs data | ⚠ not in sitemap | ⚠ kit couldn't follow (each with the reason).
//   node journey.cjs <app folder> [--ts path] [--pages a,b] [--edge] [--json out.json]
const fs = require('fs');
const { loadProject } = require('./project.cjs');
const { createResolver } = require('./values.cjs');
const { indexCode } = require('./code-index.cjs');
const { readRoutes } = require('./routes.cjs');
const { readViewSwitches } = require('./views.cjs');
const { createMatcher } = require('./match.cjs');
const { createPieces } = require('./pieces.cjs');
const { createFollower } = require('./follow.cjs');
const { createWalker } = require('./walk.cjs');
const { report } = require('./report.cjs');

function journey(root, opts = {}) {
  // 1. the code and the sitemap
  const cx = loadProject(root, opts.ts);
  const idx = indexCode(cx);
  const resolver = createResolver(cx);
  const routes = readRoutes(cx, idx, resolver);
  routes.push(...readViewSwitches(cx, idx, resolver).routes);
  // page names: the function's name; when several pages share it (Next.js "Page"), add the address
  const baseName = (d) => (d.name && d.name.getText ? d.name.getText() : cx.rel(d.getSourceFile().fileName).replace(/\.(tsx|ts|jsx|js)$/, ''));
  const firstPath = new Map();
  for (const r of routes) if (r.kind === 'screen' && r.decl && !firstPath.has(r.decl)) firstPath.set(r.decl, r.path);
  const users = new Map();
  for (const d of firstPath.keys()) users.set(baseName(d), (users.get(baseName(d)) || 0) + 1);
  const nameOf = (d) => (users.get(baseName(d)) > 1 && firstPath.has(d) ? `${baseName(d)} ${firstPath.get(d)}` : baseName(d));
  const k = { idx, resolver, routes, matcher: createMatcher(routes), nameOf, navAt: new Map(idx.nav.map((m) => [m.at, m.expr])), backAt: new Set(idx.back), outsideAt: new Set(idx.outside.map((m) => m.at)) };

  // 2. the readers
  const pieces = createPieces(cx, idx);
  const follower = createFollower(cx, k, pieces);
  const layoutsAbove = new Map(); // page fn -> layout fns around it (guards, tab bars)
  for (const [ld, kids] of routes.layoutChildren || []) {
    const lf = pieces.fnOf(ld);
    if (lf) for (const kd of kids) { const kf = pieces.fnOf(kd); if (kf) { if (!layoutsAbove.has(kf)) layoutsAbove.set(kf, []); layoutsAbove.get(kf).push(lf); } }
  }
  const { walkPage, shared } = createWalker(cx, pieces, follower, layoutsAbove);

  // a page that only puts the real screen in place (return <Home user={user} />): the pieces it draws as its whole self
  const wraps = (fn, depth = 0) => {
    if (!fn || depth > 2) return [];
    const { ts } = cx;
    const whole = (e) => {
      e = cx.strip(e);
      if (!e) return [];
      if (ts.isConditionalExpression(e)) return [...whole(e.whenTrue), ...whole(e.whenFalse)];
      while (ts.isJsxElement(e) || ts.isJsxFragment(e)) {
        const kids = e.children.filter((c) => !ts.isJsxText(c) || c.text.trim());
        if (kids.length !== 1 || ts.isJsxText(kids[0]) || ts.isJsxExpression(kids[0])) break;
        e = kids[0];
      }
      const tag = ts.isJsxElement(e) ? e.openingElement.tagName : ts.isJsxSelfClosingElement(e) ? e.tagName : null;
      const piece = tag && pieces.ownPiece(tag);
      return piece && piece !== fn && !pieces.isShared(piece) ? [pieces.pieceName(piece), ...wraps(piece, depth + 1)] : [];
    };
    return [...new Set(resolver.returnsOf(fn).flatMap(whole))];
  };

  // 3. every page
  const pages = new Map(); // decl -> { name, paths, file }
  for (const r of routes) if (r.kind === 'screen' && r.decl) {
    if (!pages.has(r.decl)) pages.set(r.decl, { name: nameOf(r.decl), paths: [], file: cx.rel(r.decl.getSourceFile().fileName) });
    if (!pages.get(r.decl).paths.includes(r.path)) pages.get(r.decl).paths.push(r.path);
  }
  const wanted = opts.pages ? opts.pages.split(',') : null;
  const result = { root: cx.root, pages: [], shared: [] };
  for (const [decl, p] of pages) {
    if (wanted && !wanted.some((w) => p.name === w || p.file.includes(w))) continue;
    const { rows, states, usesShared } = walkPage(pieces.fnOf(decl));
    const elements = rows.map((r) => ({ element: r.element, label: r.label, at: r.at, ends: follower.verdict(r.out), automatic: !!(r.automatic || r.out.automatic), layout: r.layout || null }));
    result.pages.push({ ...p, wraps: wraps(pieces.fnOf(decl)), elements, states, usesShared });
  }
  result.shared = [...shared.values()].map((r) => ({ piece: r.piece, element: r.element, label: r.label, at: r.at, ends: follower.verdict(r.out) }));
  return result;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
  const flag = (name) => { const i = args.indexOf(name); if (i >= 0) args.splice(i, 1); return i >= 0; };
  const ts = opt('--ts'), pages = opt('--pages'), json = opt('--json'), edge = flag('--edge');
  const res = journey(args[0], { ts, pages });
  console.log(report(res, { edge }));
  if (json) fs.writeFileSync(json, JSON.stringify(res, null, 1));
}
module.exports = { journey };
