// The app's stories: the running Storybook's index when given, else the stories files parsed by hand (never a
// second Storybook started from here). Each story gets its meta component's name and file, so routes can be joined to it.
import { resolve, relative } from 'node:path';
import { ts, parse, listFiles, importsOf, resolveSpec, aliasesOf, innermostRendered } from './source.mjs';

// A stories file's meta: the default export (directly, or through `const meta = {...}`), unwrapped.
export const metaOf = (file) => {
  const sf = parse(file);
  const objs = new Map();
  let meta;
  const unwrap = (e) => (e && (ts.isSatisfiesExpression(e) || ts.isAsExpression(e) || ts.isParenthesizedExpression(e)) ? unwrap(e.expression) : e);
  for (const s of sf.statements) {
    if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) objs.set(d.name.getText(), unwrap(d.initializer));
    if (ts.isExportAssignment(s)) meta = unwrap(s.expression);
  }
  if (meta && ts.isIdentifier(meta)) meta = objs.get(meta.text);
  const prop = (n) => meta && ts.isObjectLiteralExpression(meta) ? meta.properties.find((p) => p.name?.getText() === n) : undefined;
  const title = prop('title');
  const comp = prop('component');
  const exports = sf.statements
    .filter((s) => ts.isVariableStatement(s) && s.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
    .flatMap((s) => s.declarationList.declarations.map((d) => d.name.getText()));
  return {
    title: title && ts.isStringLiteralLike(title.initializer) ? title.initializer.text : undefined,
    component: comp && ts.isPropertyAssignment(comp) ? comp.initializer.getText() : comp?.name?.getText(),
    exports: exports.filter((e) => e !== '__namedExportsOrder')
  };
};

// The tool's id rules, close enough for the hand-parsed fallback: "Screens/Add plant" + "WithError" -> "screens-add-plant--with-error".
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const words = (e) => e.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').replace(/_/g, ' ');

/** All stories: [{ id, title, name, exportName, storiesFile, metaComponent, componentFile }], and how they were read.
 */
export const readStories = (appDir, aliases, { index: given, storyRoot } = {}) => {
  // story paths in the index are relative to the folder Storybook runs in, which may not be the app's (a monorepo)
  const base = storyRoot ?? appDir;
  const index = given ? { how: 'the running Storybook', entries: given } : undefined;
  const notes = [];
  const rows = index
    ? index.entries.filter((e) => e.type === 'story').map((e) => ({ id: e.id, title: e.title, name: e.name, exportName: e.exportName, storiesFile: resolve(base, e.importPath), componentFile: e.componentPath && resolve(base, e.componentPath) }))
    : listFiles(appDir).filter((f) => /\.stories\.[jt]sx?$/.test(f)).flatMap((f) => {
        const m = metaOf(f);
        const title = m.title ?? relative(appDir, f).replace(/\.stories\.\w+$/, '');
        if (!m.title) notes.push(`${relative(appDir, f)}: no title written; used its path "${title}", ids may differ from the story tool's`);
        return m.exports.map((x) => ({ id: `${slug(title)}--${slug(words(x))}`, title, name: words(x), exportName: x, storiesFile: f }));
      });
  const metas = new Map();
  const local = (file, name) => {
    const spec = importsOf(file).get(name.split('.')[0]);
    return spec && resolveSpec(file, spec, aliases ?? aliasesOf(appDir));
  };
  for (const r of rows) {
    if (!metas.has(r.storiesFile)) metas.set(r.storiesFile, metaOf(r.storiesFile));
    const m = metas.get(r.storiesFile);
    // No meta component: the one local component its stories render innermost (a wrapper has children), said so.
    const inner = m.component ? [] : innermostRendered(r.storiesFile).filter((n) => local(r.storiesFile, n));
    if (!m.component && inner.length === 1) r.metaFrom = `no meta component; took ${inner[0]}, the component its story renders`;
    r.metaComponent = m.component ?? (inner.length === 1 ? inner[0] : '');
    // The component's file: the tool's answer, else the stories file's import of the meta component.
    r.componentFile ??= r.metaComponent ? local(r.storiesFile, r.metaComponent) : undefined;
  }
  return { how: index ? `story index (${index.how})` : 'stories files parsed', stories: rows, notes };
};
