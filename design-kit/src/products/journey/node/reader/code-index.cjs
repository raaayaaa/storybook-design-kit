// One pass over the app's code: who calls what, who refers to what, and every router move, back and outside link.
//   nav      router calls and router links: navigate('X'), push('/x'), <Link to="/x">
//   back     goBack(), router.back(), navigate(-1)
//   outside  Linking.openURL, window.open, location.href =, <a href="https://...">

const BACK = new Set(['goBack', 'back', 'pop', 'popToTop', 'dismiss', 'dismissAll']);
// router functions that do not move anywhere (title, params, listeners, drawer)
const NOT_MOVES = new Set(['setOptions', 'setParams', 'addListener', 'removeListener', 'isFocused', 'canGoBack', 'getParent', 'getState', 'getId', 'preload', 'prefetch', 'refresh', 'toggleDrawer', 'openDrawer', 'closeDrawer', 'jumpTo', 'emit', 'subscribe', 'listen', 'block', 'createHref', 'useBlocker', 'setGlobalState']);
// navigation.dispatch(StackActions.pop()) / dispatch(CommonActions.navigate('X')): the action decides
const ACTION_BACK = /^(StackActions|CommonActions)\.(pop|popToTop|goBack)\b/;
// router helpers that build or read paths, set up routers or are hooks: never a move
const NOT_MOVE_NAMES = /^(use|create|get|is|has|match|resolve|parse|generate|build|extract|format|compile|split|join|to[A-Z])/;

function indexCode(cx) {
  const { ts, checker, files } = cx;
  const callsByDecl = new Map();
  const refsByDecl = new Map();
  const nav = []; // { at, expr }
  const outside = []; // { at, expr }
  const back = []; // goBack(), navigate(-1)
  const add = (m, k, v) => { let a = m.get(k); if (!a) m.set(k, (a = [])); a.push(v); };

  for (const f of files) {
    const visit = (n) => {
      if (ts.isCallExpression(n)) {
        const sig = cx.signature(n);
        const d = sig && sig.declaration;
        if (d) {
          add(callsByDecl, d, n);
          const calleeName = ts.isPropertyAccessExpression(n.expression) ? n.expression.name.text : ts.isIdentifier(n.expression) ? n.expression.text : '';
          const firstArg = n.arguments[0] ? n.arguments[0].getText() : '';
          if (cx.inRouter(d) && NOT_MOVES.has(calleeName)) { /* not a move */ }
          else if (cx.inRouter(d) && calleeName === 'dispatch' && /^(DrawerActions)\./.test(firstArg)) { /* opens a menu */ }
          else if (cx.inRouter(d) && calleeName === 'dispatch' && ACTION_BACK.test(firstArg)) back.push(n);
          else if (cx.inRouter(d) && BACK.has(calleeName) && !n.arguments.length) back.push(n);
          else if (n.arguments.length && /^-\d/.test(n.arguments[0].getText()) && cx.inRouter(d)) back.push(n); // navigate(-1)
          else if (n.arguments.length && cx.inRouter(d) && !NOT_MOVE_NAMES.test(calleeName)) {
            let rt = '';
            try { rt = checker.typeToString(checker.getReturnTypeOfSignature(sig)); } catch {}
            if (!/^string\b/.test(rt)) nav.push({ at: n, expr: n.arguments[0] }); // a path builder returns text; a move does not
          }
          if (cx.isOutsideFn(d)) outside.push({ at: n, expr: n.arguments[0], settings: !n.arguments.length });
        }
      } else if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
        const tag = n.tagName;
        if (ts.isIdentifier(tag) && /^[a-z]/.test(tag.text)) { // <a href="https://...">
          const v = cx.jsxValue(cx.jsxAttr(n, 'href'));
          if (v) outside.push({ at: n, expr: v, onlyExternal: true });
        } else {
          const d = cx.declOf(ts.isPropertyAccessExpression(tag) ? tag.name : tag);
          if (cx.inRouter(d)) { const v = cx.jsxValue(cx.jsxAttr(n, 'to', 'href')); if (v) nav.push({ at: n, expr: v }); }
          else { const v = cx.jsxValue(cx.jsxAttr(n, 'href')); if (v) outside.push({ at: n, expr: v, onlyExternal: true }); } // the app's own link component with a web address
        }
      } else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(n.left)) {
        // window.location.href = '...'
        const left = n.left;
        if (left.name.text === 'href' || left.name.text === 'location') {
          let t = '';
          try { t = checker.typeToString(checker.getTypeAtLocation(left.name.text === 'href' ? left.expression : left)); } catch {}
          if (/^Location$/.test(t)) outside.push({ at: n, expr: n.right });
        }
      } else if (ts.isIdentifier(n)) {
        const p = n.parent;
        const isOwnName = p && p.name === n && (ts.isVariableDeclaration(p) || ts.isFunctionDeclaration(p) || ts.isClassDeclaration(p) || ts.isParameter(p) || ts.isPropertyAssignment(p) || ts.isBindingElement(p) || ts.isMethodDeclaration(p));
        if (!isOwnName) {
          const d = cx.declOf(n);
          if (d && cx.isOwnCode(d)) add(refsByDecl, d, n);
        }
      }
      ts.forEachChild(n, visit);
    };
    visit(f);
  }
  return { callsByDecl, refsByDecl, nav, outside, back };
}

module.exports = { indexCode };
