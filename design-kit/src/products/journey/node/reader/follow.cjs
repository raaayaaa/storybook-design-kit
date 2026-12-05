// Following a handler to where it ends: like a developer's Cmd-click, through the app's own functions, hooks,
// objects, lists, helpers and context, until it reaches a router move, a back, an outside link, a pop-up, or nothing.
//
// env: what the parent piece wrote for each setting: name -> { expr, env, fromPage, attr }
//   fromPage  written outside shared pieces (so the element is specific to this page)
//   attr      the attribute it came from (an element handed down is listed once, where the parent gave it)
//
// A result ("out") collects what the trail reached; verdict() turns it into one answer.

const OPENS = /\.(open|show|present|expand)$/;
const CLOSES = /\.(close|dismiss|hide|collapse)$/;
const MAX_STEPS = 12; // how far a list or an object is followed: a menu's section, its items, the piece that draws one
const PROPS = /^(props|this\.props)$/;
const LIST_CALL = /^(map|forEach|flatMap)$/;
const SAME_ITEMS = /^(filter|sort|toSorted|slice|reverse|toReversed)$/;
const ROUTER_BACK = /^(back|goBack|pop|dismiss)$/;

function createFollower(cx, k, pieces) {
  const { ts } = cx;
  const { idx, resolver, routes, matcher, nameOf, navAt, backAt, outsideAt } = k;
  const { short, isUndef, fnOf, declOfCallee } = pieces;

  // ---------- small shared steps ----------
  const newOut = () => ({ pages: new Set(), data: [], notInMap: [], lost: [], back: false, outside: false, opens: false, closes: false, pageSpecific: false, via: [], fromData: false, hidden: false, automatic: false });
  const keyOf = (d) => (d.propertyName || d.name).getText();
  // is this declaration one of the settings of the function the env belongs to (its parameter, or destructured from it)?
  function ownsSetting(d, env) {
    if (!env.owner) return true; // settings written by hand (context values, page root)
    if (!d) return true; // props.x: the parent's setting
    let p = d; while (p && !ts.isParameter(p)) { if (ts.isVariableDeclaration(p) || cx.isFn(p)) break; p = p.parent; }
    if (p && ts.isParameter(p)) return p.parent === env.owner;
    if (p && ts.isVariableDeclaration(p) && p.initializer && /^(props|this\.props)$/.test(cx.strip(p.initializer).getText())) { let f = p.parent; while (f && !cx.isFn(f)) f = f.parent; return f === env.owner; }
    return false;
  }
  // the name a parent could have given: onPress, or props.onPress
  const settingName = (e) => (ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) && PROPS.test(e.expression.getText()) ? e.name.text : null);
  // read a setting the parent gave, and note where it came from
  function fromEnv(name, env, out, via = true) {
    const v = env.get(name);
    if (out) { if (v.fromPage) out.pageSpecific = true; if (via && v.attr) out.via.push(v.attr); }
    return v;
  }
  // a destructured name's owner: the function parameter or the const it comes from
  const holderOf = (d) => { let p = d.parent; while (p && !ts.isParameter(p) && !ts.isVariableDeclaration(p)) p = p.parent; return p; };
  // item in list.map((item) => ...): the list call
  const listCallOf = (paramDecl) => { const cb = paramDecl && ts.isParameter(paramDecl) ? paramDecl.parent : null; const call = cb && cb.parent; return call && ts.isCallExpression(call) && ts.isPropertyAccessExpression(call.expression) && LIST_CALL.test(call.expression.name.text) ? call : null; };
  // renderItem(item): what the call gave that parameter (the walker notes it when it goes into a function that draws)
  const argOf = (d, env) => (d && env.args && ts.isParameter(d) ? env.args.get(d) : null);
  const shorthandValue = (d) => { try { return cx.declOfSym(cx.checker.getShorthandAssignmentValueSymbol(d)); } catch { return d; } };
  // what an app's own helper returns when called here, with its arguments filled in
  function callReturns(call, env, out, depth) {
    const fd = declOfCallee(call.expression);
    const fn = fd && cx.isOwnCode(fd) ? fnOf(fd) : null;
    if (!fn || !fn.parameters) return null;
    const callEnv = new Map();
    callEnv.owner = fn;
    fn.parameters.forEach((p, i) => {
      const arg = call.arguments[i];
      if (!arg) return;
      if (ts.isIdentifier(p.name)) callEnv.set(p.name.text, { expr: arg, env, fromPage: true, attr: null });
      if (ts.isObjectBindingPattern(p.name)) { const o = objectsOf(arg, env, out, depth + 1)[0]; for (const el of p.name.elements) { const q = o && cx.prop(o.obj, keyOf(el)); if (q) callEnv.set(el.name.getText(), { expr: cx.propValue(q), env, fromPage: true, attr: null }); } }
    });
    const rets = [];
    if (fn.body && !ts.isBlock(fn.body)) rets.push(fn.body);
    else { const w = (n) => { if (ts.isReturnStatement(n) && n.expression) rets.push(n.expression); if (!cx.isFn(n) || n === fn) ts.forEachChild(n, w); }; w(fn); }
    return { rets, env: callEnv };
  }
  // a hook returning { key: fn }: the function behind key
  function fromReturn(fn, key) {
    const pick = (o) => { const p = cx.prop(o, key); if (!p) return null; if (ts.isShorthandPropertyAssignment(p)) return fnOf(shorthandValue(p)); const v = cx.propValue(p); return cx.isFn(v) ? v : fnOf(cx.declOf(v)); }; // { goTo } or { goTo: fn }
    if (fn.body && !ts.isBlock(fn.body) && ts.isObjectLiteralExpression(cx.strip(fn.body))) return pick(cx.strip(fn.body));
    let found = null;
    const w = (n) => { if (found) return; if (ts.isReturnStatement(n) && n.expression && ts.isObjectLiteralExpression(cx.strip(n.expression))) found = pick(cx.strip(n.expression)); if (!cx.isFn(n) || n === fn) ts.forEachChild(n, w); };
    w(fn);
    return found;
  }
  const fieldOf = (objs, key) => objs.map((o) => ({ q: cx.prop(o.obj, key), env: o.env })).filter((x) => x.q).map((x) => ({ expr: cx.propValue(x.q), env: x.env }));

  // a call that opens or closes a pop-up: control.open() on the app's own control, or setOpen(true) on a useState
  // whose value is given to an element's open / visible / isOpen / show setting. Library calls (Keyboard.dismiss) are not pop-ups.
  const VISIBLE_ATTR = /^(open|visible|isOpen|isVisible|show|opened|presented)$/;
  const popupMemo = new Map();
  function controlsVisibility(setterDecl) { // const [open, setOpen] = useState(): is `open` given to a visible/open setting?
    if (popupMemo.has(setterDecl)) return popupMemo.get(setterDecl);
    const pattern = setterDecl.parent, valueEl = pattern && ts.isArrayBindingPattern(pattern) ? pattern.elements[0] : null;
    let yes = false;
    if (valueEl && ts.isBindingElement(valueEl)) for (const r of idx.refsByDecl.get(valueEl) || []) { let p = r.parent; for (let i = 0; p && i < 4 && !yes; i++, p = p.parent) if (ts.isJsxAttribute(p) && VISIBLE_ATTR.test(p.name.getText())) yes = true; if (yes) break; }
    popupMemo.set(setterDecl, yes);
    return yes;
  }
  function popupCall(n) {
    const callee = cx.strip(n.expression);
    const arg = n.arguments[0] ? n.arguments[0].getText() : '';
    if (ts.isPropertyAccessExpression(callee)) {
      const recv = cx.declOf(ts.isPropertyAccessExpression(callee.expression) ? callee.expression.name : callee.expression);
      if (recv && cx.isOwnCode(recv)) { if (OPENS.test(callee.getText())) return 'open'; if (CLOSES.test(callee.getText())) return 'close'; }
      return null;
    }
    const d = ts.isIdentifier(callee) ? cx.declOf(callee) : null;
    if (d && ts.isBindingElement(d) && ts.isArrayBindingPattern(d.parent) && d.parent.elements[1] === d && controlsVisibility(d)) return /^(true|!)/.test(arg) ? 'open' : arg === 'false' ? 'close' : 'open';
    return null;
  }

  // ---------- values: objects, lists, context ----------
  // the object literals an expression can be: written here, handed in, a const, a list item, a field, a helper's result, a context value
  function objectsOf(expr, env, out, depth = 0) {
    const e = cx.strip(expr);
    if (!e || depth > MAX_STEPS) return [];
    if (ts.isObjectLiteralExpression(e)) return [{ obj: e, env }];
    if (ts.isConditionalExpression(e)) return [...objectsOf(e.whenTrue, env, out, depth + 1), ...objectsOf(e.whenFalse, env, out, depth + 1)];
    const name = settingName(e);
    const d = ts.isIdentifier(e) ? cx.declOf(e) : null;
    if (name && env.has(name) && (ts.isPropertyAccessExpression(e) || ((!d || ts.isParameter(d) || ts.isBindingElement(d)) && ownsSetting(d, env)))) { const v = fromEnv(name, env, out); return objectsOf(v.expr, v.env, out, depth + 1); }
    const arg = argOf(d, env);
    if (arg) return objectsOf(arg.expr, arg.env, out, depth + 1);
    const list = listCallOf(d);
    if (list) return d.parent.parameters[0] === d ? arraysOf(list.expression.expression, env, out, depth + 1).flatMap((arr) => arr.elements.flatMap((el) => objectsOf(el, arr.env, out, depth + 1))) : [];
    if (d && ts.isVariableDeclaration(d) && d.initializer && cx.isOwnCode(d)) return objectsOf(d.initializer, env, out, depth + 1);
    if (d && ts.isBindingElement(d)) { // const { expansion } = something
      const p = holderOf(d);
      if (p && ts.isVariableDeclaration(p) && p.initializer) return fieldOf(objectsOf(p.initializer, env, out, depth + 1), keyOf(d)).flatMap((f) => objectsOf(f.expr, f.env, out, depth + 1));
    }
    if (ts.isPropertyAccessExpression(e) && !name) return fieldOf(objectsOf(e.expression, env, out, depth + 1), e.name.text).flatMap((f) => objectsOf(f.expr, f.env, out, depth + 1)); // item.edit
    if (ts.isCallExpression(e) && /(^|\.)use(Context)?$/.test(e.expression.getText()) && e.arguments[0]) return providedValues(e.arguments[0], out, depth); // useContext(Ctx)
    if (ts.isCallExpression(e)) { const c = callReturns(e, env, out, depth); if (c) return c.rets.flatMap((r) => objectsOf(r, c.env, out, depth + 1)); }
    return [];
  }
  // what the app puts into a context: <Ctx.Provider value={...}> or <Ctx value={...}>
  function providedValues(ctxExpr, out, depth) {
    const cd = cx.declOf(cx.strip(ctxExpr));
    if (!cd || !cx.isOwnCode(cd)) return [];
    const res = [];
    for (const r of idx.refsByDecl.get(cd) || []) {
      const el = ts.isPropertyAccessExpression(r.parent) && r.parent.name.text === 'Provider' ? r.parent.parent : r.parent;
      if (el && (ts.isJsxOpeningElement(el) || ts.isJsxSelfClosingElement(el))) { const v = cx.jsxAttr(el, 'value'); if (v) res.push(...objectsOf(cx.jsxValue(v), new Map(), out, depth + 1)); }
    }
    return res;
  }
  function arraysOf(expr, env, out, depth = 0) {
    const e = cx.strip(expr);
    if (!e || depth > MAX_STEPS) return [];
    if (ts.isArrayLiteralExpression(e)) return [Object.assign(e, { env })];
    const name = settingName(e);
    if (name && env.has(name) && (ts.isPropertyAccessExpression(e) || ownsSetting(cx.declOf(e), env))) { const v = fromEnv(name, env, out, false); return arraysOf(v.expr, v.env, out, depth + 1); }
    const d = ts.isIdentifier(e) ? cx.declOf(e) : null;
    const arg = argOf(d, env);
    if (arg) return arraysOf(arg.expr, arg.env, out, depth + 1);
    if (d && ts.isVariableDeclaration(d) && d.initializer) return arraysOf(d.initializer, env, out, depth + 1);
    if (ts.isConditionalExpression(e)) return [...arraysOf(e.whenTrue, env, out, depth + 1), ...arraysOf(e.whenFalse, env, out, depth + 1)];
    if (ts.isPropertyAccessExpression(e)) return fieldOf(objectsOf(e.expression, env, out, depth + 1), e.name.text).flatMap((f) => arraysOf(f.expr, f.env, out, depth + 1)); // section.items
    if (ts.isCallExpression(e)) {
      const callee = e.expression;
      if (ts.isPropertyAccessExpression(callee) && SAME_ITEMS.test(callee.name.text)) return arraysOf(callee.expression, env, out, depth + 1); // items.filter(...)
      if (/(^|\.)useMemo$/.test(callee.getText()) && e.arguments[0] && cx.isFn(e.arguments[0])) return resolver.returnsOf(e.arguments[0]).flatMap((r) => arraysOf(r, env, out, depth + 1));
      const c = callReturns(e, env, out, depth); // useMenuItems()
      if (c) return c.rets.flatMap((r) => arraysOf(r, c.env, out, depth + 1));
    }
    return [];
  }

  // ---------- addresses ----------
  // item.path, where item is an item of a list the app writes: every item's path
  function itemValues(e, env, out, depth) {
    if (!ts.isPropertyAccessExpression(e) || depth > 6) return [];
    return fieldOf(objectsOf(e.expression, env, out, depth), e.name.text).flatMap((f) => [...resolver.evaluate(f.expr).values]).filter((v) => v && !/^(\?|:x)$/.test(v));
  }
  // an address: written here, handed in, a field of an object the app builds, a helper's result, the router's { pathname } form
  function addressOf(expr, env, out, depth = 0) {
    const e = cx.strip(expr);
    if (!e || depth > 6) return [];
    const plain = [...resolver.evaluate(e).values].filter((v) => v !== '?' && !/^:x$/.test(v));
    // an address with an unknown piece: '/settings/' + item.path, read again with the items' own values
    const full = depth < 4 && (!plain.some(Boolean) || plain.some((v) => v.includes(':x'))) ? [...resolver.evaluate(e, (x) => itemValues(x, env, out, depth + 1)).values].filter((v) => v && !v.includes(':x')) : [];
    // a piece only known at runtime stays (/object/:x), unless the items filled it in
    const filled = (v) => full.some((f) => new RegExp(`^${v.split(':x').map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]+')}$`).test(f));
    const direct = [...new Set([...full, ...plain.filter((v) => !(full.length && v.includes(':x') && filled(v)))])];
    if (direct.length) return direct;
    if (ts.isConditionalExpression(e)) return [...addressOf(e.whenTrue, env, out, depth + 1), ...addressOf(e.whenFalse, env, out, depth + 1)];
    const name = settingName(e);
    if (name) {
      let d = ts.isIdentifier(e) ? cx.declOf(e) : null;
      if (d && ts.isShorthandPropertyAssignment(d)) d = shorthandValue(d); // { pathname }
      if (env.has(name) && (ts.isPropertyAccessExpression(e) || ((!d || ts.isBindingElement(d) || ts.isParameter(d)) && ownsSetting(d, env)))) { const v = fromEnv(name, env, out, false); return addressOf(v.expr, v.env, out, depth + 1); }
    }
    if (ts.isObjectLiteralExpression(e)) { const q = cx.prop(e, 'pathname', 'path', 'href', 'to', 'screen', 'name'); return q ? addressOf(cx.propValue(q), env, out, depth + 1) : []; }
    if (ts.isCallExpression(e)) { const c = callReturns(e, env, out, depth); if (c) return c.rets.flatMap((r) => addressOf(r, c.env, out, depth + 1)); }
    if (ts.isPropertyAccessExpression(e)) { // topicHrefs.gettingStarted, item.href
      const base = settingName(cx.strip(e.expression));
      if (base && env.has(base) && isUndef(cx.strip(env.get(base).expr))) return []; // handed in as null: no address
      const vals = fieldOf(objectsOf(e.expression, env, out), e.name.text).flatMap((f) => addressOf(f.expr, f.env, out, depth + 1));
      if (vals.length) return vals;
    }
    return direct;
  }
  // '/help-support/:x' -> every page whose address fits
  function pagesLike(v) {
    const segs = (p) => p.split(/[?#]/)[0].replace(/\/\([^/)]*\)/g, '').split('/').filter(Boolean);
    const vs = segs(v);
    if (!vs.some((x) => !x.includes(':x'))) return []; // '/:x' fits almost anything: not a match
    const names = new Set();
    for (const r of routes) if (r.kind === 'screen' && r.decl && r.path.startsWith('/')) {
      const rs = segs(r.path);
      const fits = rs.length === vs.length && rs.every((x, i) => x === vs[i] || vs[i].includes(':x') || x.startsWith(':') || x.startsWith('['));
      if (fits && rs.some((x, i) => x === vs[i])) names.add(nameOf(r.decl)); // at least one fixed word in common
    }
    return [...names];
  }
  function addAddress(values, out) {
    for (const v of values) {
      if (/^([a-z][a-z+.-]*:|\/\/)/i.test(v)) { out.outside = true; continue; }
      if (v.startsWith('#')) continue; // same page
      const m = matcher.match(v);
      if (m.decl) { out.pages.add(nameOf(m.decl)); continue; }
      const can = v.includes(':x') ? pagesLike(v) : [];
      if (can.length === 1) out.pages.add(can[0]);
      else if (can.length > 1) out.lost.push(`the address ${v} fits ${can.length} pages (${can.slice(0, 3).join(', ')}…); which one comes at runtime`);
      else if (v === '?' || /:x|target unknown/.test(m.placeholder || v)) out.data.push(v);
      else out.notInMap.push(v);
    }
  }

  // ---------- handlers ----------
  // what a handler name stands for; one step of the trail
  function lookup(e, env, out) {
    e = cx.strip(e);
    if (!e) return null;
    if (cx.isFn(e)) return { fn: e, env };
    const lostAs = (why) => ({ lost: `"${short(e.getText(), 30)}" ${why}` });
    let propName = ts.isPropertyAccessExpression(e) && PROPS.test(e.expression.getText()) ? e.name.text : null;

    if (!propName && ts.isPropertyAccessExpression(e)) { // retry.onPress, where retry = { label, onPress } written here, handed in, or built
      const base = cx.strip(e.expression);
      const baseName = settingName(base);
      if (baseName && env.has(baseName) && isUndef(cx.strip(env.get(baseName).expr))) return { nothing: true, hidden: true }; // retry={null}: not on this page
      const objs = objectsOf(base, env, out);
      if (objs.length) { const many = fieldOf(objs, e.name.text); return many.length ? { many } : { nothing: true }; }
      const bd = ts.isIdentifier(base) ? cx.declOf(base) : null;
      if (bd && (ts.isParameter(bd) || ts.isBindingElement(bd)) && !env.has(base.text)) {
        const p = ts.isParameter(bd) ? bd : holderOf(bd);
        if (p && ts.isParameter(p)) return { nothing: true }; // backButton.onPress, but the parent gives no backButton
        if (p && p.initializer && ts.isCallExpression(cx.strip(p.initializer))) return lostAs(`comes from app-wide state (${short(cx.strip(p.initializer).expression.getText(), 30)})`);
      }
      if (bd && ts.isVariableDeclaration(bd) && bd.initializer && ts.isCallExpression(cx.strip(bd.initializer))) {
        const callee = cx.strip(bd.initializer).expression;
        const hook = fnOf(cx.declOf(callee));
        if (/^use[A-Z]/.test(callee.getText().split('.').pop()) && !hook) return lostAs(`comes from app-wide state (${short(callee.getText(), 30)})`);
        if (cx.isOwnCode(cx.declOf(callee) || callee) && CLOSES.test('.' + e.name.text)) return { closes: true }; // control.close where control = useDialog() (the app's own)
        if (cx.isOwnCode(cx.declOf(callee) || callee) && OPENS.test('.' + e.name.text)) return { opens: true };
        if (!hook || !cx.isOwnCode(hook)) return { library: true };
        const member = fromReturn(hook, e.name.text);
        return member ? { fn: member, env: new Map() } : { wholeHook: hook, name: e.getText() };
      }
    }
    if (!ts.isIdentifier(e) && !ts.isPropertyAccessExpression(e)) return ts.isCallExpression(e) ? { body: e, env } : lostAs('is not something the kit can open');

    let d = cx.declOf(ts.isPropertyAccessExpression(e) ? e.name : e);
    if (ts.isIdentifier(e) && e.parent && ts.isShorthandPropertyAssignment(e.parent)) d = shorthandValue(e.parent); // { label, onPress }
    if (!propName && d && ts.isBindingElement(d)) {
      if (ts.isArrayBindingPattern(d.parent)) return { library: true }; // const [x, setX] = useState()
      const p = holderOf(d);
      const init = p && ts.isVariableDeclaration(p) && p.initializer ? cx.strip(p.initializer) : null;
      if (init && ts.isCallExpression(init)) {
        const hookDecl = cx.declOf(init.expression);
        if (hookDecl && cx.inRouter(hookDecl) && ROUTER_BACK.test(keyOf(d))) return { back: true }; // const { back } = useRouter()
        if (hookDecl && !cx.isOwnCode(hookDecl)) return { library: true };
        const hook = fnOf(hookDecl);
        if (hook) { const member = fromReturn(hook, keyOf(d)); return member ? { fn: member, env: new Map() } : { wholeHook: hook, name: e.getText() }; } // const { goNext } = useFlow()
        return lostAs(`comes from app-wide state (${short(init.expression.getText(), 30)})`);
      }
      if (p && (ts.isParameter(p) || (init && /props$/.test(init.getText())))) propName = keyOf(d);
      else if (init) { // const { onNext } = state
        const many = fieldOf(objectsOf(init, env, out), keyOf(d));
        return many.length ? { many } : lostAs(`is taken out of ${short(init.getText(), 30)}, which the kit cannot read`);
      }
    }
    if (!propName && d && ts.isParameter(d) && ts.isIdentifier(d.name) && env.has(d.name.text) && ownsSetting(d, env)) propName = d.name.text; // a helper's parameter, filled in by its caller
    if (propName) {
      if (!env.has(propName)) return { nothing: true }; // the parent gives no handler: nothing happens
      const v = fromEnv(propName, env, out);
      return lookup(v.expr, v.env, out);
    }
    if (d && cx.isOwnCode(d)) {
      const f = fnOf(d); if (f) return { fn: f, env };
      if (ts.isVariableDeclaration(d) && d.initializer) { const init = cx.strip(d.initializer); if (ts.isIdentifier(init) || ts.isPropertyAccessExpression(init) || ts.isConditionalExpression(init) || ts.isBinaryExpression(init)) return { many: [{ expr: init, env }] }; } // const onSeen = feed.onSeen
      if (ts.isVariableDeclaration(d)) return { library: true };
    }
    if (d && !cx.isOwnCode(d)) return { library: true };
    if (!d) return lostAs('is something the kit cannot see');
    return lostAs('is not something the kit can open');
  }

  function follow(h, env, out, seen = new Set(), depth = 0) {
    const e = cx.strip(h);
    if (isUndef(e)) return;
    if (ts.isConditionalExpression(e)) { follow(e.whenTrue, env, out, seen, depth); follow(e.whenFalse, env, out, seen, depth); return; }
    if (ts.isBinaryExpression(e) && /^(\?\?|\|\||&&)$/.test(e.operatorToken.getText())) { follow(e.right, env, out, seen, depth); if (e.operatorToken.getText() !== '&&') follow(e.left, env, out, seen, depth); return; }
    const list = ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) ? listCallOf(cx.declOf(e.expression)) : null;
    if (list) { // action.onPress inside actions.map((action) => ...)
      const arrs = arraysOf(list.expression.expression, env, out);
      if (!arrs.length) { out.lost.push(`"${short(e.getText(), 30)}" comes from a list the kit cannot read (${short(list.expression.expression.getText(), 30)})`); return; }
      for (const arr of arrs) for (const el of arr.elements) for (const f of fieldOf(objectsOf(el, arr.env, out), e.name.text)) follow(f.expr, f.env, out, seen, depth + 1);
      return;
    }
    if (depth > 12) return;
    const r = lookup(e, env, out);
    if (!r) return;
    if (r.wholeHook) { // read the hook: one place it can go is fine; several means the kit can't tell which one this button uses
      if (seen.has(r.wholeHook)) return;
      seen.add(r.wholeHook);
      const inner = newOut(); scanBody(r.wholeHook, new Map(), inner, seen, depth + 1);
      if (inner.pages.size > 1) { out.lost.push(`"${short(r.name, 30)}" comes from a hook that can go to ${inner.pages.size} pages (${[...inner.pages].slice(0, 3).join(', ')}…); the kit can't tell which this one uses`); return; }
      for (const k of ['back', 'outside', 'opens', 'closes']) out[k] = out[k] || inner[k];
      inner.pages.forEach((p) => out.pages.add(p)); out.data.push(...inner.data); out.lost.push(...inner.lost); out.notInMap.push(...inner.notInMap);
      return;
    }
    if (r.hidden) out.hidden = true;
    if (r.library || r.nothing) return;
    if (r.lost) return void out.lost.push(r.lost);
    if (r.closes) return void (out.closes = true);
    if (r.back) return void (out.back = true);
    if (r.opens) return void (out.opens = true);
    if (r.body) return scanBody(r.body, r.env, out, seen, depth);
    if (r.many) { for (const m of r.many) follow(m.expr, m.env, out, seen, depth + 1); return; }
    if (seen.has(r.fn) || depth > 8) return;
    seen.add(r.fn);
    scanBody(r.fn, r.env, out, seen, depth);
  }
  // read a function's body for moves, pop-ups, and calls the kit can open
  function scanBody(node, env, out, seen, depth) {
    const w = (n) => {
      if (navAt.has(n)) { const vals = addressOf(navAt.get(n), env, out); if (vals.length) addAddress(vals, out); else out.data.push(cx.where(n)); }
      else if (backAt.has(n)) out.back = true;
      else if (outsideAt.has(n)) out.outside = true;
      else if (ts.isCallExpression(n)) {
        const t = n.expression.getText();
        const arg = n.arguments[0] ? n.arguments[0].getText() : '';
        const pop = popupCall(n);
        if (pop === 'open') out.opens = true;
        if (pop === 'close') out.closes = true;
        const callee = cx.strip(n.expression);
        const d = declOfCallee(callee);
        const helper = d && cx.isOwnCode(d) && !ts.isBindingElement(d) ? fnOf(d) : null;
        if (helper && n.arguments.length && !seen.has(n)) { seen.add(n); const c = callReturns(n, env, out, depth); scanBody(helper, c ? c.env : new Map(), out, seen, depth + 1); } // goTo('/x'): read goTo with '/x' filled in
        else if ((d && cx.isOwnCode(d) && (fnOf(d) || ts.isBindingElement(d))) || (!d && ts.isIdentifier(callee) && env.has(callee.text)) || /^props\./.test(t)) follow(callee, env, out, seen, depth + 1);
      }
      ts.forEachChild(n, w);
    };
    w(node);
  }

  function verdict(o) {
    if (o.fromData) return { kind: '⚠ needs data', why: 'which screen shows here comes from data (server content)' };
    if (o.pages.size) return { kind: 'page', to: [...o.pages], ...(o.lost.length || o.data.length ? { partly: o.lost[0] || 'part of the address comes at runtime' } : {}) };
    if (o.outside) return { kind: 'outside' };
    if (o.back) return { kind: 'back' };
    if (o.opens && o.closes) return { kind: 'opens / closes pop-up' };
    if (o.opens) return { kind: 'opens pop-up' };
    if (o.closes) return { kind: 'closes pop-up' };
    if (o.notInMap.length) return { kind: '⚠ not in sitemap', why: o.notInMap[0] };
    if (o.data.length) return { kind: '⚠ needs data', why: 'the address comes at runtime' };
    if (o.lost.length) return { kind: '⚠ kit couldn\'t follow', why: o.lost[0] };
    return { kind: 'action' };
  }
  const leadsSomewhere = (o) => { const v = verdict(o).kind; return v !== 'action' && !v.startsWith('⚠'); };

  return { newOut, follow, objectsOf, addressOf, addAddress, verdict, leadsSomewhere };
}

module.exports = { createFollower };
