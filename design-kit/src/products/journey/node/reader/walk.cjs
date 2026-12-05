// Walking a page: start at the page, go down into every piece it draws (carrying what each piece is given),
// list every element that reacts and where it ends, and every state the page can show.
// Pieces used across the app (design system, shared layout) are read once: their own elements go to "shared",
// their states stay with the component's own stories.

const ON_ANY = /^on[A-Z]/;
// passive events (the screen reports something, the user does nothing): shown only when they lead somewhere
const PASSIVE = /^on(Layout|Scroll\w*|Momentum\w*|ContentSizeChange|Focus|Blur|Load\w*|ViewableItemsChanged|EndReached|Refresh|Measure\w*|Animation\w*|Transition\w*|Change|Key\w*|Mouse\w*|Pointer\w*|Hover\w*|Touch\w*|Drag\w*|Error|Success|Ready|Mount|Unmount|Render\w*|State\w*|Index\w*|Height\w*|Width\w*|Size\w*)$/;
const EFFECT = /(^|\.)use(Effect|LayoutEffect|FocusEffect|IsomorphicLayoutEffect)$/;

function createWalker(cx, pieces, follower, layoutsAbove) {
  const { ts } = cx;
  const { short, isUndef, declOfCallee, ownFn, ownPiece, isShared, pieceName, hasJsx, firstTag, labelOf } = pieces;
  const { newOut, follow, objectsOf, addressOf, addAddress, verdict, leadsSomewhere } = follower;
  const shared = new Map(); // where -> row

  // the piece only passes on what its parent gave: listed where it is given
  function forwarded(attr) {
    let v = cx.strip(cx.jsxValue(attr));
    if (v && ts.isConditionalExpression(v)) v = isUndef(cx.strip(v.whenTrue)) ? cx.strip(v.whenFalse) : cx.strip(v.whenTrue);
    if (v && ts.isBinaryExpression(v)) v = cx.strip(v.left);
    if (!v) return false;
    if (/^(props|this\.props)\./.test(v.getText())) return true;
    const d = ts.isIdentifier(v) || ts.isPropertyAccessExpression(v) ? declOfCallee(v) : null;
    if (!d) return false;
    if (ts.isParameter(d)) return true;
    if (!ts.isBindingElement(d)) return false;
    let p = d.parent; while (p && !ts.isParameter(p) && !ts.isVariableDeclaration(p)) p = p.parent;
    return !!p && ts.isParameter(p);
  }
  // a setting whose value is a function (not one that draws): a possible move, whatever it is called
  function isFnValue(v) {
    v = cx.strip(v);
    if (!v) return false;
    if (cx.isFn(v)) return !hasJsx(v);
    if (!ts.isIdentifier(v) && !ts.isPropertyAccessExpression(v)) return false;
    try { const t = cx.checker.getTypeAtLocation(v); return t.getCallSignatures().length > 0 && !/Element|ReactNode|JSX/.test(cx.checker.typeToString(t)); } catch { return false; }
  }
  // what a child piece is given: its settings, bundles unpacked ({...settings}), or the parent's own settings passed along ({...props})
  function settingsFor(el, env, fromPage, owner) {
    const kid = new Map();
    kid.owner = owner;
    const put = (name, expr, e, attr) => { if (!kid.has(name)) kid.set(name, { expr, env: e, fromPage, attr }); };
    for (const a of el.attributes.properties) {
      if (ts.isJsxAttribute(a)) { kid.set(a.name.getText(), { expr: cx.jsxValue(a) || a, env, fromPage, attr: a }); continue; }
      if (!ts.isJsxSpreadAttribute(a)) continue;
      for (const o of objectsOf(a.expression, env, null)) for (const q of o.obj.properties) {
        if (q.name) put(q.name.getText(), cx.propValue(q), o.env, null);
        if (ts.isSpreadAssignment(q)) for (const o2 of objectsOf(q.expression, o.env, null)) for (const q2 of o2.obj.properties) if (q2.name) put(q2.name.getText(), cx.propValue(q2), o2.env, null);
      }
      const se = cx.strip(a.expression);
      const sd = se && ts.isIdentifier(se) ? cx.declOf(se) : null; // {...props} or {...rest} where const { onPress, ...rest } = props
      const isParam = sd && ts.isParameter(sd);
      const isRest = sd && ts.isBindingElement(sd) && sd.dotDotDotToken;
      if (isParam || isRest) { const taken = isRest ? new Set(sd.parent.elements.filter((x) => x !== sd).map((x) => (x.propertyName || x.name).getText())) : new Set(); for (const [k, v] of env) if (!kid.has(k) && !taken.has(k)) kid.set(k, v); }
    }
    return kid;
  }

  const inside = (a, b) => { for (let p = a; p; p = p.parent) if (p === b) return true; return false; }; // written inside this piece: read with it
  // {renderItem(item)} or {items.map((item) => renderItem(item))}: the call's result is put on the screen
  function onScreen(call) {
    for (let p = call.parent, from = call; p; from = p, p = p.parent) {
      if (ts.isJsxExpression(p)) return !ts.isJsxAttribute(p.parent);
      if (ts.isConditionalExpression(p) ? p.condition === from : ts.isCallExpression(p) ? !p.arguments.includes(from) || !/\.(map|flatMap)$/.test(p.expression.getText()) : !(ts.isParenthesizedExpression(p) || ts.isBinaryExpression(p) || ts.isReturnStatement(p) || ts.isBlock(p) || ts.isIfStatement(p) || cx.isFn(p))) return false;
    }
    return false;
  }
  // the same settings, plus what this call gives the function: renderItem(item)
  function withArgs(env, fn, call) {
    const inner = new Map(env);
    inner.owner = env.owner;
    inner.args = new Map(env.args || []);
    fn.parameters.forEach((p, i) => { if (call.arguments[i]) inner.args.set(p, { expr: call.arguments[i], env }); });
    return inner;
  }

  // the same piece given the same things reads the same: one number for settings that are written alike in the same place
  const numbers = new Map(), envNumbers = new WeakMap();
  const numberOf = (key) => { if (!numbers.has(key)) numbers.set(key, numbers.size); return numbers.get(key); };
  const scopes = new Map();
  const scopeOf = (n) => { let p = n; while (p && !cx.isFn(p)) p = p.parent; if (!scopes.has(p)) scopes.set(p, scopes.size); return scopes.get(p); };
  function envNumber(env) {
    if (!env) return -1;
    if (!envNumbers.has(env)) {
      envNumbers.set(env, -2); // guard while computing
      const one = (v) => (v && v.expr ? `${scopeOf(v.expr.parent)}:${v.expr.getText()}:${envNumber(v.env)}:${!!v.fromPage}` : '');
      const given = [...env].map(([name, v]) => `${name}=${one(v)}`).sort();
      const args = [...(env.args || [])].map(([p, v]) => `${p.pos}=${one(v)}`).sort();
      envNumbers.set(env, numberOf([env.owner ? scopeOf(env.owner) : '', ...given, '|', ...args].join('\n')));
    }
    return envNumbers.get(env);
  }

  function readTree(rootFn) {
    const read = new Set();
    const rows = [], states = [], listed = new Set(), usesShared = new Set();
    const keep = (row, sharedIn) => {
      if (!sharedIn || row.out.pageSpecific) return rows.push(row);
      if (!shared.has(row.at)) shared.set(row.at, { ...row, piece: sharedIn });
      usesShared.add(row.at); // this page shows that shared element
    };

    function walk(fn, env, depth, stack, hint, sharedIn) {
      if (!fn || depth > 8 || stack.includes(fn)) return;
      const key = `${scopeOf(fn)}|${envNumber(env)}|${depth}|${hint}|${sharedIn}`;
      if (read.has(key)) return;
      read.add(key);
      stack = [...stack, fn];
      const visit = (n) => {
        if (!sharedIn) readState(n);
        if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) readElement(n);
        if (n !== fn && cx.isFn(n) && n.parent && ts.isJsxExpression(n.parent) && ts.isJsxAttribute(n.parent.parent) && !hasJsx(n)) return; // handler bodies are followed, not walked
        if (ts.isCallExpression(n) && n.arguments[0] && EFFECT.test(n.expression.getText())) { // automatic: on page load / focus
          const out = newOut(); follow(n.arguments[0], env, out);
          if (leadsSomewhere(out)) keep({ element: 'on page load', label: null, at: cx.where(n), out, automatic: true }, sharedIn);
        }
        if (ts.isCallExpression(n)) { const cf = ownFn(n.expression); if (cf && cf !== fn && cf.body && onScreen(n) && !inside(cf, fn) && !stack.includes(cf)) walk(cf, withArgs(env, cf, n), depth + 1, stack, hint, sharedIn); } // useHelpButton(), renderHeader()
        ts.forEachChild(n, visit);
      };
      // states: what this piece shows only sometimes
      function readState(n) {
        if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && hasJsx(n.right) && !hasJsx(n.left)) states.push({ when: short(n.left.getText()), shows: firstTag(n.right) });
        else if (ts.isConditionalExpression(n) && (hasJsx(n.whenTrue) || hasJsx(n.whenFalse)) && !hasJsx(n.condition)) states.push({ when: short(n.condition.getText()), shows: `${firstTag(n.whenTrue) || 'nothing'} / else ${firstTag(n.whenFalse) || 'nothing'}` });
        else if (ts.isIfStatement(n) && hasJsx(n.thenStatement) && /return/.test(n.thenStatement.getText())) states.push({ when: short(n.expression.getText()), shows: firstTag(n.thenStatement) });
      }
      // an element: its link, its handlers, and (if it is the app's own piece) what is inside it
      function readElement(n) {
        const tag = n.tagName;
        const piece = ownPiece(tag);
        const handlers = n.attributes.properties.filter((a) => ts.isJsxAttribute(a) && a.initializer && !forwarded(a) && (ON_ANY.test(a.name.getText()) || isFnValue(cx.jsxValue(a))));
        const linkAttr = cx.jsxAttr(n, 'href', 'to');
        const link = linkAttr && linkAttr.initializer && !forwarded(linkAttr) ? linkAttr : null;
        const label = (handlers.length || link ? labelOf(n) : null) || hint;
        const record = (element, out) => keep({ element, label, at: cx.where(n), out }, sharedIn);
        if (link) {
          const out = newOut();
          const vals = addressOf(cx.jsxValue(link), env, out);
          if (vals.length) addAddress(vals, out); else out.data.push(cx.where(n));
          if (ts.isJsxSelfClosingElement(n) && cx.inRouter(declOfCallee(tag))) out.automatic = true; // <Redirect href> moves as soon as it is drawn
          record(tag.getText(), out);
        }
        for (const h of handlers) {
          const out = newOut();
          follow(cx.jsxValue(h), env, out);
          if (out.via.some((a) => listed.has(a))) continue; // the same element, already listed where the parent gave its handler
          if (out.hidden && verdict(out).kind === 'action') continue; // the page switches this element off
          listed.add(h);
          const userEvent = ON_ANY.test(h.name.getText()) && !PASSIVE.test(h.name.getText());
          if (userEvent || leadsSomewhere(out)) record(`${tag.getText()}.${h.name.getText()}`, out);
        }
        if (!piece && ts.isPropertyAccessExpression(tag)) { // <activeContainer.Component />: which piece shows comes from data
          const td = declOfCallee(tag);
          if (td && cx.isOwnCode(td) && ts.isPropertySignature(td)) record(tag.getText(), Object.assign(newOut(), { fromData: true }));
        }
        if (piece) walk(piece, settingsFor(n, env, !sharedIn, piece), depth + 1, stack, handlers.length || link ? label : hint, sharedIn || (isShared(piece) ? pieceName(piece) : null));
      }
      visit(fn);
    }

    walk(rootFn, new Map(), 0, [], null, null);
    return { rows, states, usesShared };
  }

  const layouts = new Map(); // layout -> what it draws: read once, shown on every page inside it
  function walkPage(pageFn) {
    const { rows, states, usesShared } = readTree(pageFn);
    for (const lf of layoutsAbove.get(pageFn) || []) {
      if (!layouts.has(lf)) { const l = readTree(lf); for (const r of l.rows) r.layout = pieceName(lf); layouts.set(lf, l); }
      const l = layouts.get(lf);
      rows.push(...l.rows); states.push(...l.states); l.usesShared.forEach((a) => usesShared.add(a));
    }
    const seen = new Set();
    return { rows, usesShared: [...usesShared], states: states.filter((s) => { const key = `${s.when}|${s.shows}`; if (seen.has(key)) return false; seen.add(key); return true; }) };
  }

  return { walkPage, shared };
}

module.exports = { createWalker };
