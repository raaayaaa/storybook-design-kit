// Discovery: derive an app's address -> screen story table from the app itself (never from its answer sheet).
// Stories come from the app's story index; routes from the app's own router source (one reader per stack);
// each route is joined to the story whose meta component is the component that route renders.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { basename, join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { aliasesOf, declares, declaringFile, importsOf, renderedIn, resolveSpec, lazyImportOf } from './source.mjs';

// a screen's platform files (sign-in.native.tsx, sign-in.web.tsx) are the same screen
/** Shown by this many addresses or more, a component is shared (a header, a tab bar), not a screen. */
const SHARED_BY = 3;
// and a file reached through a linked package is the same file as its own path (one real path for both)
const real = new Map();
const realOf = (f) => {
  if (!real.has(f)) {
    try {
      real.set(f, realpathSync(f));
    } catch {
      real.set(f, f);
    }
  }
  return real.get(f);
};
const same = (f) => (f ? realOf(f).replace(/\.(native|web|ios|android)(?=\.[cm]?[jt]sx?$)/, '') : f);
// a component named as a whole page is a screen even when several addresses show it (one screen, different content)
const PAGE_NAME = /(Screen|Page)$/;
// shown over a page, not the page itself
const OVER_NAME = /(Modal|Sheet|Dialog|Overlay|Popup|Toast)$/;
// a page's waiting or failed state, shown in place of the page for a moment
const STATE_NAME = /^(Loading|Error|Empty|Skeleton|Splash|Spinner)/;
/** Of the screens a page renders, the page's own: not one shown over it, not a variant of another (XNotFound next to X). */
const ownOf = (hits) => {
  let left = hits.filter((h) => !OVER_NAME.test(h.name ?? ''));
  const real = left.filter((h) => !STATE_NAME.test(h.name ?? ''));
  if (real.length) left = real;
  left = left.filter((h) => !left.some((o) => o !== h && o.name && h.name !== o.name && h.name?.startsWith(o.name)));
  const pages = left.filter((h) => PAGE_NAME.test(h.name ?? ''));
  return pages.length ? pages : left;
};
import { readStories } from './stories.mjs';
import * as angular from './routes/angular.mjs';
import * as expoRouter from './routes/expo-router.mjs';
import * as nextjs from './routes/nextjs.mjs';
import * as reactNavigation from './routes/react-navigation.mjs';
import * as reactRouter from './routes/react-router.mjs';
import * as svelte from './routes/svelte.mjs';
import * as vue from './routes/vue.mjs';

// one route reader per stack (static, so the kit bundles them)
const READERS = { angular, 'expo-router': expoRouter, nextjs, 'react-navigation': reactNavigation, 'react-router': reactRouter, svelte, vue };

// Which reader, from the app's own dependencies (first match wins: a file-router app also lists its base library).
const STACKS = [
  ['@sveltejs/kit', 'svelte'], ['vue-router', 'vue'], ['expo-router', 'expo-router'], ['next', 'nextjs'],
  ['@react-navigation/native', 'react-navigation'], ['react-router-dom', 'react-router'], ['react-router', 'react-router'],
  ['@angular/router', 'angular']
];
export const stackOf = (appDir) => {
  const pkg = JSON.parse(readFileSync(join(appDir, 'package.json'), 'utf8'));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  return STACKS.find(([dep]) => dep in deps)?.[1];
};
const reasonOfNoStack = (appDir) => {
  const pkg = JSON.parse(readFileSync(join(appDir, 'package.json'), 'utf8'));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const names = Object.keys(deps);
  const routerLike = names.filter((n) => /router|routing/i.test(n));
  if (routerLike.length) return { id: 'unknown-router', words: `router dependencies found but unsupported: ${routerLike.join(', ')}` };
  return { id: 'no-router', words: `no known router dependency found in ${join(appDir, 'package.json')}` };
};

