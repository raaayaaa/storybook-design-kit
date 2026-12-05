// Adapter: an app's code -> evidence (source 'code'). Stories come from the running Storybook's index when it is given
// (else the app's stories files); routes from discovery (../discover); moves from the code reader (../maps/nav-scan.ts),
// plus the readers in ./readers for what that reader cannot read: single-file components (.vue, .svelte), Angular templates and
// navigation by screen name. A few small readers add the gaps none of them can see.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { gap, move, route, story } from './evidence.mjs';
import { REASONS } from './reasons.mjs';
import { byString, fits, paramCount, slug } from './words.mjs';
import { readVue } from './readers/vue.mjs';
import { readSvelte } from './readers/svelte.mjs';
import { isAngularComponent, readAngular } from './readers/angular.mjs';
import { pathsOf, readNames } from './readers/names.mjs';
import { parseScript } from './readers/script.mjs';
import { readWiring } from './readers/wiring.mjs';
import { walkFiles } from '../discover/source.mjs';
import { discover } from '../discover/discover.mjs';
import { pathResolver } from '../discover/paths.mjs';
import { metaOf } from '../discover/stories.mjs';
import { buildNavGraph } from '../maps/nav-scan.ts';
import { ts } from '../ts.mjs';

const CODE = /\.(m?[jt]sx?)$/;
const STORIES = /\.stories\.(m?[jt]sx?)$/;
// single-file components the extra readers read (the kit's reader cannot)
const SFC = { '.vue': readVue, '.svelte': readSvelte };
// reasons discovery may give that the engine has words for (others become a code-read-failed gap)
const REASON_IDS = new Set(REASONS.map((r) => r.id).filter((id) => ['unknown-router', 'no-router'].includes(id)));
const RESOLVE_EXT = ['', '.tsx', '.ts', '.jsx', '.js', '.mjs', '.vue', '.svelte', '/index.tsx', '/index.ts', '/index.jsx', '/index.js'];

// a file that cannot be read is read as empty (its part of the reading fails on its own, never the whole source)
// each file is read once per scan (a big app has thousands, and some parts look at every file for every page)
let texts = new Map();
const readText = (f) => {
  if (!texts.has(f)) {
    let t = '';
    try { t = readFileSync(f, 'utf8'); } catch { /* unreadable: read as empty */ }
    texts.set(f, t);
  }
  return texts.get(f);
};
const lineAt = (code, index) => code.slice(0, index).split('\n').length;

// An export name in the words the story tool shows: "WithError" -> "With Error".
const words = (e) => e.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/_/g, ' ');

// A story's id and name: the running Storybook's when its index was given, else worked out the way Storybook does.
export const idOf = (s, x) => s.ids?.[x] ?? `${slug(s.title)}--${slug(words(x))}`;
export const nameOf = (s, x) => s.names?.[x] ?? words(x);
// The index's story entries, one per stories file: its title, exports, ids and names (docs entries left out).
export const storiesOfIndex = (appDir, entries) => {
  const byFile = new Map();
  for (const e of entries) {
    if (e?.type !== 'story' || !e.importPath || !e.exportName || !STORIES.test(e.importPath)) continue;
    const file = resolve(appDir, e.importPath);
    const f = byFile.get(file) ?? { file, title: e.title, exports: [], ids: {}, names: {} };
    f.exports.push(e.exportName);
    f.ids[e.exportName] = e.id;
    f.names[e.exportName] = e.name;
    byFile.set(file, f);
  }
  return [...byFile.values()].sort((a, b) => byString(a.file, b.file));
};

