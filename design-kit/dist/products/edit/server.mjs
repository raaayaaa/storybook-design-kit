import { createRequire as __kitRequire } from 'node:module'; const require = __kitRequire(import.meta.url);

// src/products/edit/node/save.mjs
import { chmodSync, lstatSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname as dirname3, join as join4, relative as relative3, resolve as resolve3, sep as sep3 } from "node:path";
import { fileURLToPath } from "node:url";

// src/products/edit/node/csf.mjs
import { createRequire } from "node:module";
import { join } from "node:path";
var ts;
var tryLoad = (dir) => {
  try {
    const t = createRequire(join(dir, "noop.js"))("typescript");
    return typeof t?.createSourceFile === "function" ? t : void 0;
  } catch {
    return void 0;
  }
};
var ready = (projectDir, kitDir) => {
  ts ??= tryLoad(projectDir) ?? tryLoad(kitDir);
  return Boolean(ts);
};
var tsApi = () => ts;
var EditError = class extends Error {
};
var parse = (source) => ts.createSourceFile("story.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
var assertParses = (source) => {
  const out = ts.transpileModule(source, {
    reportDiagnostics: true,
    fileName: "story.tsx",
    compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ESNext }
  });
  const bad = out.diagnostics?.find((d) => d.category === ts.DiagnosticCategory.Error);
  if (bad)
    throw new EditError(`The edit would break the file: ${ts.flattenDiagnosticMessageText(bad.messageText, " ")}`);
};
var unwrap = (node) => {
  let n = node;
  while (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isSatisfiesExpression(n) || ts.isNonNullExpression(n))
    n = n.expression;
  return n;
};
var storyObject = (sf, exportName) => {
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st))
      continue;
    for (const decl of st.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || decl.name.text !== exportName)
        continue;
      if (!decl.initializer)
        throw new EditError(`${exportName} has no value.`);
      let inner = unwrap(decl.initializer);
      if (ts.isCallExpression(inner) && ts.isPropertyAccessExpression(inner.expression) && /^(story|extend)$/.test(inner.expression.name.text) && inner.arguments.length === 1)
        inner = unwrap(inner.arguments[0]);
      if (ts.isObjectLiteralExpression(inner))
        return inner;
      throw new EditError(`${exportName} is not a plain object or meta.story({ ... }) (it is built by code), so Storybook cannot edit it. Edit the file by hand.`);
    }
  }
  throw new EditError(`The story export ${exportName} is not in this file as "export const ${exportName} = {...}".`);
};
var propName = (p) => p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? p.name.text : void 0;
var findProp = (obj, name) => {
  let found;
  for (const p of obj.properties)
    if (propName(p) === name)
      found = p;
  return found;
};
var splice = (source, from, to, text) => source.slice(0, from) + text + source.slice(to);
var IDENT = /^[A-Za-z_$][\w$]*$/;
var keyText = (k) => IDENT.test(k) ? k : `'${k.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
var toSource = (value, indent = "", depth = 0) => {
  if (value === null)
    return "null";
  switch (typeof value) {
    case "string":
      return `'${value.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, "\\n").replace(/\r/g, "\\r")}'`;
    case "number":
      if (!Number.isFinite(value))
        throw new EditError("A number that is not finite cannot be saved.");
      return String(value);
    case "boolean":
      return String(value);
    case "object": {
      if (depth > 6)
        throw new EditError("A value nested too deep cannot be saved.");
      const inner = `${indent}  `;
      if (Array.isArray(value)) {
        if (!value.length)
          return "[]";
        const items2 = value.map((v) => toSource(v, inner, depth + 1));
        const one2 = `[${items2.join(", ")}]`;
        return one2.length <= 60 && !one2.includes("\n") ? one2 : `[
${items2.map((i) => `${inner}${i}`).join(",\n")}
${indent}]`;
      }
      const entries = Object.entries(value).filter(([, v]) => v !== void 0);
      if (!entries.length)
        return "{}";
      const items = entries.map(([k, v]) => `${keyText(k)}: ${toSource(v, inner, depth + 1)}`);
      const one = `{ ${items.join(", ")} }`;
      return one.length <= 60 && !one.includes("\n") ? one : `{
${items.map((i) => `${inner}${i}`).join(",\n")}
${indent}}`;
    }
    default:
      throw new EditError(`A ${typeof value} cannot be saved into a stories file.`);
  }
};
var lineIndent = (source, pos) => {
  const start = source.lastIndexOf("\n", pos - 1) + 1;
  return /^[ \t]*/.exec(source.slice(start, pos))?.[0] ?? "";
};
var upsert = (source, sf, obj, name, valueText) => {
  const existing = findProp(obj, name);
  if (existing) {
    if (!ts.isPropertyAssignment(existing))
      throw new EditError(`"${name}" is written in a form Storybook cannot edit (shorthand or method).`);
    return splice(source, existing.initializer.getStart(sf), existing.initializer.getEnd(), valueText);
  }
  const props = obj.properties;
  const prop = `${keyText(name)}: ${valueText}`;
  if (!props.length)
    return splice(source, obj.getStart(sf), obj.getEnd(), `{ ${prop} }`);
  const first = props[0];
  const last = props[props.length - 1];
  const multiline = source.slice(obj.getStart(sf), first.getStart(sf)).includes("\n");
  const afterLast = source.slice(last.getEnd(), obj.getEnd());
  const comma = /^\s*,/.exec(afterLast);
  const at = comma ? last.getEnd() + comma[0].length : last.getEnd();
  if (multiline) {
    const pad = lineIndent(source, first.getStart(sf));
    return comma ? splice(source, at, at, `