// From a route's start (its file, or a named component in it), up to three render steps (a container and its local parts), to components that have
// stories: [{ file, name }] (name = the name it is rendered under, so one file with two components stays two).
const follow = (route, aliases, hasStory) => {
  let start = { file: route.from };
  const spec = route.spec ?? (route.name && importsOf(route.from).get(route.name));
  if (spec) {
    const file = resolveSpec(route.from, spec, aliases);
    start = { file: (route.name && declaringFile(file, route.name, aliases)) || file, local: route.name, name: route.name };
  }
  else if (route.name) {
    // a page loaded lazily: the file it loads, under the name it exports
    const lazy = lazyImportOf(route.from, route.name);
    const file = lazy && resolveSpec(route.from, lazy.spec, aliases);
    if (file) start = lazy.name === 'default' ? { file } : { file: declaringFile(file, lazy.name, aliases) || file, local: lazy.name, name: lazy.name };
    else start = declares(route.from, route.name) ? { file: route.from, local: route.name, name: route.name } : {};
  }
  if (!start.file) return { why: `could not resolve "${route.name ?? route.spec}" to a local file` };
  let level = [start];
  for (let step = 0; step <= 3; step++) {
    const hits = level.filter((l, i) => hasStory(l.file) && level.findIndex((m) => m.file === l.file && m.name === l.name) === i);
    if (hits.length) return { hits, steps: step };
    level = level.flatMap((l) => {
      const imports = importsOf(l.file);
      return renderedIn(l.file, l.local, true).map((tag) => {
        // a part declared in the same file (a container's local view): followed in place
        if (!imports.get(tag)) return tag !== l.local && declares(l.file, tag) ? { file: l.file, local: tag, name: tag } : undefined;
        const file = resolveSpec(l.file, imports.get(tag), aliases);
        return { file: declaringFile(file, tag, aliases) || file, local: tag, name: tag };
      });
    }).filter((l) => l?.file);
  }
  return { why: 'no stories file shows the component this route renders (followed three render steps)' };
};

// A component -> its screen story (the Default export, else the first) and all its stories (the others are
// states). A file with several components with stories: the one of that name. Several titles show it: the one
// whose stories file is named like the component, else not joined.
const screenFor = ({ file, name }, stories, rel) => {
  let group = stories.filter((s) => same(s.componentFile) === same(file));
  if (new Set(group.map((s) => s.metaComponent)).size > 1) group = group.filter((s) => s.metaComponent === name);
  if (!group.length) return { why: `${rel(file)} has stories for several components, none named ${name}` };
  const titles = [...new Set(group.map((s) => s.title))];
  let title = titles[0];
  let note;
  if (titles.length > 1) {
    const base = (f) => basename(f).replace(/(\.stories)?\.\w+$/, '').toLowerCase();
    const named = titles.filter((t) => group.some((s) => s.title === t && base(s.storiesFile) === base(file)));
    if (named.length !== 1) return { why: `${rel(file)} is the meta component of several story titles (${titles.join(', ')}), none clearly its own` };
    title = named[0];
    note = `titles ${titles.join(' + ')} all show ${rel(file)}; screen from "${title}" (stories file named like the component), the others are its states`;
  }
  const own = group.filter((s) => s.title === title);
  const screen = own.find((s) => s.exportName === 'Default');
  if (!screen) note = [note, `no Default story under "${title}"; took its first, ${own[0].id}`].filter(Boolean).join('; ');
  return { screen: screen ?? own[0], group, note };
};

