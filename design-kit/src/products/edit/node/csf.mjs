// Small, readable edits to a stories file (Node only). The TypeScript compiler finds the story's object and its
// properties; the change is a splice of text at those positions, so the rest of the file stays as the person wrote it
// (comments, spacing, quotes). No regex on code. The file is checked to still parse before anything is written.
import { createRequire } from 'node:module';
import { join } from 'node:path';
// the project's own compiler (the folder Storybook runs in), else the one next to the kit; loaded on the first edit
let ts;
const tryLoad = (dir) => {
  try {
    const t = createRequire(join(dir, 'noop.js'))('typescript');
    return typeof t?.createSourceFile === 'function' ? t : undefined;
  }
  catch {
    return undefined;
  }
};
/** Loads the compiler; false when neither the project nor the kit has one. */
export const ready = (projectDir, kitDir) => {
  ts ??= (tryLoad(projectDir) ?? tryLoad(kitDir));
  return Boolean(ts);
};
/** The compiler, once ready() has found one (the text finder shares it). */
export const tsApi = () => ts;
export class EditError extends Error {
}
const parse = (source) => ts.createSourceFile('story.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
/** Throws if the text is not valid TypeScript (checked before anything is written). */
export const assertParses = (source) => {
  const out = ts.transpileModule(source, {
    reportDiagnostics: true,
    fileName: 'story.tsx',
    compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ESNext }
  });
  const bad = out.diagnostics?.find((d) => d.category === ts.DiagnosticCategory.Error);
  if (bad)
    throw new EditError(`The edit would break the file: ${ts.flattenDiagnosticMessageText(bad.messageText, ' ')}`);
};
const unwrap = (node) => {
  let n = node;
  while (ts.isParenthesizedExpression(n) ||
    ts.isAsExpression(n) ||
    ts.isSatisfiesExpression(n) ||
    ts.isNonNullExpression(n))
    n = n.expression;
  return n;
};
/** The object literal of `export const <exportName> = { ... }` (also with a type, as, satisfies). */
const storyObject = (sf, exportName) => {
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st))
      continue;
    for (const decl of st.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || decl.name.text !== exportName)
        continue;
      if (!decl.initializer)
        throw new EditError(`${exportName} has no value.`);
      let inner = unwrap(decl.initializer);
      // Storybook's newer format: meta.story({ ... }) (or .extend({ ... }) on a story)
      if (ts.isCallExpression(inner) && ts.isPropertyAccessExpression(inner.expression) && /^(story|extend)$/.test(inner.expression.name.text) && inner.arguments.length === 1)
        inner = unwrap(inner.arguments[0]);
      if (ts.isObjectLiteralExpression(inner))
        return inner;
      throw new EditError(`${exportName} is not a plain object or meta.story({ ... }) (it is built by code), so Storybook cannot edit it. Edit the file by hand.`);
    }
  }
  throw new EditError(`The story export ${exportName} is not in this file as "export const ${exportName} = {...}".`);
};
const propName = (p) => p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? p.name.text : undefined;
const findProp = (obj, name) => {
  let found;
  for (const p of obj.properties)
    if (propName(p) === name)
      found = p; // the last wins, as in JavaScript
  return found;
};
const splice = (source, from, to, text) => source.slice(0, from) + text + source.slice(to);
const IDENT = /^[A-Za-z_$][\w$]*$/;
const keyText = (k) => (IDENT.test(k) ? k : `'${k.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`);
/** A JSON-like value as source: single quotes, unquoted keys where possible. Anything else is refused. */
export const toSource = (value, indent = '', depth = 0) => {
  if (value === null)
    return 'null';
  switch (typeof value) {
    case 'string':
      return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r')}'`;
    case 'number':
      if (!Number.isFinite(value))
        throw new EditError('A number that is not finite cannot be saved.');
      return String(value);
    case 'boolean':
      return String(value);
    case 'object': {
      if (depth > 6)
        throw new EditError('A value nested too deep cannot be saved.');
      const inner = `${indent}  `;
      if (Array.isArray(value)) {
        if (!value.length)
          return '[]';
        const items = value.map((v) => toSource(v, inner, depth + 1));
        const one = `[${items.join(', ')}]`;
        return one.length <= 60 && !one.includes('\n')
          ? one
          : `[\n${items.map((i) => `${inner}${i}`).join(',\n')}\n${indent}]`;
      }
      const entries = Object.entries(value).filter(([, v]) => v !== undefined);
      if (!entries.length)
        return '{}';
      const items = entries.map(([k, v]) => `${keyText(k)}: ${toSource(v, inner, depth + 1)}`);
      const one = `{ ${items.join(', ')} }`;
      return one.length <= 60 && !one.includes('\n')
        ? one
        : `{\n${items.map((i) => `${inner}${i}`).join(',\n')}\n${indent}}`;
    }
    default:
      throw new EditError(`A ${typeof value} cannot be saved into a stories file.`);
  }
};
const lineIndent = (source, pos) => {
  const start = source.lastIndexOf('\n', pos - 1) + 1;
  return /^[ \t]*/.exec(source.slice(start, pos))?.[0] ?? '';
};
/** Set `name: valueText` in an object literal: replace the value if the property is there, else add it at the end. */
const upsert = (source, sf, obj, name, valueText) => {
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
  const multiline = source.slice(obj.getStart(sf), first.getStart(sf)).includes('\n');
  // A trailing comma after the last property is kept: the new property goes after it, with its own comma.
  const afterLast = source.slice(last.getEnd(), obj.getEnd());
  const comma = /^\s*,/.exec(afterLast);
  const at = comma ? last.getEnd() + comma[0].length : last.getEnd();
  if (multiline) {
    const pad = lineIndent(source, first.getStart(sf));
    return comma ? splice(source, at, at, `\n${pad}${prop},`) : splice(source, at, at, `,\n${pad}${prop}`);
  }
  return comma ? splice(source, at, at, ` ${prop},`) : splice(source, at, at, `, ${prop}`);
};
/** Remove a property (and its comma). Nothing happens if it is not there. */
const removeProp = (source, sf, obj, name) => {
  const p = findProp(obj, name);
  if (!p)
    return source;
  const props = obj.properties;
  const index = props.indexOf(p);
  const start = p.getStart(sf);
  let end = p.getEnd();
  const after = /^\s*,/.exec(source.slice(end, obj.getEnd()));
  if (props.length === 1)
    return splice(source, obj.getStart(sf), obj.getEnd(), '{}');
  // the last one on a single line: from the comma before it, so no double space is left
  if (!after && !source.slice(obj.getStart(sf), obj.getEnd()).includes('\n'))
    return splice(source, props[index - 1].getEnd(), end, '');
  if (after)
    end += after[0].length;
  // Take the whole line when the property sits alone on it.
  const lineStart = source.lastIndexOf('\n', start - 1) + 1;
  const lineEnd = source.indexOf('\n', end);
  const alone = !source.slice(lineStart, start).trim() && lineEnd >= 0 && !source.slice(end, lineEnd).trim();
  let out = alone ? splice(source, lineStart, lineEnd + 1, '') : splice(source, start, end, '');
  if (!after) {
    // The last property had no comma of its own: the one before it must go (its trailing comment stays).
    const prev = props[index - 1];
    const comma = /^\s*,/.exec(source.slice(prev.getEnd(), start));
    if (comma)
      out = splice(out, prev.getEnd() + comma[0].length - 1, prev.getEnd() + comma[0].length, '');
  }
  return out;
};
/** Set (and remove) args on a story: `args: { ... }` of the story's object. Only the named keys change. */
const setStoryArgsLf = (source, exportName, set, remove = []) => {
  let text = source;
  const keys = Object.keys(set);
  if (!keys.length && !remove.length)
    throw new EditError('No args to save.');
  const argsObject = (src) => {
    const sf = parse(src);
    const story = storyObject(sf, exportName);
    const prop = findProp(story, 'args');
    if (!prop)
      return { sf, story, args: undefined };
    if (!ts.isPropertyAssignment(prop))
      throw new EditError('args is written in a form Storybook cannot edit.');
    const inner = unwrap(prop.initializer);
    if (!ts.isObjectLiteralExpression(inner))
      throw new EditError('args is not a plain object (it is built by code), so Storybook cannot edit it. Edit the file by hand.');
    return { sf, story, args: inner };
  };
  const first = argsObject(text);
  if (!first.args) {
    if (!keys.length)
      return text;
    const pad = lineIndent(text, first.story.getStart(first.sf));
    const body = toSource(Object.fromEntries(keys.map((k) => [k, set[k]])), pad);
    text = upsert(text, first.sf, first.story, 'args', body);
  }
  else {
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
/** Change the story's `tags: [...]` list: `change` gets the string tags and returns the new list. Tags that are not plain strings are refused. */
const setStoryTagsLf = (source, exportName, change) => {
  const sf = parse(source);
  const story = storyObject(sf, exportName);
  const prop = findProp(story, 'tags');
  let text;
  if (!prop) {
    const next = change([]);
    if (!next.length)
      return source;
    text = upsert(source, sf, story, 'tags', toSource(next));
  }
  else {
    if (!ts.isPropertyAssignment(prop))
      throw new EditError('tags is written in a form Storybook cannot edit.');
    const list = unwrap(prop.initializer);
    if (!ts.isArrayLiteralExpression(list))
      throw new EditError('tags is not a plain list, so Storybook cannot edit it. Edit the file by hand.');
    const current = [];
    for (const el of list.elements) {
      if (!ts.isStringLiteral(el) && !ts.isNoSubstitutionTemplateLiteral(el))
        throw new EditError('tags holds something that is not a plain string.');
      current.push(el.text);
    }
    const next = change([...current]);
    if (next.join('\u0000') === current.join('\u0000'))
      return source;
    // Keep each kept tag's own text; only the changed ones are written new.
    const parts = next.map((t) => {
      const at = current.indexOf(t);
      const el = at >= 0 ? list.elements[at] : undefined;
      return el ? source.slice(el.getStart(sf), el.getEnd()) : toSource(t);
    });
    const multiline = source.slice(list.getStart(sf), list.getEnd()).includes('\n');
    const pad = lineIndent(source, list.getStart(sf));
    const body = multiline && parts.length > 1
      ? `[\n${parts.map((x) => `${pad}  ${x}`).join(',\n')}\n${pad}]`
      : `[${parts.join(', ')}]`;
    text = splice(source, list.getStart(sf), list.getEnd(), body);
  }
  assertParses(text);
  return text;
};

// A file with Windows line endings (CRLF) keeps them: the change is made on plain line ends, then they are put back.
const keepLineEnds = (write) => (source, ...rest) => {
  if (!source.includes('\r\n')) return write(source, ...rest);
  const out = write(source.replace(/\r\n/g, '\n'), ...rest);
  return out.replace(/\r?\n/g, '\r\n');
};
/** Set and remove a story's args (Controls kept), as text; the rest of the file is left as it was. */
export const setStoryArgs = keepLineEnds(setStoryArgsLf);
/** Change a story's tags with `change` (the current list in, the new list out), as text. */
export const setStoryTags = keepLineEnds(setStoryTagsLf);
