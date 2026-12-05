// Text styles (Node only): most design systems give a text its style through a component (<Heading size="md">). The styles
// offered are the ones the project already gives that component, so nothing is written that it doesn't know.
import { tsApi } from './csf.mjs';

const PROPS = ['textStyle', 'variant', 'size', 'level', 'fontSize'];
/** How one tag writes a prop: its value and its exact code ("md" or {6}), or null when it is no plain value. */
const literal = (ts, attr, sf) => {
  const init = attr.initializer;
  const v = init && ts.isJsxExpression(init) ? init.expression : init;
  return v && (ts.isStringLiteral(v) || ts.isNumericLiteral(v)) ? { value: v.text, code: init.getText(sf) } : null;
};
/** Every <name ...> tag in a file. */
const tagsOf = (source, name) => {
  const ts = tsApi();
  const sf = ts.createSourceFile('file.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out = [];
  const visit = (n) => {
    if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && n.tagName.getText(sf) === name) {
      const attrs = n.attributes.properties.filter((a) => ts.isJsxAttribute(a));
      out.push({
        line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1,
        text: ts.isJsxOpeningElement(n) ? n.parent.children.map((c) => c.getText(sf)).join(' ').replace(/\s+/g, ' ').trim() : '',
        after: n.tagName.getEnd(),
        spread: attrs.length < n.attributes.properties.length,
        attrs: new Map(attrs.map((a) => [a.name.getText(sf), { start: a.initializer?.getStart(sf), end: a.initializer?.getEnd(), lit: literal(ts, a, sf) }]))
      });
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
};

/** The values the project's files give a component's style prop (the one this text has, else the first in use): { prop, codes: value -> code }, or null for fewer than two. */
const stylesOf = (name, props, sources) => {
  const by = new Map(PROPS.map((p) => [p, new Map()]));
  for (const source of sources)
    if (source.includes(`<${name}`))
      for (const t of tagsOf(source, name)) for (const p of PROPS) if (t.attrs.get(p)?.lit) by.get(p).set(t.attrs.get(p).lit.value, t.attrs.get(p).lit.code);
  const own = PROPS.filter((p) => p in props);
  const [prop, codes] = [...by].find(([p, c]) => c.size > 1 && (!own.length || own.includes(p))) ?? [];
  return prop ? { prop, codes } : null;
};

/**
 * The tag that gives a text its style, and its file with another style: { ok, key, text, now, styles } or { ok: false, why }.
 * `drawn`: the components that draw it, outer first; `open(file)`: [key, source] of a project file, or null.
 */
export const placeTextStyle = (drawn, words, to, open, sources) => {
  for (const d of drawn) {
    const file = open(d.file);
    const styles = file && stylesOf(d.name, d.props, sources());
    if (!styles) continue;
    const { prop, codes } = styles;
    const now = d.props[prop] === undefined ? '' : String(d.props[prop]);
    let tags = tagsOf(file[1], d.name).filter((t) => (now ? t.attrs.get(prop)?.lit?.value === now : !t.attrs.has(prop) && !t.spread));
    if (d.line) tags = tags.filter((t) => t.line === d.line);
    if (tags.length > 1) tags = tags.filter((t) => t.text === words);
    if (tags.length !== 1) continue;
    const at = tags[0].attrs.get(prop);
    const names = [...codes.keys()].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    if (to !== undefined && !codes.has(to)) return { ok: false, why: `The project has no ${d.name} with this style` };
    const code = codes.get(to ?? names[0]);
    const [start, end, put] = at ? [at.start, at.end, code] : [tags[0].after, tags[0].after, ` ${prop}=${code}`];
    return { ok: true, key: file[0], text: file[1].slice(0, start) + put + file[1].slice(end), now: now || 'Default', styles: names };
  }
  return { ok: false, why: 'Set by a library or the code' };
};