export const discover = async (appDir, { index, storyRoot } = {}) => {
  const stack = stackOf(appDir);
  const reason = !stack ? reasonOfNoStack(appDir) : undefined;
  const reader = stack ? READERS[stack] : undefined;
  const aliases = aliasesOf(appDir, reader?.aliases?.(appDir) ?? []);
  const { how: storiesHow, stories, notes: storyNotes } = readStories(appDir, aliases, { index, storyRoot });
  const rel = (f) => (f ? relative(appDir, f) : f);
  const hasStory = (file) => stories.some((s) => same(s.componentFile) === same(file));
  const { routes: found, problems, tabs = [] } = reader ? reader.default(appDir) : { routes: [], problems: [] };

  // 1. each route to the files with stories it renders
  const first = found.map((r) => ({ ...r, address: r.address.replace(/(.)\/$/, '$1'), ...follow(r, aliases, hasStory) }));
  const key = (h) => `${h.file}#${h.name}`;
  // 1b. a component with a story that many addresses show (a page header, a tab bar) is shared, not a screen: those
  // routes are followed again past it, to the screen of their own
  const shows = new Map();
  for (const j of first) for (const h of j.hits ?? []) shows.set(same(h.file), (shows.get(same(h.file)) ?? 0) + 1);
  const pageFiles = new Set(first.flatMap((j) => (j.hits ?? []).filter((h) => PAGE_NAME.test(h.name ?? '')).map((h) => same(h.file))));
  const shared = new Set([...shows].filter(([f, n]) => n >= SHARED_BY && !pageFiles.has(f)).map(([f]) => f));
  const joined = first.map((j) =>
    j.hits?.some((h) => shared.has(same(h.file))) ? { ...j, why: undefined, hits: undefined, steps: undefined, ...follow(j, aliases, (f) => hasStory(f) && !shared.has(same(f))) } : j
  );
  const names = (hs) => hs.map((h) => `${h.name} (${rel(h.file)})`).join(' + ');
  // 2. a page that renders several screens: keep the one no other address shows on its own (a sheet over its page)
  const sole = new Set(joined.filter((j) => j.hits?.length === 1).map((j) => key(j.hits[0])));
  for (const j of joined.filter((j) => j.hits?.length > 1)) {
    const named = ownOf(j.hits);
    const own = named.length === 1 ? named : named.filter((h) => !sole.has(key(h)));
    if (own.length === 1) j.note = `renders ${names(j.hits)}; kept ${own[0].name}, the one no other address shows`;
    else j.why = `renders several screens (${names(j.hits)}), none clearly its own`;
    j.hits = own.length === 1 ? own : undefined;
  }
  // 2b. one component reached through render steps by several addresses is a shared wrapper, not their screen
  const reached = new Map();
  for (const j of joined.filter((j) => j.hits && j.steps)) reached.set(key(j.hits[0]), (reached.get(key(j.hits[0])) ?? 0) + 1);
  for (const j of joined.filter((j) => j.hits && j.steps && reached.get(key(j.hits[0])) > 1 && !PAGE_NAME.test(j.hits[0].name ?? ''))) {
    j.why = `reaches ${names(j.hits)} through render steps, and so ${reached.get(key(j.hits[0])) > 2 ? `do ${reached.get(key(j.hits[0])) - 1} other addresses` : 'does 1 other address'} (a shared component, not this page's screen)`;
    j.hits = undefined;
  }
  // 3. file -> its screen story and states; anything joined by a fallback rule is listed in notes
  const out = {
    stack: stack ?? '',
    stories: storiesHow,
    routes: {},
    screens: [],
    states: {},
    how: {},
    notes: [...storyNotes],
    reasons: reason ? [reason] : [],
    unjoined: { routes: [], stories: [], problems },
    // the tab bars the router's files draw: [{ layout, pages: [address], tabs: [{ address, title }] }]
    tabs
  };
  if (!stack) {
    out.screens = stories.map((s) => ({
      id: s.id,
      title: s.title,
      name: s.name,
      storiesFile: rel(s.storiesFile),
      metaComponent: s.metaComponent
    }));
    return out;
  }
  const screenOf = new Map();
  for (const j of joined) {
    const s = j.hits ? screenFor(j.hits[0], stories, rel) : { why: j.why };
    if (s.why) { out.unjoined.routes.push({ address: j.address, rule: j.rule, why: s.why, ...(j.name ? { component: j.name } : {}) }); continue; }
    if (out.routes[j.address] && out.routes[j.address] !== s.screen.id) {
      out.unjoined.routes.push({ address: j.address, rule: j.rule, why: `address already joined to ${out.routes[j.address]}` });
      continue;
    }
    const also = Object.keys(out.routes).filter((a) => out.routes[a] === s.screen.id);
    const notes = [j.note, s.note, s.screen.metaFrom, also.length ? `same screen as ${also.join(', ')}` : ''].filter(Boolean);
    out.routes[j.address] = s.screen.id;
    out.how[j.address] = [j.rule, `${j.steps ? `${j.steps} render step${j.steps > 1 ? 's' : ''} to ` : ''}${rel(j.hits[0].file)}`, ...notes].join('; ');
    for (const n of notes) out.notes.push(`${j.address}: ${n}`);
    screenOf.set(s.screen.id, s);
  }
  for (const { screen, group } of screenOf.values()) {
    out.screens.push({ id: screen.id, title: screen.title, name: screen.name, storiesFile: rel(screen.storiesFile), metaComponent: screen.metaComponent });
    out.states[screen.id] = group.filter((s) => s !== screen).map((s) => s.id);
  }
  const placed = new Set([...screenOf.values()].flatMap((v) => v.group.map((s) => s.id)));
  for (const s of stories.filter((s) => !placed.has(s.id)))
    out.unjoined.stories.push({ id: s.id, why: s.componentFile ? `no address renders ${rel(s.componentFile)}` : 'no meta component, and no single local component its story renders' });
  return out;
};


/** How many addresses the folder's router has (0: no router, or none found there). */
export const routeCount = (dir) => {
  try {
    const stack = stackOf(dir);
    return stack ? (READERS[stack].default(dir).routes?.length ?? 0) : 0;
  } catch {
    return 0;
  }
};
