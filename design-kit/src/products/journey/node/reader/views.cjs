// Part 4b: screens chosen by one value instead of an address.
//   render:  switch (this.state.view) { case Views.Login: return <Login/> }   or   if (view === 'login') ...
//   moves:   this.setState({ view: Views.Register })   or   setView('register')
// A value that picks 3+ different components is a view switch. Its options are screens ('view:<key>=<value>').
// A move's starting screen: the screen whose props receive the handler (<Login onRegister={this.onRegister}/>),
// or the screens that send the action the handler listens to (dispatch({ action: 'start_registration' })).

const MIN_OPTIONS = 3;

function readViewSwitches(cx, idx, resolver) {
  const { ts } = cx;
  const switches = new Map(); // id -> { owner, key, options: Map(value -> decl) }
  const topOf = (n) => { let o = n; while (o.parent && !ts.isSourceFile(o.parent)) o = o.parent; return ts.isVariableStatement(o) ? o.declarationList.declarations[0] : o; };

  // which state value does this expression read? this.state.view | view (from this.state or useState)
  function keyOf(e) {
    e = cx.strip(e);
    if (!e) return null;
    if (ts.isPropertyAccessExpression(e)) {
      const base = cx.strip(e.expression);
      if (ts.isPropertyAccessExpression(base) && base.name.text === 'state') return e.name.text;
      if (ts.isPropertyAccessExpression(base) && base.name.text === 'props') return `props:${e.name.text}`;
      return null;
    }
    if (ts.isIdentifier(e)) {
      const d = cx.declOf(e);
      if (!d) return null;
      if (ts.isBindingElement(d)) {
        const init = d.parent && d.parent.parent && d.parent.parent.initializer;
        if (init && ts.isPropertyAccessExpression(cx.strip(init)) && cx.strip(init).name.text === 'state') return (d.propertyName || d.name).getText();
        if (init && ts.isPropertyAccessExpression(cx.strip(init)) && cx.strip(init).name.text === 'props') return `props:${(d.propertyName || d.name).getText()}`;
        if (ts.isArrayBindingPattern(d.parent) && d.parent.elements[0] === d && init && ts.isCallExpression(init)) return `hook:${d.name.getText()}`; // const [view, setView] = useState()
      }
    }
    return null;
  }
  const firstComponent = (node) => {
    let found = null;
    const walk = (n) => {
      if (found) return;
      if (ts.isJsxSelfClosingElement(n) || ts.isJsxOpeningElement(n)) {
        const tag = n.tagName;
        if (!(ts.isIdentifier(tag) && /^[a-z]/.test(tag.text))) {
          const d = cx.declOf(ts.isPropertyAccessExpression(tag) ? tag.name : tag);
          if (d && cx.isOwnCode(d)) { found = d; return; }
        }
      }
      if (!cx.isFn(n)) ts.forEachChild(n, walk);
    };
    walk(node);
    return found;
  };
  const add = (owner, key, valueExpr, branch) => {
    const comp = firstComponent(branch);
    if (!comp) return;
    const id = `${cx.where(owner)}#${key}`;
    if (!switches.has(id)) switches.set(id, { owner, key, options: new Map() });
    for (const v of resolver.evaluate(valueExpr).values) if (!switches.get(id).options.has(v)) switches.get(id).options.set(v, comp);
  };

  for (const f of cx.files) {
    const visit = (n) => {
      if (ts.isSwitchStatement(n)) {
        const key = keyOf(n.expression);
        if (key) for (const c of n.caseBlock.clauses) if (ts.isCaseClause(c)) add(topOf(n), key, c.expression, c);
      }
      if (ts.isIfStatement(n) && ts.isBinaryExpression(n.expression) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken].includes(n.expression.operatorToken.kind)) {
        const { left, right } = n.expression;
        const key = keyOf(left) || keyOf(right);
        if (key) add(topOf(n), key, keyOf(left) ? right : left, n.thenStatement);
      }
      if (ts.isConditionalExpression(n) && ts.isBinaryExpression(cx.strip(n.condition))) {
        const b = cx.strip(n.condition);
        const key = keyOf(b.left) || keyOf(b.right);
        if (key) add(topOf(n), key, keyOf(b.left) ? b.right : b.left, n.whenTrue);
      }
      ts.forEachChild(n, visit);
    };
    visit(f);
  }

  const routes = [];
  const moves = [];
  for (const sw of switches.values()) {
    const comps = new Set(sw.options.values());
    if (comps.size < MIN_OPTIONS) continue;
    const name = (v) => `view:${sw.key.replace(/^(hook|props):/, '')}=${v}`;
    const stateKey = sw.key.replace(/^props:/, '');
    for (const [v, d] of sw.options) routes.push({ path: name(v), decl: d, kind: 'screen', via: 'view switch' });

    // where the value is set, inside the owner
    const setters = [];
    const visit = (n) => {
      if (ts.isObjectLiteralExpression(n) && ts.isCallExpression(n.parent)) { // this.setState({ view: X })
        const p = cx.prop(n, stateKey);
        if (p) setters.push({ node: n.parent, expr: cx.propValue(p) });
      }
      if (sw.key.startsWith('hook:') && ts.isCallExpression(n) && n.arguments[0]) {
        const d = cx.declOf(n.expression);
        if (d && ts.isBindingElement(d) && ts.isArrayBindingPattern(d.parent) && d.parent.elements[1] === d && d.parent.elements[0].name && `hook:${d.parent.elements[0].name.getText()}` === sw.key) setters.push({ node: n, expr: n.arguments[0] });
      }
      ts.forEachChild(n, visit);
    };
    if (sw.key.startsWith('props:')) { // the value comes from the parent: look where the parent sets it
      const ownerDecl = ts.isClassDeclaration(sw.owner) || ts.isFunctionDeclaration(sw.owner) || ts.isVariableDeclaration(sw.owner) ? sw.owner : null;
      const parents = new Set((idx.refsByDecl.get(ownerDecl) || []).filter((r) => ts.isJsxOpeningElement(r.parent) || ts.isJsxSelfClosingElement(r.parent)).map(topOf));
      parents.forEach((p) => visit(p));
    } else visit(sw.owner);

    for (const s of setters) {
      const targets = [...resolver.evaluate(s.expr).values].filter((v) => sw.options.has(v));
      if (!targets.length) continue;
      const start = startScreens(s.node, sw);
      moves.push({ at: s.node, values: targets.map(name), kind: 'page', fromDecls: start.decls, fromSites: start.sites });
    }
  }
  return { routes, moves, switches: [...switches.values()].filter((s) => new Set(s.options.values()).size >= MIN_OPTIONS).length };

  // the screens a setter runs from
  function startScreens(node, sw) {
    const comps = new Set(sw.options.values());
    const out = new Set();
    const sites = [];
    // 0. written inline in a screen's props: <ConfirmView onConfirm={() => this.setState(...)} />
    for (let p = node.parent, i = 0; p && i < 8; p = p.parent, i++) {
      if (ts.isJsxAttribute(p)) {
        const el = p.parent.parent;
        const d = cx.declOf(ts.isPropertyAccessExpression(el.tagName) ? el.tagName.name : el.tagName);
        if (d && comps.has(d)) out.add(d);
        break;
      }
      if (ts.isClassDeclaration(p) || ts.isSourceFile(p)) break;
    }
    // 1. the handler is passed to a screen: <Login onRegister={this.onRegister} />
    let fn = node; while (fn && !(cx.isFn(fn) || ts.isPropertyDeclaration(fn)) ) fn = fn.parent;
    let holder = fn;
    while (holder && holder.parent && (ts.isCallExpression(holder.parent) || ts.isParenthesizedExpression(holder.parent))) holder = holder.parent;
    const nameNode = holder && holder.parent && (ts.isPropertyDeclaration(holder.parent) || ts.isVariableDeclaration(holder.parent)) ? holder.parent.name : fn && (ts.isMethodDeclaration(fn) || ts.isPropertyDeclaration(fn) || ts.isFunctionDeclaration(fn)) ? fn.name : null;
    if (nameNode) {
      const methodName = nameNode.getText();
      const look = (n) => {
        if (ts.isJsxAttribute(n) && n.initializer) {
          const v = cx.jsxValue(n);
          const txt = v && v.getText();
          if (txt && (txt === `this.${methodName}` || txt === methodName || txt.includes(`this.${methodName}(`) || txt.includes(`${methodName}(`))) {
            const el = n.parent.parent;
            const d = cx.declOf(ts.isPropertyAccessExpression(el.tagName) ? el.tagName.name : el.tagName);
            if (d && comps.has(d)) out.add(d);
          }
        }
        ts.forEachChild(n, look);
      };
      look(sw.owner);
    }
    return { decls: out, sites };
  }
}

module.exports = { readViewSwitches };