${pad}${prop},`) : splice(source, at, at, `,
${pad}${prop}`);
  }
  return comma ? splice(source, at, at, ` ${prop},`) : splice(source, at, at, `, ${prop}`);
};
var removeProp = (source, sf, obj, name) => {
  const p = findProp(obj, name);
  if (!p)
    return source;
  const props = obj.properties;
  const index = props.indexOf(p);
  const start = p.getStart(sf);
  let end = p.getEnd();
  const after = /^\s*,/.exec(source.slice(end, obj.getEnd()));
  if (props.length === 1)
    return splice(source, obj.getStart(sf), obj.getEnd(), "{}");
  if (!after && !source.slice(obj.getStart(sf), obj.getEnd()).includes("\n"))
    return splice(source, props[index - 1].getEnd(), end, "");
  if (after)
    end += after[0].length;
  const lineStart = source.lastIndexOf("\n", start - 1) + 1;
  const lineEnd = source.indexOf("\n", end);
  const alone = !source.slice(lineStart, start).trim() && lineEnd >= 0 && !source.slice(end, lineEnd).trim();
  let out = alone ? splice(source, lineStart, lineEnd + 1, "") : splice(source, start, end, "");
  if (!after) {
    const prev = props[index - 1];
    const comma = /^\s*,/.exec(source.slice(prev.getEnd(), start));
    if (comma)
      out = splice(out, prev.getEnd() + comma[0].length - 1, prev.getEnd() + comma[0].length, "");
  }
  return out;
};
var setStoryArgsLf = (source, exportName, set, remove = []) => {
  let text = source;
  const keys = Object.keys(set);
  if (!keys.length && !remove.length)
    throw new EditError("No args to save.");
  const argsObject = (src) => {
    const sf = parse(src);
    const story = storyObject(sf, exportName);
    const prop = findProp(story, "args");
    if (!prop)
      return { sf, story, args: void 0 };
    if (!ts.isPropertyAssignment(prop))
      throw new EditError("args is written in a form Storybook cannot edit.");
    const inner = unwrap(prop.initializer);
    if (!ts.isObjectLiteralExpression(inner))
      throw new EditError("args is not a plain object (it is built by code), so Storybook cannot edit it. Edit the file by hand.");
    return { sf, story, args: inner };
  };
  const first = argsObject(text);
  if (!first.args) {
    if (!keys.length)
      return text;
    const pad = lineIndent(text, first.story.getStart(first.sf));
    const body = toSource(Object.fromEntries(keys.map((k) => [k, set[k]])), pad);
    text = upsert(text, first.sf, first.story, "args", body);
  } else {
    for (const k of keys) {
      const { sf, args } = argsObject(text);
      text = upsert(text, sf, args, k, toSource(set[k], lineIndent(text, args.getStart(sf))));
    }
    for (const k of remove) {
      const { sf, args } = argsObject(text);
      text = removeProp(text, sf, args, k);
    }
  }
  assertParses(text);
  return text;
};
var setStoryTagsLf = (source, exportName, change) => {
  const sf = parse(source);
  const story = storyObject(sf, exportName);
  const prop = findProp(story, "tags");
  let text;
  if (!prop) {
    const next = change([]);
    if (!next.length)
      return source;
    text = upsert(source, sf, story, "tags", toSource(next));
  } else {
    if (!ts.isPropertyAssignment(prop))
      throw new EditError("tags is written in a form Storybook cannot edit.");
    const list = unwrap(prop.initializer);
    if (!ts.isArrayLiteralExpression(list))
      throw new EditError("tags is not a plain list, so Storybook cannot edit it. Edit the file by hand.");
    const current = [];
    for (const el of list.elements) {
      if (!ts.isStringLiteral(el) && !ts.isNoSubstitutionTemplateLiteral(el))
        throw new EditError("tags holds something that is not a plain string.");
      current.push(el.text);
    }
    const next = change([...current]);
    if (next.join("\0") === current.join("\0"))
      return source;
    const parts = next.map((t) => {
      const at = current.indexOf(t);
      const el = at >= 0 ? list.elements[at] : void 0;
      return el ? source.slice(el.getStart(sf), el.getEnd()) : toSource(t);
    });
    const multiline = source.slice(list.getStart(sf), list.getEnd()).includes("\n");
    const pad = lineIndent(source, list.getStart(sf));
    const body = multiline && parts.length > 1 ? `[
${parts.map((x) => `${pad}  ${x}`).join(",\n")}
${pad}]` : `[${parts.join(", ")}]`;
    text = splice(source, list.getStart(sf), list.getEnd(), body);
  }
  assertParses(text);
  return text;
};
var keepLineEnds = (write) => (source, ...rest) => {
  if (!source.includes("\r\n")) return write(source, ...rest);
  const out = write(source.replace(/\r\n/g, "\n"), ...rest);
  return out.replace(/\r?\n/g, "\r\n");
};
var setStoryArgs = keepLineEnds(setStoryArgsLf);
var setStoryTags = keepLineEnds(setStoryTagsLf);

// src/products/edit/node/markup.mjs
var squash = (s) => s.replace(/\s+/g, " ").trim();
var MARKUP = /\.(?:vue|svelte|html)$/;
var TAG = /<!--[\s\S]*?-->|<(script|style)\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?<\/\1\s*>|<\/?[a-zA-Z](?:"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\}|[^'">{])*>/g;
var SIGNS = { "<": "&lt;", ">": "&gt;", "{": "&#123;", "}": "&#125;", "@": "&#64;", "`": "&#96;", "\\": "&#92;" };
var safe = (s) => s.replace(/&/g, "&amp;").replace(/[<>{}@`\\]/g, (c) => SIGNS[c]);
var locateMarkup = (source, from, to, splice2, display) => {
  const want = squash(from);
  const hits = [];
  const text = (start, end) => {
    const run = source.slice(start, end);
    if (squash(run) !== want) return;
    const body = run.trim();
    const at = start + run.indexOf(body);
    const sp = splice2(body, to);
    hits.push({ start: at + sp.start, end: at + sp.end, with: safe(sp.text), use: null });
  };
  let last = 0;
  for (const m of source.matchAll(TAG)) {
    text(last, m.index);
    last = m.index + m[0].length;
    if (m[0].startsWith("<!--") || m[1]) continue;
    for (const a of m[0].matchAll(/\s([\w-]+)=("|')([\s\S]*?)\2/g)) {
      if (squash(a[3]) !== want || !display.has(a[1].toLowerCase())) continue;
      const at = m.index + a.index + a[0].length - 1 - a[3].length;
      hits.push({ start: at, end: at + a[3].length, with: safe(to).replace(/"/g, "&quot;").replace(/'/g, "&#39;"), use: null });
    }
  }
  text(last, source.length);
  return hits;
};
var scriptsOf = (source) => [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/g)].map((m) => [m.index + m[0].indexOf(">") + 1, m[1]]);

// src/products/edit/node/text.mjs
import { readdirSync } from "node:fs";
import { dirname, extname, join as join2, relative, resolve, sep } from "node:path";
var DISPLAY = /* @__PURE__ */ new Set(["label", "title", "text", "children", "description", "placeholder", "aria-label", "arialabel", "alt", "hint", "subtitle", "heading", "header", "message", "caption", "body", "eyebrow", "unit", "centertext", "action", "cta", "name", "summary", "content"]);
var NON_DISPLAY = /* @__PURE__ */ new Set(["variant", "size", "tone", "icontone", "to", "href", "id", "key", "classname", "style", "testid", "type", "name", "value", "icon", "role", "target", "rel", "src", "srcset", "htmlfor", "for", "color", "align", "direction", "position", "as", "lang", "dir", "autocomplete", "inputmode", "pattern", "accept", "method", "action", "ref", "kind", "status", "mode", "layout"]);
var isSetting = (name) => {
  const n = name.toLowerCase();
  if (n.startsWith("data-")) return true;
  if (n.startsWith("aria-")) return n !== "aria-label" && n !== "aria-description" && n !== "aria-placeholder";
  return NON_DISPLAY.has(n);
};
var LISTS = /* @__PURE__ */ new Set(["lines", "items", "paragraphs", "labels", "texts", "steps", "bullets"]);
var squash2 = (s) => s.replace(/\s+/g, " ").trim();
var LOCK_VALUE_PART = "Part of this text is a value from the code. Change only the words around it.";
var wordsOf = (s) => Array.from(s.matchAll(/\S+/g), (m) => ({ text: m[0], start: m.index ?? 0, end: (m.index ?? 0) + m[0].length }));
var spliceWords = (body, to) => {
  const o = wordsOf(body);
  const n = to.split(/\s+/).filter(Boolean);
  let p = 0;
  while (p < o.length && p < n.length && o[p]?.text === n[p]) p++;
  let q = 0;
  while (q < o.length - p && q < n.length - p && o[o.length - 1 - q]?.text === n[n.length - 1 - q]) q++;
  const mo = o.slice(p, o.length - q);
  const mn = n.slice(p, n.length - q);
  const first = mo[0];
  const last = mo[mo.length - 1];
  if (!first || !last) {
    if (!mn.length) return { start: 0, end: 0, text: "" };
    const prev = o[p - 1];
    if (prev) return { start: prev.end, end: prev.end, text: ` ${mn.join(" ")}` };
    const at = o[0]?.start ?? 0;
    return { start: at, end: at, text: `${mn.join(" ")} ` };
  }
  if (!mn.length) {
    const prev = o[p - 1];
    if (prev) return { start: prev.end, end: last.end, text: "" };
    return { start: first.start, end: o[p + mo.length]?.start ?? last.end, text: "" };
  }
  const text = mn.map((w, i) => i < mn.length - 1 ? w + (i < mo.length - 1 ? body.slice(mo[i]?.end, mo[i + 1]?.start) : " ") : w).join("");
  return { start: first.start, end: last.end, text };
};
var fitTemplate = (parts, shown) => {
  const letters = parts.join("").replace(/[^\p{L}\p{N}]/gu, "").length;
  if (letters < 3 || shown.length < parts.join("").length) return null;
  const first = parts[0] ?? "";
  const last = parts[parts.length - 1] ?? "";
  if (!shown.startsWith(first)) return null;
  const out = [[0, first.length]];
  let cursor = first.length;
  const tailAt = shown.length - last.length;
  for (let k = 1; k < parts.length - 1; k++) {
    const p = parts[k] ?? "";
    const at = shown.indexOf(p, cursor);
    if (at < 0 || at + p.length > tailAt) return null;
    out.push([at, at + p.length]);
    cursor = at + p.length;
  }
  if (tailAt < cursor || !shown.endsWith(last)) return null;
  out.push([tailAt, shown.length]);
  return out;
};
var locateText = (source, from, to) => {
  const ts2 = tsApi();
  const sf = ts2.createSourceFile("file.tsx", source, ts2.ScriptTarget.Latest, true, ts2.ScriptKind.TSX);
  const hits = [];
  const unwrapped = (n) => {
    let x = n;
    while (x.parent && (ts2.isParenthesizedExpression(x.parent) || ts2.isAsExpression(x.parent) || (ts2.isSatisfiesExpression?.(x.parent) ?? false))) x = x.parent;
    return x;
  };
  const defaultName = sf.statements.find((st) => ts2.isExportAssignment(st) && !st.isExportEquals)?.expression;
  const isCsf = !!defaultName && (ts2.isObjectLiteralExpression(unwrappedInner(defaultName)) || ts2.isIdentifier(defaultName) || ts2.isCallExpression(defaultName));
  function unwrappedInner(e) {
    let x = e;
    while (ts2.isParenthesizedExpression(x) || ts2.isAsExpression(x) || (ts2.isSatisfiesExpression?.(x) ?? false)) x = x.expression;
    return x;
  }
  const isStoryObject = (obj) => {
    const at = unwrapped(obj);
    const up = at.parent;
    if (!up) return false;
    if (ts2.isExportAssignment(up)) return true;
    if (ts2.isCallExpression(up) && up.arguments[0] === at && ts2.isPropertyAccessExpression(up.expression) && /^(story|meta|extend)$/.test(up.expression.name.text)) return true;
    if (ts2.isVariableDeclaration(up) && up.initializer === at && ts2.isIdentifier(up.name)) {
      if (defaultName && ts2.isIdentifier(defaultName) && defaultName.text === up.name.text) return true;
      const exported = up.parent?.parent && ts2.isVariableStatement(up.parent.parent) && up.parent.parent.modifiers?.some((m) => m.kind === ts2.SyntaxKind.ExportKeyword);
      return !!exported && isCsf;
    }
    return false;
  };
  const storySetting = (prop) => {
    let key = prop;
    for (let obj = prop.parent; obj && ts2.isObjectLiteralExpression(obj); ) {
      if (isStoryObject(obj)) {
        const name = key.name.getText(sf).replace(/^['"]|['"]$/g, "");
        return name === "args" ? null : name;
      }
      const holder = unwrapped(obj).parent;
      if (!holder || !ts2.isPropertyAssignment(holder)) return null;
      key = holder;
      obj = holder.parent;
    }
    return null;
  };
  const placeOf = (node) => {
    let at = node;
    let up = at.parent;
    const through = (u, child) => ts2.isParenthesizedExpression(u) || ts2.isAsExpression(u) || ts2.isNonNullExpression(u) || ts2.isConditionalExpression(u) && u.condition !== child || ts2.isBinaryExpression(u) && [ts2.SyntaxKind.AmpersandAmpersandToken, ts2.SyntaxKind.BarBarToken, ts2.SyntaxKind.QuestionQuestionToken].includes(u.operatorToken.kind) && (u.right === child || u.operatorToken.kind !== ts2.SyntaxKind.AmpersandAmpersandToken);
    while (up && through(up, at)) {
      at = up;
      up = up.parent;
    }
    if (up && ts2.isJsxExpression(up)) {
      at = up;
      up = up.parent;
    }
    if (!up) return "a value";
    if (ts2.isJsxElement(up) || ts2.isJsxFragment(up)) return null;
    const named = (name) => DISPLAY.has(name.toLowerCase()) ? null : name;
    if (ts2.isJsxAttribute(up)) return isSetting(up.name.getText(sf)) ? up.name.getText(sf) : null;
    if (ts2.isArrayLiteralExpression(up)) {
      const holder = up.parent && ts2.isJsxExpression(up.parent) ? up.parent.parent : up.parent;
      if (holder && ts2.isJsxAttribute(holder) && LISTS.has(holder.name.getText(sf).toLowerCase())) return null;
      return "a value";
    }
    if (ts2.isPropertyAssignment(up)) {
      if (up.initializer !== at) return "a key";
      const setting = storySetting(up);
      return setting ? `the story's ${setting}` : named(up.name.getText(sf).replace(/^['"]|['"]$/g, ""));
    }
    if (ts2.isBinaryExpression(up) || ts2.isCaseClause(up)) return "a comparison";
    return "a value";
  };
  const want = squash2(from);
  const isMarkup = (node) => {
    const up = node.parent;
    if (!up || !(ts2.isNoSubstitutionTemplateLiteral(node) || ts2.isTemplateExpression(node))) return false;
    return ts2.isTaggedTemplateExpression(up) && /^(html|svg)$/.test(up.tag.getText(sf)) || ts2.isPropertyAssignment(up) && up.name.getText(sf) === "template";
  };
  const visit = (node) => {
    const parent = node.parent;
    if (isMarkup(node)) {
      const start = node.getStart(sf) + 1;
      let body = source.slice(start, node.getEnd() - 1);
      const values = node.templateSpans ?? [];
      for (const v of values) body = body.slice(0, v.expression.getStart(sf) - start) + "".repeat(v.expression.getEnd() - v.expression.getStart(sf)) + body.slice(v.expression.getEnd() - start);
      for (const h of locateMarkup(body, from, to, spliceWords, DISPLAY)) hits.push({ ...h, start: h.start + start, end: h.end + start });
      for (const v of values) visit(v.expression);
      return;
    }
    const inModuleSpecifier = parent && (ts2.isImportDeclaration(parent) || ts2.isExportDeclaration(parent) || ts2.isExternalModuleReference(parent));
    if ((ts2.isStringLiteral(node) || ts2.isNoSubstitutionTemplateLiteral(node)) && !inModuleSpecifier) {
      if (node.text === from) {
        const inAttr = parent && ts2.isJsxAttribute(parent);
        const quote = source[node.getStart(sf)];
        let next;
        if (inAttr) next = /["]/.test(to) ? `{${JSON.stringify(to)}}` : `"${to}"`;
        else if (ts2.isNoSubstitutionTemplateLiteral(node)) next = `\`${to.replace(/[\\`]|\$\{/g, (m) => `\\${m}`)}\``;
        else if (quote === "'") next = `'${to.replace(/[\\']/g, (m) => `\\${m}`)}'`;
        else next = JSON.stringify(to);
        hits.push({ start: node.getStart(sf), end: node.getEnd(), with: next, use: placeOf(node) });
      }
    } else if (ts2.isTemplateExpression(node) && !inModuleSpecifier) {
      const pieces = [node.head, ...node.templateSpans.map((sp) => sp.literal)];
      const parts = pieces.map((p) => p.text);
      const at = pieces.every((p) => p.rawText === p.text) ? fitTemplate(parts, want) : null;
      if (at) {
        const use = placeOf(node);
        let i = 0;
        while (i < want.length && i < to.length && want[i] === to[i]) i++;
        let k = 0;
        while (k < want.length - i && k < to.length - i && want[want.length - 1 - k] === to[to.length - 1 - k]) k++;
        const j = want.length - k;
        const added = to.slice(i, to.length - k);
        const home = at.findIndex(([a, b]) => i >= a && j <= b);
        const piece = pieces[home];
        const range = at[home];
        if (!piece || !range) hits.push({ start: 0, end: 0, with: "", use, blocked: LOCK_VALUE_PART });
        else {
          const textStart = piece.getStart(sf) + 1;
          const esc = added.replace(/[\\`]|\$\{/g, (m) => `\\${m}`);
          hits.push({ start: textStart + (i - range[0]), end: textStart + (j - range[0]), with: esc, use });
        }
      }
    } else if (ts2.isJsxText(node)) {
      if (squash2(node.text) === want) {
        const raw = node.getText(sf);
        const lead = raw.length - raw.trimStart().length;
        const body = raw.trim();
        const at = node.getStart(sf) + lead;
        if (/[{}<>&]/.test(to)) hits.push({ start: at, end: at + body.length, with: `{${JSON.stringify(to)}}`, use: null });
        else {
          const sp = spliceWords(body, to);
          hits.push({ start: at + sp.start, end: at + sp.end, with: sp.text, use: null });
        }
      }
    }
    ts2.forEachChild(node, visit);
  };
  visit(sf);
  return hits;
};
var locateIn = (file, source, from, to) => MARKUP.test(file) ? [...locateMarkup(source, from, to, spliceWords, DISPLAY), ...scriptsOf(source).flatMap(([at, code]) => locateText(code, from, to).map((h) => ({ ...h, start: h.start + at, end: h.end + at })))] : locateText(source, from, to);
var EXTS = [".tsx", ".ts", ".jsx", ".js", ".mjs"];
var componentPathOf = (storySource, storyFile) => {
  const ts2 = tsApi();
  const sf = ts2.createSourceFile("story.tsx", storySource, ts2.ScriptTarget.Latest, true, ts2.ScriptKind.TSX);
  let name;
  const find = (node) => {
    if (!name && ts2.isPropertyAssignment(node) && node.name.getText(sf) === "component" && ts2.isIdentifier(node.initializer)) name = node.initializer.text;
    ts2.forEachChild(node, find);
  };
  find(sf);
  if (!name) return null;
  for (const st of sf.statements) {
    if (!ts2.isImportDeclaration(st) || !ts2.isStringLiteral(st.moduleSpecifier)) continue;
    const c = st.importClause;
    const has = c && (c.name?.text === name || c.namedBindings && ts2.isNamedImports(c.namedBindings) && c.namedBindings.elements.some((e) => e.name.text === name));
    if (!has) continue;
    const spec = st.moduleSpecifier.text;
    if (!spec.startsWith(".")) return null;
    const base = resolve(dirname(storyFile), spec);
    return extname(base) ? [base] : [...EXTS.map((e) => base + e), ...EXTS.map((e) => join2(base, `index${e}`))];
  }
  return null;
};
var elementPathsOf = (storySource, storyFile) => {
  const ts2 = tsApi();
  const sf = ts2.createSourceFile("story.tsx", storySource, ts2.ScriptTarget.Latest, true, ts2.ScriptKind.TSX);
  let tag = "";
  const find = (node) => {
    if (!tag && ts2.isPropertyAssignment(node) && node.name.getText(sf) === "component" && ts2.isStringLiteral(node.initializer)) tag = node.initializer.text;
    ts2.forEachChild(node, find);
  };
  find(sf);
  const specs = sf.statements.filter((st) => ts2.isImportDeclaration(st) && ts2.isStringLiteral(st.moduleSpecifier) && st.moduleSpecifier.text.startsWith(".")).map((st) => resolve(dirname(storyFile), st.moduleSpecifier.text));
  return { tag, paths: tag ? specs.flatMap((base) => extname(base) ? [base, `${base.slice(0, -extname(base).length)}.ts`] : EXTS.map((e) => base + e)) : [] };
};
var SKIP = /^(\..*|node_modules|dist|build|storybook-static|coverage)$/;
var LOOK = /\.(?:[cm]?[jt]sx?|json|vue|svelte|html)$/;
var codeFiles = (root, max = 2e4) => {
  const out = [];
  const walk2 = (dir) => {
    let list = [];
    try {
      list = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of list) {
      if (out.length >= max) return;
      if (e.isSymbolicLink()) continue;
      const p = join2(dir, e.name);
      if (e.isDirectory()) {
        if (!SKIP.test(e.name)) walk2(p);
      } else if (LOOK.test(e.name)) out.push(p);
    }
  };
  walk2(root);
  return out;
};
var whereTyped = (root, from, readText2, files = codeFiles(root)) => {
  const found = [];
  for (const p of files) {
    if (readText2(p)?.includes(from)) found.push(relative(root, p).split(sep).join("/"));
    if (found.length >= 3) break;
  }
  return found;
};
var TRANSLATION = /(^|[/\\])(locales?|i18n|translations?|lang|messages|copy)([/\\]|$)|\.(json)$/i;
var whyNot = (where, storyFile) => {
  const others = where.filter((f2) => f2 !== storyFile);
  if (!others.length) return "Made by the code";
  const f = others[0];
  if (TRANSLATION.test(f)) return `Typed in a translation or content file: ${f}`;
  return `Typed in ${f}, outside this screen`;
};
var placeText = (files, from, to, elsewhere) => {
  if (!from.trim()) return { ok: false, error: "There is no text to change." };
  if (/[\r\n]/.test(to)) return { ok: false, error: "The new text has to stay on one line." };
  const found = files.flatMap(([file2, source2]) => locateIn(file2, source2, from, to).map((h2) => ({ file: file2, source: source2, h: h2 })));
  const shown = found.filter((x) => !x.h.use?.startsWith("the story's "));
  const all = shown.length ? shown : found;
  if (all.length > 1) return { ok: false, error: `Typed in ${all.length} places` };
  if (!all.length) return { ok: false, error: elsewhere() };
  const [{ file, source, h }] = all;
  if (h.blocked) return { ok: false, error: h.blocked };
  if (h.use !== null) return { ok: false, error: `Also used as ${h.use.startsWith("a ") ? h.use : `a setting (${h.use})`} in the code` };
  return { ok: true, file, text: source.slice(0, h.start) + h.with + source.slice(h.end) };
};

// src/products/edit/shared.ts
var STYLE_PROPS = ["style", "text", "size", "weight", "background", "padding", "gap", "radius"];
var FAMILY = { text: ["text", "color"], size: ["text", "text"], weight: ["font", "font-weight"], background: ["bg", "color"], radius: ["rounded", "radius"] };
var nextClass = (prop, cls, ref) => {
  const [start, theme] = FAMILY[prop] ?? [];
  const m = /^((?:[\w-]+:)*!?)([a-z]+)-[^/]+$/.exec(cls);
  if (!start || m?.[2] !== start) return "";
  if (!ref) return cls;
  const name = new RegExp(`^var\\(--${theme}-([\\w-]+)\\)$`).exec(ref)?.[1];
  return name ? `${m[1]}${start}-${name}` : "";
};
var EVT_STYLE_CHECK = `${"storybook-design-kit"}/edit/style-check`;
var EVT_STYLE_ANSWER = `${"storybook-design-kit"}/edit/style-answer`;
var EVT_SAVE = `${"storybook-design-kit"}/edit/save`;
var EVT_SAVED = `${"storybook-design-kit"}/edit/saved`;
var EVT_TEXT_CHECK = `${"storybook-design-kit"}/edit/text-check`;
var EVT_TEXT_ANSWER = `${"storybook-design-kit"}/edit/text-answer`;
var EVT_LOCKS_CHECK = `${"storybook-design-kit"}/edit/locks-check`;
var EVT_LOCKS = `${"storybook-design-kit"}/edit/locks`;
var withStatus = (tags, status) => [...tags.filter((t) => !t.startsWith("status:")), ...status ? [`status:${status}`] : []];

// src/products/edit/node/style.mjs
import { readdirSync as readdirSync2 } from "node:fs";
import { dirname as dirname2, join as join3, relative as relative2, resolve as resolve2, sep as sep2 } from "node:path";
var JS_NAMES = {
  text: ["color"],
  size: ["fontSize"],
  weight: ["fontWeight"],
  background: ["backgroundColor", "background", "bg"],
  padding: ["padding", "p"],
  gap: ["gap", "rowGap", "columnGap"],
  radius: ["borderRadius", "radius", "rounded"]
};
var CSS_NAMES = {
  text: ["color"],
  size: ["font-size"],
  weight: ["font-weight"],
  background: ["background-color", "background"],
  padding: ["padding"],
  gap: ["gap", "row-gap", "column-gap"],
  radius: ["border-radius"]
};
var CSS_FILE = /\.(css|scss|sass|less)$/;
var low = (s) => String(s).trim().toLowerCase();
var isForm = (forms, v) => forms.some((f) => low(f) === low(v));
var locateStyleJs = (source, prop, forms, write) => {
  const ts2 = tsApi();
  const names = new Set(JS_NAMES[prop] ?? []);
  const sf = ts2.createSourceFile("file.tsx", source, ts2.ScriptTarget.Latest, true, ts2.ScriptKind.TSX);
  const hits = [];
  const quoted = (node, inAttr) => {
    if (inAttr) return `"${write.str.replace(/"/g, "&quot;")}"`;
    return source[node.getStart(sf)] === "'" ? `'${write.str.replace(/[\\']/g, (m) => `\\${m}`)}'` : JSON.stringify(write.str);
  };
  const take = (init2, inAttr) => {
    if (!init2) return;
    if (ts2.isJsxExpression(init2)) return take(init2.expression, false);
    if (ts2.isParenthesizedExpression(init2) || ts2.isAsExpression(init2)) return take(init2.expression, inAttr);
    if ((ts2.isStringLiteral(init2) || ts2.isNoSubstitutionTemplateLiteral(init2)) && isForm(forms, init2.text))
      hits.push({ start: init2.getStart(sf), end: init2.getEnd(), with: quoted(init2, inAttr) });
  };
  const nameOf = (n) => ts2.isIdentifier(n) || ts2.isStringLiteral(n) ? n.text : ts2.isJsxNamespacedName?.(n) ? "" : n.getText(sf);
  const visit = (node) => {
    if (ts2.isPropertyAssignment(node) && names.has(nameOf(node.name))) take(node.initializer, false);
    else if (ts2.isJsxAttribute(node) && names.has(nameOf(node.name))) take(node.initializer, true);
    ts2.forEachChild(node, visit);
  };
  visit(sf);
  return hits;
};
var locateStyleCss = (source, prop, forms, write) => {
  const hits = [];
  for (const name of CSS_NAMES[prop] ?? []) {
    const re = new RegExp(`(^|[;{\\s])${name.replace(/-/g, "\\-")}\\s*:\\s*([^;{}!]+?)\\s*(!important\\s*)?(?=;|}|$)`, "gm");
    for (const m of source.matchAll(re)) {
      const value = m[2] ?? "";
      if (!isForm(forms, value)) continue;
      const start = (m.index ?? 0) + m[0].indexOf(value, (m[1] ?? "").length + name.length);
      hits.push({ start, end: start + value.length, with: write.str });
    }
  }
  return hits;
};
var plain = (selector) => selector.replace(/\s*([>+~,])\s*/g, "$1").replace(/\s+/g, " ").replace(/'/g, '"').trim().toLowerCase();
var locateRule = (source, prop, rule, write) => {
  const css = source.replace(/\/\*[\s\S]*?\*\/|"[^"\n]*[{}][^"\n]*"|'[^'\n]*[{}][^'\n]*'/g, (m) => " ".repeat(m.length));
  const hits = [];
  const open = [];
  let from = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === "{") {
      open.push({ name: css.slice(from, i).trim(), start: i + 1 });
      from = i + 1;
    } else if (css[i] === "}") {
      const block = open.pop();
      if (block && plain(block.name) === plain(rule.selector) && open.every((o) => o.name.startsWith("@"))) {
        let own = css.slice(block.start, i);
        while (own.includes("{") && own.includes("}")) own = own.replace(/\{[^{}]*\}/g, (m) => ";".repeat(m.length));
        for (const h of locateStyleCss(own, prop, rule.forms, write)) hits.push({ ...h, start: h.start + block.start, end: h.end + block.start });
      }
      from = i + 1;
    } else if (css[i] === ";") from = i + 1;
  }
  return hits;
};
var parses = (text) => {
  const ts2 = tsApi();
  const sf = ts2.createSourceFile("file.tsx", text, ts2.ScriptTarget.Latest, true, ts2.ScriptKind.TSX);
  return !(sf.parseDiagnostics ?? []).length;
};
var placeStyle = (files, prop, forms, write, elsewhere) => {
  if (!forms.length) return { ok: false, why: "Set by the code" };
  const all = files.flatMap(
    ([key2, source2]) => (CSS_FILE.test(key2) ? locateStyleCss : locateStyleJs)(source2, prop, forms, write).map((h2) => ({ key: key2, source: source2, h: h2 }))
  );
  if (all.length > 1) return { ok: false, why: `Typed in ${all.length} places` };
  if (!all.length) return { ok: false, why: elsewhere() };
  const [{ key, source, h }] = all;
  const text = source.slice(0, h.start) + h.with + source.slice(h.end);
  if (!CSS_FILE.test(key) && !parses(text)) return { ok: false, why: "Would break the code" };
  return { ok: true, file: key, text };
};
var SKIP2 = /^(\..*|node_modules|dist|build|storybook-static|coverage)$/;
var CODE = /\.(?:[cm]?[jt]sx?|css|scss|sass|less|json)$/;
var walk = (root, each, max = 2e4) => {
  let seen = 0;
  const go = (dir) => {
    let list = [];
    try {
      list = readdirSync2(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of list) {
      if (seen > max) return;
      if (e.isSymbolicLink()) continue;
      const p = join3(dir, e.name);
      if (e.isDirectory()) {
        if (!SKIP2.test(e.name)) go(p);
      } else if (CODE.test(e.name)) {
        seen++;
        if (each(p) === false) return;
      }
    }
  };
  go(root);
};
var TOKENS_FILE = /(^|[/\\])(tokens?|theme|themes|design-?system|ds)([/\\.]|$)/i;
var ruleInProject = (root, prop, rule, write, readText2) => {
  const out = [];
  walk(root, (p) => {
    if (CSS_FILE.test(p)) for (const h of locateRule(readText2(p) ?? "", prop, rule, write)) out.push([p, h]);
  });
  return out;
};
var inDesignSystem = (root, file) => TOKENS_FILE.test(relative2(root, file).split(sep2).join("/"));
var whyStyle = (root, prop, forms, readText2, mine) => {
  const found = [];
  const probe = { str: "x" };
  walk(root, (p) => {
    const rel = relative2(root, p).split(sep2).join("/");
    if (mine.includes(rel)) return;
    const t = readText2(p);
    if (!t) return;
    const lowered = t.toLowerCase();
    if (!forms.some((f2) => String(f2).length > 1 && lowered.includes(low(f2)))) return;
    const hits = CSS_FILE.test(p) ? locateStyleCss(t, prop, forms, probe) : /\.json$/.test(p) ? [] : locateStyleJs(t, prop, forms, probe);
    if (hits.length || /\.json$/.test(p) && TOKENS_FILE.test(rel)) found.push(rel);
    if (found.length >= 6) return false;
  });
  const f = found.find((x) => TOKENS_FILE.test(x)) ?? found.find((x) => CSS_FILE.test(x)) ?? found[0];
  if (!f) return "Set by a library or the code";
  if (TOKENS_FILE.test(f)) return "Set in the design system";
  return `Set in ${f}, outside this screen`;
};
var noExt = (p) => p.replace(/\.(?:[cm]?[jt]sx?)$/, "").replace(/[/\\]index$/, "");
var importersOf = (root, file, readText2, except = []) => {
  const target = CSS_FILE.test(file) ? file : noExt(file);
  let n = 0;
  walk(root, (p) => {
    if (p === file || except.includes(p) || !/\.(?:[cm]?[jt]sx?|css|scss|less)$/.test(p)) return;
    const t = readText2(p);
    if (!t) return;
    for (const m of t.matchAll(/(?:from\s+|import\s*\(\s*|require\s*\(\s*|@import\s+(?:url\()?)['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const abs = resolve2(dirname2(p), m[1] ?? "");
      if ((CSS_FILE.test(file) ? abs : noExt(abs)) === target) {
        n++;
        break;
      }
    }
  });
  return n;
};
var cssOf = (source, file) => [...source.matchAll(/import\s+(?:[\w*{}\s,]+\s+from\s+)?['"](\.{1,2}\/[^'"]+\.(?:css|scss|sass|less))['"]/g)].map((m) => resolve2(dirname2(file), m[1] ?? ""));

// src/products/edit/node/classes.mjs
var CODE2 = /\.[cm]?[jt]sx?$/;
var squash3 = (s) => s.replace(/\s+/g, " ").trim();
var wordsAfter = (source, start, end) => {
  const attr = /\bclass(?:Name)?=(\{?)(?:\w+\()?\s*$/.exec(source.slice(Math.max(0, start - 60), start));
  if (!attr) return "";
  const rest = attr[1] ? /^[^{}]*\}([\s\S]*)/.exec(source.slice(end, end + 3e3))?.[1] : source.slice(end, end + 3e3);
  const tag = /^(?:"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\}|[^"'<>{}])*?(\/?)>([^<{]*)/.exec(rest ?? "");
  return tag && !tag[1] ? squash3(tag[2]) : "";
};
var listsOf = (source, rule) => [...source.matchAll(/(["'`])((?:(?!\1)[^\\\n])*)\1/g)].flatMap((m) => {
  const names = m[2].split(/\s+/).filter(Boolean);
  if (!names.includes(rule.cls) || !names.every((n) => rule.classes.includes(n))) return [];
  const at = m.index + 1 + m[2].search(new RegExp(`(?<!\\S)${rule.cls.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\S)`));
  const words = wordsAfter(source, m.index, m.index + m[0].length);
  if (words && rule.words && ![rule.words, ...rule.also ?? []].some((w) => w.startsWith(words))) return [];
  return [{ at, size: names.length, words }];
});
var placeClass = (files, prop, rule, write) => {
  if (!rule?.cls || !nextClass(prop, rule.cls)) return null;
  const to = write ? nextClass(prop, rule.cls, write) : rule.cls;
  if (!to) return { ok: false, why: "Not in the Tailwind theme" };
  let hits = files.flatMap(([key2, source2]) => listsOf(source2, rule).map((h) => ({ ...h, key: key2, source: source2 })));
  if (hits.length > 1 && rule.words) {
    const same = hits.filter((h) => h.words === rule.words);
    if (same.length) hits = same;
  }
  const most = Math.max(...hits.map((h) => h.size));
  hits = hits.filter((h) => h.size === most);
  if (hits.length !== 1) return { ok: false, why: hits.length ? `Typed in ${hits.length} places` : "Set by a library or the code" };
  const [{ key, source, at }] = hits;
  const text = source.slice(0, at) + to + source.slice(at + rule.cls.length);
  return CODE2.test(key) && !parses(text) ? { ok: false, why: "Would break the code" } : { ok: true, file: key, text, to };
};

// src/products/edit/node/component.mjs
var PROPS = ["textStyle", "variant", "size", "level", "fontSize"];
var literal = (ts2, attr, sf) => {
  const init2 = attr.initializer;
  const v = init2 && ts2.isJsxExpression(init2) ? init2.expression : init2;
  return v && (ts2.isStringLiteral(v) || ts2.isNumericLiteral(v)) ? { value: v.text, code: init2.getText(sf) } : null;
};
var tagsOf = (source, name) => {
  const ts2 = tsApi();
  const sf = ts2.createSourceFile("file.tsx", source, ts2.ScriptTarget.Latest, true, ts2.ScriptKind.TSX);
  const out = [];
  const visit = (n) => {
    if ((ts2.isJsxOpeningElement(n) || ts2.isJsxSelfClosingElement(n)) && n.tagName.getText(sf) === name) {
      const attrs = n.attributes.properties.filter((a) => ts2.isJsxAttribute(a));
      out.push({
        line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1,
        text: ts2.isJsxOpeningElement(n) ? n.parent.children.map((c) => c.getText(sf)).join(" ").replace(/\s+/g, " ").trim() : "",
        after: n.tagName.getEnd(),
        spread: attrs.length < n.attributes.properties.length,
        attrs: new Map(attrs.map((a) => [a.name.getText(sf), { start: a.initializer?.getStart(sf), end: a.initializer?.getEnd(), lit: literal(ts2, a, sf) }]))
      });
    }
    ts2.forEachChild(n, visit);
  };
  visit(sf);
  return out;
};
var stylesOf = (name, props, sources) => {
  const by = new Map(PROPS.map((p) => [p, /* @__PURE__ */ new Map()]));
  for (const source of sources)
    if (source.includes(`<${name}`)) {
      for (const t of tagsOf(source, name)) for (const p of PROPS) if (t.attrs.get(p)?.lit) by.get(p).set(t.attrs.get(p).lit.value, t.attrs.get(p).lit.code);
    }
  const own = PROPS.filter((p) => p in props);
  const [prop, codes] = [...by].find(([p, c]) => c.size > 1 && (!own.length || own.includes(p))) ?? [];
  return prop ? { prop, codes } : null;
};
var placeTextStyle = (drawn, words, to, open, sources) => {
  for (const d of drawn) {
    const file = open(d.file);
    const styles = file && stylesOf(d.name, d.props, sources());
    if (!styles) continue;
    const { prop, codes } = styles;
    const now = d.props[prop] === void 0 ? "" : String(d.props[prop]);
    let tags = tagsOf(file[1], d.name).filter((t) => now ? t.attrs.get(prop)?.lit?.value === now : !t.attrs.has(prop) && !t.spread);
    if (d.line) tags = tags.filter((t) => t.line === d.line);
    if (tags.length > 1) tags = tags.filter((t) => t.text === words);
    if (tags.length !== 1) continue;
    const at = tags[0].attrs.get(prop);
    const names = [...codes.keys()].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    if (to !== void 0 && !codes.has(to)) return { ok: false, why: `The project has no ${d.name} with this style` };
    const code = codes.get(to ?? names[0]);
    const [start, end, put] = at ? [at.start, at.end, code] : [tags[0].after, tags[0].after, ` ${prop}=${code}`];
    return { ok: true, key: file[0], text: file[1].slice(0, start) + put + file[1].slice(end), now: now || "Default", styles: names };
  }
  return { ok: false, why: "Set by a library or the code" };
};

// src/products/edit/node/save.mjs
var STORY_FILE = /\.(?:[cm]?[jt]sx?)$/;
var TEXTS = new RegExp(`${STORY_FILE.source}|${MARKUP.source}`);
var EDITABLE = /\.(?:[cm]?[jt]sx?|css|scss|sass|less)$/;
var isLink = (p) => {
  try {
    return lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
};
var storyFileOf = (root, importPath, kinds = STORY_FILE) => {
  const base = resolve3(root);
  const file = resolve3(base, importPath);
  const rel = relative3(base, file);
  if (!kinds.test(file) || rel.startsWith("..") || !file.startsWith(base + sep3) || rel.split(sep3).includes("node_modules"))
    return null;
  let p = base;
  for (const part of rel.split(sep3)) {
    p = join4(p, part);
    if (isLink(p))
      return null;
  }
  return file;
};
var textFiles = (storyKey, got, texts, read, root) => {
  const out = [[storyKey, got]];
  for (const abs of componentPathOf(got.text, got.file) ?? []) {
    const key = `./${relative3(root, abs).split(sep3).join("/")}`;
    const comp = texts.get(key) ?? read(key);
    if (comp) {
      out.push([key, comp]);
      break;
    }
  }
  return out;
};
var markupFiles = (files, got, texts, read, root) => {
  const open = (abs) => {
    const key = `./${relative3(root, abs).split(sep3).join("/")}`;
    const f = texts.get(key) ?? read(key, TEXTS);
    return f && !files.some(([k]) => k === key) ? [key, f] : null;
  };
  const { tag, paths } = elementPathsOf(got.text, got.file);
  const drawn = paths.map(open).find((f) => f && (f[1].text.includes(`'${tag}'`) || f[1].text.includes(`"${tag}"`)));
  const all = drawn ? [...files, drawn] : files;
  const html = all.flatMap(([, f]) => [...f.text.matchAll(/\btemplateUrl:\s*['"`](\.[^'"`]+)['"`]/g)].map((m) => open(resolve3(dirname3(f.file), m[1]))));
  return [...all, ...html.filter(Boolean)];
};
var placeTextChange = (c, e, texts, read, root, readAny, all) => {
  const got = texts.get(e.importPath) ?? read(e.importPath);
  if (!got) return { ok: false, error: "This story's file is outside the project or behind a link." };
  const files = markupFiles(textFiles(e.importPath, got, texts, (k) => read(k, TEXTS), root), got, texts, read, root);
  const placed = placeText(files.map(([k, f]) => [k, f.text]), c.from, c.to, () => whyNot(whereTyped(root, c.from, readAny, all).filter((f) => !files.some(([k]) => k === `./${f}`)), e.importPath.replace(/^\.\//, "")));
  if (!placed.ok) return placed;
  const file = files.find(([k]) => k === placed.file)?.[1].file;
  return { ok: true, key: placed.file, file, text: placed.text };
};
var SAFE_VALUE = /^var\(--[\w-]+\)$/;
var keyOf = (root, abs) => `./${relative3(root, abs).split(sep3).join("/")}`;
var placeStyleChange = (c, e, texts, read, root, readAny) => {
  const got = texts.get(e.importPath) ?? read(e.importPath);
  if (!got) return { ok: false, level: "locked", why: "This story's file is outside the project or behind a link." };
  if (c.drawn) {
    const open = (file3) => {
      const key = keyOf(root, file3.startsWith(resolve3(root) + sep3) ? file3 : join4(root, file3));
      const f = texts.get(key) ?? read(key);
      return f ? [key, f.text] : null;
    };
    let all;
    const sources = () => all ??= codeFiles(root).filter((p2) => /\.[jt]sx$/.test(p2)).map((p2) => readAny(p2) ?? "");
    const p = placeTextStyle(c.drawn, c.forms?.[0] ?? "", c.write?.str, open, sources);
    if (!p.ok) return { ok: false, level: "locked", why: p.why };
    const { file: file2 } = texts.get(p.key) ?? read(p.key);
    const reach2 = p.key === e.importPath ? 0 : importersOf(root, file2, readAny, [got.file]);
    return { ...p, level: reach2 ? "warn" : "safe", file: file2, reach: reach2 };
  }
  if (c.rule) {
    const now = (p) => texts.get(keyOf(root, p))?.text ?? readAny(p);
    const hits = ruleInProject(root, c.prop, c.rule, c.write ?? { str: "" }, now);
    if (hits.length > 1) return { ok: false, level: "locked", why: `Typed in ${hits.length} places` };
    if (hits.length) {
      const [file2, h] = hits[0];
      const key = keyOf(root, file2);
      if (inDesignSystem(root, file2)) return { ok: false, level: "locked", why: "Set in the design system" };
      const css = texts.get(key) ?? read(key, EDITABLE);
      if (!css) return { ok: false, level: "locked", why: "Its style sheet is outside the project or behind a link" };
      return { ok: true, level: "warn", key, file: css.file, text: css.text.slice(0, h.start) + h.with + css.text.slice(h.end), reach: 0, selector: c.rule.selector };
    }
  }
  const files = textFiles(e.importPath, got, texts, read, root);
  if (c.rule?.cls) {
    const where = (list) => placeClass(list.map(([k, f]) => [k, f.text]), c.prop, c.rule, SAFE_VALUE.test(c.write?.str) ? c.write.str : void 0);
    const rest = codeFiles(root).flatMap((abs) => {
      const key = keyOf(root, abs);
      if (files.some(([k]) => k === key)) return [];
      const f = texts.get(key) ?? read(key, TEXTS);
      return f ? [[key, f]] : [];
    });
    const p = where([...files, ...rest]);
    if (p && !p.ok) return { ok: false, level: "locked", why: p.why };
    if (p) {
      const { file: file2 } = texts.get(p.file) ?? read(p.file, TEXTS);
      const reach2 = p.file === e.importPath ? 0 : importersOf(root, file2, readAny, [got.file]);
      return { ok: true, level: reach2 ? "warn" : "safe", key: p.file, file: file2, text: p.text, reach: reach2, to: p.to };
    }
  }
  for (const [, f] of [...files])
    for (const abs of cssOf(f.text, f.file)) {
      const key = keyOf(root, abs);
      const css = texts.get(key) ?? read(key, EDITABLE);
      if (css && !files.some(([k]) => k === key)) files.push([key, css]);
    }
  if (/"(react-native|expo)"/.test(readAny(join4(root, "package.json")) ?? "")) {
    for (const f of [...files]) if (STORY_FILE.test(f[0])) files.splice(files.indexOf(f), 1);
  }
  const mine = files.map(([k]) => k.replace(/^\.\//, ""));
  const placed = placeStyle(files.map(([k, f]) => [k, f.text]), c.prop, c.forms ?? [], c.write ?? { str: "" }, () => whyStyle(root, c.prop, c.forms ?? [], readAny, mine));
  if (!placed.ok) return { ok: false, level: "locked", why: placed.why };
  const file = files.find(([k]) => k === placed.file)?.[1].file;
  if (placed.file === e.importPath) return { ok: true, level: "safe", key: placed.file, file, text: placed.text, reach: 0 };
  const reach = importersOf(root, file, readAny, [got.file]);
  return { ok: true, level: reach ? "warn" : "safe", key: placed.file, file, text: placed.text, reach };
};
var inOrder = (changes) => {
  const texts = changes.filter((c) => c.kind === "text");
  const sorted = [];
  const last = [];
  while (texts.length) {
    const free = texts.findIndex((c2) => !texts.some((o) => o !== c2 && o.from === c2.to));
    const [c] = texts.splice(Math.max(free, 0), 1);
    if (free >= 0) sorted.push(c);
    else {
      const own = `${c.to} (kit ${last.length})`;
      sorted.push({ ...c, to: own });
      last.push({ ...c, from: own });
    }
  }
  const first = changes.findIndex((c) => c.kind === "text");
  return changes.flatMap((c, i) => i === first ? [...sorted, ...last] : c.kind === "text" ? [] : [c]);
};
var applyChanges = (changes, entryOf, read, root = ".", readAny = () => null) => {
  const texts = /* @__PURE__ */ new Map();
  const classes = /* @__PURE__ */ new Map();
  for (const c of inOrder(changes)) {
    const e = entryOf(c.story);
    if (!e)
      throw Object.assign(new EditError("This story is not in Storybook's story list."), { story: c.story });
    if (c.kind === "style") {
      if (!c.drawn && !SAFE_VALUE.test(String(c.write?.str ?? "")))
        throw Object.assign(new EditError("This value is not one the kit writes."), { story: c.story });
      const of = c.rule?.cls ? `${c.story}|${c.rule.words}|${c.rule.classes.join(" ")}` : "";
      const now = classes.get(of) ?? c.rule?.classes;
      const also = changes.flatMap((x) => x.kind !== "text" ? [] : x.from === c.rule?.words ? [x.to] : x.to === c.rule?.words ? [x.from] : []);
      const placed = placeStyleChange(of ? { ...c, rule: { ...c.rule, classes: now, also } } : c, e, texts, read, root, readAny);
      if (placed.to) classes.set(of, now.map((n) => n === c.rule.cls ? placed.to : n));
      if (!placed.ok) throw Object.assign(new EditError(placed.why), { story: c.story });
      if (placed.level === "warn" && !c.confirmed) throw Object.assign(new EditError("This change reaches other screens; it was not confirmed."), { story: c.story });
      texts.set(placed.key, { file: placed.file, text: placed.text });
      continue;
    }
    if (c.kind === "text") {
      const placed = placeTextChange(c, e, texts, read, root, readAny);
      if (!placed.ok) throw Object.assign(new EditError(placed.error), { story: c.story });
      texts.set(placed.key, { file: placed.file, text: placed.text });
      continue;
    }
    const got = texts.get(e.importPath) ?? read(e.importPath);
    if (!got)
      throw Object.assign(new EditError("This story's file is outside the project or behind a link, so it is not written."), { story: c.story });
    try {
      let t = got.text;
      if (c.kind === "status")
        t = setStoryTags(t, e.exportName, (tags) => withStatus(tags, c.status));
      else
        t = setStoryArgs(t, e.exportName, c.set, c.remove);
      texts.set(e.importPath, { file: got.file, text: t });
    } catch (err) {
      throw Object.assign(err instanceof EditError ? err : new EditError(String(err?.message ?? err)), { story: c.story });
    }
  }
  return texts;
};
var writeSafely = (file, text) => {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  let mode;
  try {
    mode = statSync(file).mode & 511;
  } catch {
  }
  writeFileSync(tmp, text, mode === void 0 ? "utf8" : { encoding: "utf8", mode });
  if (mode !== void 0) chmodSync(tmp, mode);
  renameSync(tmp, file);
};
var reader = (root) => (key, kinds) => {
  const file = storyFileOf(root, key, kinds);
  if (!file) return null;
  try {
    return { file, text: readFileSync(file, "utf8") };
  } catch {
    return null;
  }
};
var readAnyFile = (p) => {
  try {
    return readFileSync(p, "utf8");
  } catch {
    return null;
  }
};
var storyEntries = async (port) => {
  const res = await fetch(`http://localhost:${port ?? 6006}/index.json`);
  const index = await res.json();
  return new Map(Object.values(index.entries ?? {}).filter((e) => e.type === "story").map((e) => [e.id, e]));
};
var checkText = async ({ root, port, story, from, to }) => {
  if (!ready(root, dirname3(fileURLToPath(import.meta.url)))) return { ok: false, error: "No TypeScript compiler in this project, so its code can't be read." };
  try {
    const e = (await storyEntries(port)).get(story);
    if (!e) return { ok: false, error: "This story is not in Storybook's story list." };
    const placed = placeTextChange({ kind: "text", story, from, to }, e, /* @__PURE__ */ new Map(), reader(root), root, readAnyFile);
    return placed.ok ? { ok: true, file: placed.key.replace(/^\.\//, "") } : placed;
  } catch (err) {
    return { ok: false, error: String(err?.message ?? err) };
  }
};
var checkTexts = async ({ root, port, story, texts }) => {
  const why = {};
  if (!ready(root, dirname3(fileURLToPath(import.meta.url)))) return Object.fromEntries(texts.map((t) => [t, "No TypeScript compiler in this project, so its code can't be read."]));
  try {
    const e = (await storyEntries(port)).get(story);
    if (!e) return why;
    const once = (fn) => {
      const seen = /* @__PURE__ */ new Map();
      return (k, ...more) => (seen.has(k) ? seen : seen.set(k, fn(k, ...more))).get(k);
    };
    const [read, readAny, all] = [once(reader(root)), once(readAnyFile), codeFiles(root)];
    for (const text of texts) {
      const placed = placeTextChange({ from: text, to: text }, e, /* @__PURE__ */ new Map(), read, root, readAny, all);
      why[text] = placed.ok ? "" : placed.error;
      await new Promise((next) => setImmediate(next));
    }
  } catch {
  }
  return why;
};
var checkStyle = async ({ root, port, story, prop, forms, rule, drawn }) => {
  if (!ready(root, dirname3(fileURLToPath(import.meta.url)))) return { level: "locked", why: "No TypeScript compiler in this project, so its code can't be read." };
  try {
    const e = (await storyEntries(port)).get(story);
    if (!e) return { level: "locked", why: "This story is not in Storybook's story list." };
    const p = placeStyleChange({ kind: "style", story, prop, forms, rule, drawn, write: drawn ? void 0 : { str: "x" } }, e, /* @__PURE__ */ new Map(), reader(root), root, readAnyFile);
    return p.ok ? { level: p.level, file: p.key.replace(/^\.\//, ""), reach: p.reach, selector: p.selector, now: p.now, styles: p.styles } : { level: "locked", why: p.why };
  } catch (err) {
    return { level: "locked", why: String(err?.message ?? err) };
  }
};
var saveChanges = async ({ root, port, changes }) => {
  const kitDir = dirname3(fileURLToPath(import.meta.url));
  if (!changes.length)
    return { ok: true, files: [] };
  if (!ready(root, kitDir))
    return { ok: false, error: "No TypeScript compiler in this project, so its stories files can't be edited." };
  try {
    const entries = await storyEntries(port);
    const texts = applyChanges(changes, (s) => entries.get(s), reader(root), root, readAnyFile);
    for (const { file, text } of texts.values())
      writeSafely(file, text);
    return { ok: true, files: [...texts.keys()] };
  } catch (err) {
    return { ok: false, error: String(err?.message ?? err), story: err.story };
  }
};

// src/products/edit/node/notes.mjs
import { lstatSync as lstatSync2, mkdirSync, readFileSync as readFileSync2 } from "node:fs";
import { dirname as dirname4, join as join5, relative as relative4, resolve as resolve4, sep as sep4 } from "node:path";

// src/products/edit/notes.ts
var NOTE_TAGS = ["Product", "Development", "Content", "Design"];
var NOTES_DIR = "design/edits/notes";
var MAX_NOTE = 1e3;
var safeId = (id) => {
  if (/^[A-Za-z0-9_-]{1,160}$/.test(id)) return id;
  let n = 0;
  for (const c of id) n = Math.imul(n, 31) + (c.codePointAt(0) ?? 0) >>> 0;
  return `${id.replace(/[^\p{L}\p{M}\p{N}_-]/gu, "_").slice(0, 60)}-${n.toString(36)}`;
};
var notesFileOf = (story) => `${NOTES_DIR}/${safeId(story)}.json`;
var clamp01 = (n) => typeof n === "number" && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : null;
var parseNotes = (text, story) => {
  try {
    const raw = JSON.parse(text || "{}");
    const notes = (Array.isArray(raw.notes) ? raw.notes : []).flatMap((n) => {
      const o = n;
      if (!o || typeof o.id !== "string" || typeof o.text !== "string") return [];
      return [{ id: o.id, x: clamp01(o.x) ?? 0.5, y: clamp01(o.y) ?? 0.5, text: o.text, tag: typeof o.tag === "string" ? o.tag : "", resolved: o.resolved === true, created: typeof o.created === "string" ? o.created : "" }];
    });
    return { story, notes };
  } catch {
    return { story, notes: [] };
  }
};
var readable = (text) => {
  try {
    const raw = JSON.parse(text || "{}");
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
    if (raw.notes === void 0) return raw;
    if (!Array.isArray(raw.notes)) return null;
    const whole = raw.notes.every((n) => typeof n === "object" && n !== null && typeof n.id === "string" && typeof n.text === "string");
    return whole ? raw : null;
  } catch {
    return null;
  }
};
var applyNoteOp = (existing, story, req, now = /* @__PURE__ */ new Date()) => {
  const raw = readable(existing);
  if (!raw) return { ok: false, error: `The notes file is broken (${notesFileOf(story)}). Fix or delete it to add notes again.` };
  const notes = [...raw.notes ?? []];
  const r = req;
  if (!r || typeof r !== "object") return { ok: false, error: "The note request is empty." };
  if (r.op === "add") {
    const n = r.note;
    const text2 = typeof n?.text === "string" ? n.text.trim() : "";
    const x = clamp01(n?.x);
    const y = clamp01(n?.y);
    if (!text2) return { ok: false, error: "The note has no text." };
    if (text2.length > MAX_NOTE) return { ok: false, error: `A note can be ${MAX_NOTE} characters at most.` };
    if (x === null || y === null) return { ok: false, error: "The note has no spot on the screen." };
    const tag = typeof n?.tag === "string" && NOTE_TAGS.includes(n.tag) ? n.tag : "";
    notes.push({ id: `n${now.getTime().toString(36)}${notes.length}`, x, y, text: text2, tag, resolved: false, created: now.toISOString() });
  } else if (r.op === "resolve" || r.op === "delete") {
    const id = r.id;
    const at = notes.findIndex((o) => o.id === id);
    if (at < 0) return { ok: false, error: "This note is not in the file any more." };
    if (r.op === "resolve") notes[at] = { ...notes[at], resolved: r.resolved !== false };
    else notes.splice(at, 1);
  } else return { ok: false, error: "Unknown note action." };
  const text = `${JSON.stringify({ ...raw, story, notes }, null, 2)}
`;
  return { ok: true, text, file: parseNotes(text, story) };
};
var EVT_NOTES_ASK = `${"storybook-design-kit"}/edit/notes-ask`;
var EVT_NOTES = `${"storybook-design-kit"}/edit/notes`;

// src/products/edit/node/notes.mjs
var MAX_BYTES = 512 * 1024;
var isLink2 = (p) => {
  try {
    return lstatSync2(p).isSymbolicLink();
  } catch {
    return false;
  }
};
var notesPathOf = (root, story) => {
  if (typeof story !== "string" || !story || story.length > 200) return null;
  const base = resolve4(root);
  const file = resolve4(base, notesFileOf(story));
  const dir = resolve4(base, NOTES_DIR);
  if (dirname4(file) !== dir || !file.startsWith(dir + sep4)) return null;
  let p = base;
  for (const part of relative4(base, file).split(sep4)) {
    p = join5(p, part);
    if (isLink2(p)) return null;
  }
  return file;
};
var readText = (file) => {
  try {
    const t = readFileSync2(file, "utf8");
    return t.length > MAX_BYTES ? null : t;
  } catch (e) {
    return e?.code === "ENOENT" ? "" : null;
  }
};
var notesOf = (root, story, op) => {
  const file = notesPathOf(root, story);
  if (!file) return { notes: [], error: "This story cannot have a notes file." };
  const text = readText(file);
  if (text === null) return { notes: [], error: `The notes file could not be read (${relative4(resolve4(root), file)}).` };
  if (!op) return { notes: parseNotes(text, story).notes };
  const r = applyNoteOp(text, story, op);
  if (!r.ok) return { notes: parseNotes(text, story).notes, error: r.error };
  mkdirSync(dirname4(file), { recursive: true });
  writeSafely(file, r.text);
  return { notes: r.file.notes };
};

// src/products/edit/server.ts
var init = (channel, { root, port }) => {
  channel.on(EVT_SAVE, async (data) => {
    const req = data ?? {};
    const changes = Array.isArray(req.changes) ? req.changes : [];
    channel.emit(EVT_SAVED, { id: Number(req.id) || 0, ...await saveChanges({ root, port, changes }) });
  });
  channel.on(EVT_TEXT_CHECK, async (data) => {
    const q = data ?? {};
    if (typeof q.story !== "string" || typeof q.from !== "string" || typeof q.to !== "string") return;
    channel.emit(EVT_TEXT_ANSWER, { id: Number(q.id) || 0, ...await checkText({ root, port, story: q.story, from: q.from, to: q.to }) });
  });
  channel.on(EVT_LOCKS_CHECK, async (data) => {
    const q = data ?? {};
    if (typeof q.story !== "string" || !Array.isArray(q.texts)) return;
    const texts = q.texts.filter((t) => typeof t === "string").slice(0, 200);
    channel.emit(EVT_LOCKS, { story: q.story, why: await checkTexts({ root, port, story: q.story, texts }) });
  });
  channel.on(EVT_NOTES_ASK, (data) => {
    const q = data ?? {};
    if (typeof q.story !== "string") return;
    channel.emit(EVT_NOTES, { id: Number(q.id) || 0, story: q.story, ...notesOf(root, q.story, q.op) });
  });
  channel.on(EVT_STYLE_CHECK, async (data) => {
    const q = data ?? {};
    if (typeof q.story !== "string" || !STYLE_PROPS.includes(q.prop) || !Array.isArray(q.forms)) return;
    const strings = (list) => Array.isArray(list) ? list.filter((f) => typeof f === "string").slice(0, 20) : [];
    const forms = strings(q.forms);
    const rule = typeof q.rule?.selector === "string" ? { selector: q.rule.selector, forms: strings(q.rule.forms), ...typeof q.rule.cls === "string" ? { cls: q.rule.cls, classes: Array.isArray(q.rule.classes) ? q.rule.classes.map(String) : [], words: String(q.rule.words ?? ""), also: strings(q.rule.also) } : {} } : void 0;
    const drawn = Array.isArray(q.drawn) ? q.drawn.filter((d) => typeof d?.name === "string" && typeof d.file === "string" && d.props).slice(0, 10) : void 0;
    channel.emit(EVT_STYLE_ANSWER, { id: Number(q.id) || 0, prop: q.prop, ...await checkStyle({ root, port, story: q.story, prop: q.prop, forms, rule, drawn }) });
  });
};
export {
  init
};
