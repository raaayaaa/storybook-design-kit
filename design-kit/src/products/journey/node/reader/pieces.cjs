// Small readers about pieces of UI: which function draws a piece, how widely it is used, what words it shows.

const SHARED_MIN = 6; // a piece rendered from this many files is shared (design system, layout, menus)

function createPieces(cx, idx) {
  const { ts } = cx;
  const short = (t, n = 60) => String(t).replace(/\s+/g, ' ').trim().slice(0, n);
  const isUndef = (e) => !e || e.kind === ts.SyntaxKind.NullKeyword || e.getText() === 'undefined';

  // the function behind a declaration: a function, a const holding one, memo(fn) / forwardRef(fn) / useCallback(fn), a class's render
  function fnOf(d, depth = 0) {
    if (!d || depth > 5) return null;
    if (cx.isFn(d)) return d;
    if (ts.isVariableDeclaration(d) && d.initializer) return fnOf(cx.strip(d.initializer), depth + 1);
    if (ts.isCallExpression(d)) { const a = d.arguments.find((x) => cx.isFn(cx.strip(x)) || ts.isCallExpression(cx.strip(x))); return a ? fnOf(cx.strip(a), depth + 1) : null; }
    if (ts.isClassDeclaration(d)) return d.members.find((m) => m.name && m.name.getText() === 'render') || null;
    if (ts.isExportAssignment(d)) return fnOf(cx.declOf(cx.strip(d.expression)) || cx.strip(d.expression), depth + 1);
    return null;
  }
  const declOfCallee = (expr) => cx.declOf(ts.isPropertyAccessExpression(expr) ? expr.name : expr); // also for tags: <Menu.Item>
  const ownFn = (expr) => { const d = declOfCallee(expr); return d && cx.isOwnCode(d) ? fnOf(d) : null; };
  const ownPiece = (tag) => { const d = declOfCallee(tag); return d && cx.isOwnCode(d) && !cx.inRouter(d) ? fnOf(d) : null; };

  const filesUsing = new Map();
  function isShared(fn) {
    if (!filesUsing.has(fn)) {
      const p = fn.parent;
      const decl = ts.isFunctionDeclaration(fn) ? fn : p && ts.isVariableDeclaration(p) ? p : p && p.parent && ts.isVariableDeclaration(p.parent) ? p.parent : null;
      filesUsing.set(fn, new Set((decl ? idx.refsByDecl.get(decl) || [] : []).map((r) => r.getSourceFile().fileName)).size);
    }
    return filesUsing.get(fn) >= SHARED_MIN;
  }
  const pieceName = (fn) => (fn.name ? fn.name.getText() : fn.parent && fn.parent.name ? fn.parent.name.getText() : fn.parent && fn.parent.parent && fn.parent.parent.name ? fn.parent.parent.name.getText() : 'piece');

  const hasJsx = (n) => { let y = false; const w = (x) => { if (y) return; if (ts.isJsxElement(x) || ts.isJsxSelfClosingElement(x) || ts.isJsxFragment(x)) y = true; else if (!cx.isFn(x)) ts.forEachChild(x, w); }; w(n); return y; };
  const firstTag = (n) => { let t = null; const w = (x) => { if (t) return; if (ts.isJsxOpeningElement(x) || ts.isJsxSelfClosingElement(x)) t = x.tagName.getText(); else ts.forEachChild(x, w); }; w(n); return t; };

  // the words on an element: a label setting, or its own text (not the text of everything inside it)
  const LABELS = ['label', 'title', 'text', 'accessibilityLabel', 'aria-label', 'helpLabel'];
  function labelOf(el) {
    const textOf = (e) => { e = cx.strip(e); if (!e) return null; if (ts.isStringLiteralLike(e)) return e.text; if (ts.isTaggedTemplateExpression(e)) return e.template.getText().replace(/^`|`$/g, ''); if (ts.isCallExpression(e) && e.arguments[0] && ts.isStringLiteralLike(e.arguments[0])) return e.arguments[0].text; return null; };
    for (const a of LABELS) { const t = textOf(cx.jsxValue(cx.jsxAttr(el, a))); if (t) return short(t, 40); }
    const words = [];
    const w = (n, d) => {
      if (words.length > 2 || d > 3) return;
      if (ts.isJsxText(n) && n.text.trim()) words.push(n.text.trim());
      else if (ts.isJsxExpression(n) && n.expression) { const t = textOf(n.expression); if (t) words.push(t); }
      else if (ts.isJsxElement(n)) n.children.forEach((k) => w(k, d + 1));
      else if (ts.isJsxSelfClosingElement(n)) { const t = labelOf(n); if (t) words.push(t); }
    };
    if (ts.isJsxOpeningElement(el)) el.parent.children.forEach((k) => w(k, 0));
    return words.length ? short(words.join(' '), 40) : null;
  }

  return { short, isUndef, fnOf, declOfCallee, ownFn, ownPiece, isShared, pieceName, hasJsx, firstTag, labelOf };
}

module.exports = { createPieces };