/** One stories file: title, exports and the meta component . */
export const readStoriesFile = (appDir, file) => {
  const code = readFileSync(file, 'utf8');
  // the meta as discovery reads it (export default {...} or const meta = {...}, satisfies and as unwrapped)
  let meta = {};
  try { meta = metaOf(file); } catch { /* unreadable: the plain reading below */ }
  const title = meta.title ?? /\btitle:\s*(['"`])(.*?)\1/.exec(code)?.[2] ?? relative(appDir, file).replace(STORIES, '');
  const component = (meta.component && /^\w+$/.test(meta.component) ? meta.component : '') || (/const meta\b[\s\S]*?\bcomponent:\s*(\w+)/.exec(code)?.[1] ?? '');
  const exports = [...code.matchAll(/export\s+const\s+(\w+)/g)].map((m) => m[1]).filter((x) => x !== '__namedExportsOrder');
  const spec = component && new RegExp(`import\\s+(?:${component}\\b|\\{[^}]*\\b${component}\\b[^}]*\\})\\s+from\\s+['"]([^'"]+)['"]`).exec(code)?.[1];
  const handlers = [...code.matchAll(/\b(on[A-Z]\w*)\s*:\s*\w+\(\)/g)].map((m) => m[1]);
  return { file, title, component, exports, spec, handlers };
};

// Small readers for what the kit's reader cannot see. Each returns [{ file, line, ...details }].
// navigate('Tabs', { screen: 'Home' }) names the inner screen too: that is the one an address belongs to
const byScreenName = (code) =>
  [...code.matchAll(/\.(?:navigate|push|replace)\(\s*['"]([A-Z][\w-]*)['"](?:\s*,\s*\{[^}]*?\bscreen:\s*['"]([\w-]+)['"])?/g)]
    .map((m) => ({ target: m[1], screen: m[2], line: lineAt(code, m.index) }));
// The attributes of a tag up to its closing '>', skipping '>' inside braces ("onBack={() => go()}").
const attrsFrom = (code, start) => {
  let depth = 0;
  for (let i = start; i < code.length; i++) {
    if (code[i] === '{') depth++;
    else if (code[i] === '}') depth--;
    else if (code[i] === '>' && depth === 0) return code.slice(start, i);
  }
  return code.slice(start);
};
// The text of a braced value starting at '{', braces balanced.
const braced = (text, start) => {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return text.slice(start + 1, i);
  }
  return text.slice(start + 1);
};
const clickableBoxes = (code) =>
  [...code.matchAll(/<(div|span|li|img|svg|p)\b/g)]
    .map((m) => ({ m, attrs: attrsFrom(code, m.index + m[0].length) }))
    .filter(({ attrs }) => /\bon(?:Click|Press)=/.test(attrs) && !/\brole=/.test(attrs))
    .map(({ m }) => ({ tag: m[1], line: lineAt(code, m.index) }));

// Where a handler's body goes: back, an address (a template's ${x} becomes :x), or nowhere we can read.
const targetOf = (body) => {
  if (/\b(?:navigate|go)\(\s*-1\s*\)|\.back\(\s*\)|goBack\(\s*\)/.test(body)) return { to: '(previous)', how: 'pop' };
  const m = /\b(?:navigate|push|replace)\(\s*(['"`])(\/[^'"`]*)\1/.exec(body);
  if (!m) return undefined;
  return { to: m[2].replace(/\$\{\s*(?:[\w.]*\.)?(\w+)\s*\}/g, ':$1').split(/[?#]/)[0], how: /\breplace\(/.test(body) ? 'replace' : 'push' };
};
/** Uses of <Component ...> that pass handlers in: [{ line, handlers: [{ name, to?, how? }] }]. */
const handlersPassedIn = (code, component) =>
  [...code.matchAll(new RegExp(`<${component}\\b`, 'g'))]
    .map((m) => {
      const attrs = attrsFrom(code, m.index + m[0].length);
      const handlers = [...attrs.matchAll(/\b(on[A-Z]\w*)=\{/g)].map((h) => ({ name: h[1], ...targetOf(braced(attrs, h.index + h[0].length - 1)) }));
      return { line: lineAt(code, m.index), handlers };
    })
    .filter((x) => x.handlers.length);

// Forms (item 15, round 2). The kit's reader names a form's submit move by its submit button, else "Submit" (words
// the form may never show). Such a move takes the words of the form's submit button (type="submit"), else of the one
// other control inside the form that goes the same way; with neither it is left out, with a quiet reason.
const SUBMIT_FALLBACK = 'Submit';
const formsIn = (code) => [...code.matchAll(/<form\b/g)].map((m) => {
  const end = code.indexOf('</form>', m.index);
  return { start: m.index, end: end < 0 ? code.length : end, startLine: lineAt(code, m.index), endLine: lineAt(code, end < 0 ? code.length : end) };
});
const shownIn = (body, words) => new RegExp(`>\\s*${words}\\s*<|\\b(?:label|title|aria-label|value)=["'{\`]+${words}["'}\`]`, 'i').test(body);
const submitButtonWords = (body) => {
  const m = /<(\w+)\b/g;
  for (let x; (x = m.exec(body));) {
    const attrs = attrsFrom(body, x.index + x[0].length);
    if (!/\btype=["'{`]*submit\b/.test(attrs)) continue;
    const label = /\b(?:label|title|aria-label|value)=["']([^"']+)["']/.exec(attrs)?.[1];
    if (label) return label.trim();
    if (/\/\s*$/.test(attrs)) continue; // self-closing, no label: no words of its own
    const close = body.indexOf(`</${x[1]}>`, x.index);
    const text = close > 0 ? body.slice(x.index + x[0].length + attrs.length + 1, close).replace(/<[^>]*>/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/\s+/g, ' ').trim() : '';
    if (text) return text;
  }
  return undefined;
};
/** Moves after the form rule: renamed, or left out with a gap. */
export const fixFormSubmits = (moves, readCode, gaps) => moves.flatMap((m) => {
  if (m.source !== 'code' || m.control?.words !== SUBMIT_FALLBACK || !m.file || !m.line) return [m];
  const code = readCode(m.file);
  const form = formsIn(code).find((f) => f.startLine <= m.line && m.line <= f.endLine);
  if (!form) return [m];
  const body = code.slice(form.start, form.end);
  if (shownIn(body, SUBMIT_FALLBACK)) return [m];
  const button = submitButtonWords(body);
  const same = [...new Set(moves.filter((x) => x !== m && x.source === 'code' && x.file === m.file && x.from === m.from && x.to === m.to && x.line >= form.startLine && x.line <= form.endLine && x.control?.words && x.control.words !== SUBMIT_FALLBACK).map((x) => x.control.words))];
  const words = button ?? (same.length === 1 ? same[0] : undefined);
  if (words) return [{ ...m, control: { ...m.control, words } }];
  gaps.push(gap('form-submit-unnamed', { at: m.from, file: m.file, line: m.line, details: { to: m.to } }));
  return [];
});

const timerMs = (file, line) => {
  if (!file || !existsSync(file)) return undefined;
  const near = readFileSync(file, 'utf8').split('\n').slice(Math.max(0, line - 2), line + 4).join('\n');
  const ms = /setTimeout\([\s\S]*?,\s*(\d+)\s*\)/.exec(near)?.[1];
  return ms ? Number(ms) : undefined;
};

/** A failure of one part of the code reading, as a gap: the rest of the code source is kept. */
const failed = (part, e, more = {}) => gap('code-read-failed', { ...more, details: { part, error: String(e?.message ?? e).split('\n')[0].slice(0, 300) } });

/**
 * Routes: discovery's table when it exists, else none. Never
 * throws: a discovery failure is a gap, and discovery's own reasons (no router, a router it does not know) are
 * passed through as gaps.
 */
const routesOf = async (appDir, { index, storyRoot }) => {
  const gaps = [];
  {
    try {
      {
        const d = await discover(appDir, { index, storyRoot });
        for (const r of Array.isArray(d?.reasons) ? d.reasons : [])
          gaps.push(REASON_IDS.has(r?.id) ? gap(r.id, { details: { words: r.words ?? '' } }) : failed('discovery', r?.words ?? r?.id ?? 'unknown reason'));
        if (d?.error) gaps.push(failed('discovery', d.error));
        else if (d && typeof d.routes === 'object') {
          const comp = new Map((d.screens ?? []).map((s) => [s.id, s.metaComponent]));
          const fileOf = (how) => /\bin ([^\s;:]+):\d+/.exec(how ?? '')?.[1];
          return {
            from: 'discovery',
            gaps,
            tabs: Array.isArray(d.tabs) ? d.tabs : [],
            records: [
              ...Object.entries(d.routes).map(([pattern, id]) => route(pattern, { story: id, component: comp.get(id) || undefined, file: fileOf(d.how?.[pattern]), via: 'route-file' })),
              ...(d.unjoined?.routes ?? []).map((u) => route(u.address, { component: u.component || undefined, file: fileOf(u.rule), via: 'route-file' }))
            ]
          };
        }
      }
    } catch (e) {
      gaps.push(failed('discovery', e));
    }
  }
  return { from: gaps.length ? 'none (discovery found none)' : 'none', gaps, records: [] };
};

/**
 * An address a reader wrote, as the route pattern it fits ('/plants/fern' and '/plants/:name' -> '/plants/:id'): the
 * plainer pattern wins, as in the join. Real values never reach the model. An address no pattern fits stays as
 * written, so the model can say the app does not list it.
 */
export const fitToRoutes = (address, patterns) => {
  if (typeof address !== 'string' || !address.startsWith('/') || patterns.includes(address)) return address;
  // a fixed pattern part only fits the same word, so '/plants/:name' fits '/plants/:id' and never '/plants/new'
  return patterns.filter((p) => fits(p, address)).sort((a, b) => paramCount(a) - paramCount(b) || byString(a, b))[0] ?? address;
};

/** The file a stories file's component lives in: the kit's answer, else the import resolved by hand. */
const componentFile = (s, kitFile) => {
  if (kitFile && existsSync(kitFile)) return kitFile;
  if (!s.spec || !s.spec.startsWith('.')) return undefined;
  const base = resolve(dirname(s.file), s.spec);
  return RESOLVE_EXT.map((x) => base + x).find((f) => existsSync(f) && statSync(f).isFile());
};

/**
 * Moves from the extra readers, `from` turned from a file into its page's story id. Moves in a file that is no page's
 * component (a tab bar, a layout) are left to other sources: the code alone does not say which pages show it.
 * @returns {{ moves: object[], readFiles: Set<string>, names: Map<string, string>, gaps: object[] }}
 */
const readerMoves = (appDir, files, pageOfFile, patterns, kitFrom) => {
  const rel = (f) => relative(appDir, f);
  const out = [];
  const readFiles = new Set();
  const add = (m) => {
    const from = pageOfFile.get(m.file);
    if (!from) return;
    const words = m.control?.words ?? '';
    // no words: the control is told apart by where it is written (a list row of data, a timer), never by its role
    const control = { ...(words ? { role: m.control.role, words } : { words: '' }), file: m.file, line: m.line };
    out.push({ ...m, from, to: fitToRoutes(m.to, patterns), control });
  };
  const gaps = [];
  for (const f of files) {
    // Angular components are .ts files with their template in a string or a file of their own
    const angular = extname(f) === '.ts' && !STORIES.test(f) && isAngularComponent(readText(f));
    const read = angular ? (code, file) => readAngular(code, file, readText, f) : SFC[extname(f)];
    if (!read) continue;
    try {
      const found = read(readFileSync(f, 'utf8'), rel(f));
      readFiles.add(rel(f));
      for (const m of found) add(m);
    } catch (e) {
      gaps.push(failed(`the ${extname(f)} reader`, e, { file: rel(f), at: pageOfFile.get(rel(f)) }));
    }
  }
  // navigation by screen name: only in an app with a name -> address table (a linking config)
  const scripts = files.filter((f) => CODE.test(f) && !STORIES.test(f) && !f.endsWith('.d.ts')).map((f) => ({ file: rel(f), code: readText(f) }));
  const names = new Map();
  for (const x of scripts) {
    if (!/\bscreens\s*:/.test(x.code)) continue;
    try { for (const [k, v] of pathsOf(parseScript(x.code, x.file))) names.set(k, v); } catch (e) { gaps.push(failed('the screen-name table reader', e, { file: x.file })); }
  }
  if (names.size)
    for (const x of scripts) {
      if (!/\.(?:navigate|push|replace|goBack|back)\(/.test(x.code)) continue;
      // back moves only where the kit's reader found none of its own (it reads back in the files it can read)
      try {
        for (const m of readNames(x.code, x.file, names)) if (m.how !== 'pop' || !kitFrom.has(pageOfFile.get(x.file))) add(m);
      } catch (e) { gaps.push(failed('the screen-name reader', e, { file: x.file, at: pageOfFile.get(x.file) })); }
    }
  return { moves: out, readFiles, names, gaps };
};

/**
 * @param {string} appDir the folder whose code is read (paths are shown relative to it)
 * @param {{ index?: object[], storyRoot?: string, routesDir?: string }} [opts] storyRoot: the folder Storybook runs in (story
 *   paths in the index are relative to it); routesDir: the app whose router is read. Both default to appDir (one app, one folder).
 * @returns {Promise<{ evidence: object[], routesFrom: string }>}
 */
export const fromScan = async (appDir, { index, storyRoot, routesDir } = {}) => {
  texts = new Map(); // a new scan reads the files again (they may have changed)
  const rel = (f) => (f ? relative(appDir, f) : f);
  const gaps = [];
  // every part below is caught on its own: a failure keeps what the other parts read, with a reason
  const unreadable = [];
  const files = walkFiles(appDir, unreadable);
  for (const u of unreadable) gaps.push(failed('the file list', u.e, { file: rel(u.dir) || '.' }));
  const storyFiles = (index ? storiesOfIndex(storyRoot ?? appDir, index) : files.filter((f) => STORIES.test(f)).sort()).flatMap((f) => {
    const file = typeof f === 'string' ? f : f.file;
    try { return [{ ...readStoriesFile(appDir, file), ...(typeof f === 'string' ? {} : f) }]; } catch (e) { gaps.push(failed('a stories file', e, { file: rel(file) })); return []; }
  });
  const stories = storyFiles.flatMap((s) =>
    s.exports.map((x) => story(idOf(s, x), s.title, nameOf(s, x), { component: s.component, file: rel(s.file) }))
  );
  const { from: routesFrom, records: routes, gaps: routeGaps, tabs = [] } = await routesOf(routesDir ?? appDir, { index, storyRoot });
  gaps.push(...routeGaps);

  // the kit's reader, exactly as the layer-1 check calls it
  let graph = { edges: [], unresolved: [], info: {} };
  try {
    if (!ts) throw new Error('no TypeScript compiler in this project');
    const screens = stories.map((s) => ({ id: s.id, title: s.title, name: s.name, storiesFile: join(appDir, s.file), metaComponent: s.component }));
    // every address goes in the table, joined or not, so '/plants/new' is never read as '/plants/:id'
    const table = Object.fromEntries(routes.map((r) => [r.pattern, r.story ?? r.pattern]));
    const g = buildNavGraph(ts, screens, table, undefined, pathResolver(appDir));
    graph = { edges: g?.edges ?? [], unresolved: g?.unresolved ?? [], info: g?.info ?? {} };
  } catch (e) {
    gaps.push(failed('the code reader (nav-scan)', e));
  }

  const moves = [...graph.edges, ...graph.unresolved].map((e) =>
    move(e.from, e.back ? '(previous)' : e.to || e.address, { words: e.label ?? '', file: rel(e.file), line: e.line }, {
      how: e.back ? 'pop' : e.auto ? 'timer' : 'push',
      source: 'code',
      file: rel(e.file),
      line: e.line,
      ...(e.auto ? { ms: timerMs(e.file, e.line) } : {})
    })
  );

  // item 15: a form's submit move named only by the kit's fallback word
  const formGaps = [];
  const fixed = fixFormSubmits(moves, (f) => readText(join(appDir, f)), formGaps);
  moves.length = 0;
  moves.push(...fixed);
  gaps.push(...formGaps);

  // the extra readers, for the files and the kind of navigation the kit's reader cannot read
  const mainOf = (s) => { const ids = s.exports.map((x) => idOf(s, x)); return ids.find((id) => id.endsWith('--default')) ?? ids[0]; };
  // a component file -> its page's main story: the story an address is joined to first, else the first stories file
  const pageOfFile = new Map();
  const routedIds = new Set(routes.map((r) => r.story).filter(Boolean));
  for (const s of [...storyFiles].sort((a, b) => Number(!routedIds.has(mainOf(a))) - Number(!routedIds.has(mainOf(b))))) {
    const main = mainOf(s);
    const f = main && componentFile(s, graph.info[main]?.file);
    if (f && !pageOfFile.has(rel(f))) pageOfFile.set(rel(f), main);
  }
  let extra = { moves: [], readFiles: new Set(), names: new Map(), gaps: [] };
  try {
    extra = readerMoves(appDir, files, pageOfFile, routes.map((r) => r.pattern), new Set(graph.edges.map((e) => e.from)));
  } catch (e) {
    gaps.push(failed('the extra readers', e));
  }
  moves.push(...extra.moves);
  gaps.push(...extra.gaps);

  // item 22: handlers a page's component gets from another file (a route file, App.tsx, a container that renames
  // the prop), read by the wiring reader. The move is the page's, named by its handler ('onWater'): the story pass's
  // press that only reported that handler leads where this one goes, and both stack on one line
  const wiredOut = [];
  try {
    const patterns = routes.map((r) => r.pattern);
    for (const w of readWiring(appDir)) {
      const [file, prop] = String(w.from ?? '').split('#');
      const from = pageOfFile.get(file);
      if (!from || !prop || !w.to) continue;
      wiredOut.push(move(from, fitToRoutes(w.to, patterns), { action: prop, file: w.file, line: w.line }, { how: w.how === 'pop' ? 'pop' : w.how ?? 'push', source: 'code', action: prop, file: w.file, line: w.line }));
    }
  } catch (e) {
    gaps.push(failed('the wiring reader', e));
  }

  const wired = [];
  const routed = new Set(routes.map((r) => r.story).filter(Boolean));
  // the app's own code: never its stories or its tests (a test renders a screen with made-up handlers)
  const sources = files.filter((f) => CODE.test(f) && !STORIES.test(f) && !/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(f) && !/(?:^|\/)__tests__\//.test(f));
  // a page with lines from any reader (the wiring reader's too) is not wired elsewhere
  const hasEdges = new Set([...graph.edges.map((e) => e.from), ...extra.moves.map((m) => m.from), ...wiredOut.map((m) => m.from)]);
  for (const s of storyFiles) {
    try {
      const ids = s.exports.map((x) => idOf(s, x));
      const main = mainOf(s);
      if (!main) continue;
      const compFile = graph.info[main]?.file;
      const specFile = s.spec && rel(resolve(dirname(s.file), s.spec));
      if (!compFile && s.spec && extname(s.spec) && !CODE.test(s.spec) && !extra.readFiles.has(specFile))
        gaps.push(gap('unsupported-file', { at: main, file: specFile }));
      if (s.handlers.length) for (const id of ids) gaps.push(gap('story-buttons-off', { at: id, file: rel(s.file), details: { handlers: [...new Set(s.handlers)] } }));
      if (!compFile || !existsSync(compFile)) continue;
      const code = readFileSync(compFile, 'utf8');
      // a screen name the app's linking table turns into an address is read (above); only the others are a gap
      for (const h of byScreenName(code))
        if (!extra.names.has(h.screen ?? h.target)) gaps.push(gap('moves-by-screen-name', { at: main, file: rel(compFile), line: h.line, details: { target: h.target } }));
      for (const b of clickableBoxes(code))
        gaps.push(gap('no-role-or-name', { at: main, file: rel(compFile), line: b.line, details: { tag: b.tag, where: `${rel(compFile)}:${b.line}`, signals: 'click handler in the code', alsoName: '' } }));
      // handlers given to a routed page from another file: code moves with the handler's name, and a gap when the page has none of its own
      if (!s.component || !routed.has(main)) continue;
      for (const f of sources.filter((f) => f !== compFile))
        for (const p of handlersPassedIn(readText(f), s.component)) {
          for (const h of p.handlers.filter((h) => h.to))
            wired.push(move(main, h.to, { action: h.name, file: rel(f), line: p.line }, { how: h.how, source: 'code', action: h.name, file: rel(f), line: p.line }));
          if (!hasEdges.has(main))
            gaps.push(gap('move-wired-elsewhere', { at: main, file: rel(f), line: p.line, details: { handlers: p.handlers.map((h) => h.name), component: s.component } }));
        }
    } catch (e) {
      gaps.push(failed('the gap readers', e, { file: rel(s.file) }));
    }
  }
  // the tab bar: every screen under a tab layout can go to each tab's first screen
  const tabMoves = [];
  const storyAt = new Map(routes.filter((r) => r.story).map((r) => [r.pattern, r.story]));
  for (const bar of tabs)
    for (const page of new Set(bar.pages)) {
      const from = storyAt.get(page);
      if (!from) continue;
      for (const t of bar.tabs) {
        if (t.address === page) continue;
        const words = t.title || stories.find((x) => x.id === storyAt.get(t.address))?.name || t.address;
        tabMoves.push(move(from, t.address, { role: 'tab', name: words, words }, { how: 'push', source: 'code', file: bar.layout }));
      }
    }
  return { evidence: [...stories, ...routes, ...moves, ...wired, ...wiredOut, ...tabMoves, ...gaps], routesFrom };
};
