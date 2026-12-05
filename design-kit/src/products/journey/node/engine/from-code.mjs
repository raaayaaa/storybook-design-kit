// Adapter: the page-first code reader (../reader) -> evidence (source 'code'). Stories come from Storybook's index;
// pages, their addresses and every move from the reader. What the reader cannot follow becomes a gap with its reason.
import { relative, resolve } from 'node:path';
import { gap, move, outside, route, story } from './evidence.mjs';
import { idOf, nameOf, readStoriesFile, storiesOfIndex } from './from-scan.mjs';
import { ts } from '../ts.mjs';
import reader from '../reader/index.cjs';

const { journey } = reader;

const fileLine = (at) => { const m = /^(.*):(\d+)$/.exec(at ?? ''); return m ? { file: m[1], line: Number(m[2]) } : { file: at }; };

export const fromCode = async (appDir, { index, storyRoot } = {}) => {
  const gaps = [];
  const storyFiles = index ? storiesOfIndex(storyRoot ?? appDir, index) : [];
  const stories = storyFiles.flatMap((f) => {
    let s = f;
    try { s = { ...readStoriesFile(appDir, f.file), ...f }; } catch { /* the index's own title and names */ }
    return s.exports.map((x) => story(idOf(s, x), s.title, nameOf(s, x), { component: s.component, file: relative(appDir, s.file) }));
  });

  const res = journey(appDir, { ts });
  const addr = new Map(res.pages.map((p) => [p.name, p.paths[0]]));
  const rel = (f) => relative(appDir, resolve(res.root, f));
  // the page's own component, or the one screen with stories it only puts in place
  const shown = new Set(stories.map((s) => s.component).filter(Boolean));
  const componentOf = (p) => {
    const own = p.name.split(' ')[0];
    const inside = shown.has(own) ? [] : p.wraps.filter((w) => shown.has(w));
    return inside.length === 1 ? inside[0] : own;
  };
  const routes = res.pages.flatMap((p) => p.paths.map((pattern) => route(pattern.startsWith('/') ? pattern : `/${pattern}`, { name: p.name, component: componentOf(p), file: rel(p.file), via: 'route-file' })));
  const at = (p) => (p.paths[0].startsWith('/') ? p.paths[0] : `/${p.paths[0]}`);

  const moves = [], others = [];
  const sharedAt = new Map(res.shared.map((e) => [e.at, e]));
  // a page's own elements, then the shared ones it shows (a side menu, a settings menu)
  for (const p of res.pages) for (const e of [...p.elements, ...(p.usesShared ?? []).map((a) => sharedAt.get(a)).filter(Boolean)]) {
    const { file, line } = fileLine(e.at);
    const control = { words: e.label?.includes('${') ? '' : (e.label ?? ''), file: rel(file), line };
    const how = e.automatic ? 'redirect' : 'push';
    // drawn by the layout around the pages (a side menu): the app's navigation, on every page inside it
    const shell = !!e.layout;
    if (shell && !e.automatic) control.inNav = true;
    const k = e.ends.kind;
    if (k === 'page') for (const t of e.ends.to) { const to = addr.get(t); if (to && t !== p.name) moves.push(move(at(p), to.startsWith('/') ? to : `/${to}`, control, { how, source: 'code', file: rel(file), line, ...(shell ? { shell } : {}) })); }
    else if (k === 'back') moves.push(move(at(p), '(previous)', control, { how: 'pop', source: 'code', file: rel(file), line }));
    else if (k === 'outside') others.push(outside(at(p), control));
    else if (k.startsWith('⚠')) gaps.push(gap('not-followed', { at: at(p), file: rel(file), line, details: { words: e.label ?? '', why: e.ends.why, kind: k.slice(2) } }));
  }
  return { evidence: [...stories, ...routes, ...moves, ...others, ...gaps], routesFrom: 'the page-first code reader' };
};
