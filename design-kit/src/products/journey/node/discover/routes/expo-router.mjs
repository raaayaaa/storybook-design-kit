// Routes of a file-based app folder where every file is a screen (app/ or src/app/): "_layout" and "+" files
// are not screens, "(group)" folders drop out, "index" names its folder.
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';
import { listFiles } from '../source.mjs';
import { addressOfFolders } from './folders.mjs';

export default (appDir) => {
  const root = ['app', 'src/app'].map((d) => join(appDir, d)).find(existsSync);
  if (!root) return { routes: [], problems: ['no app/ or src/app/ folder'] };
  const routes = listFiles(root)
    .filter((f) => /\.(tsx|jsx|ts|js)$/.test(f) && !/^[_+]/.test(basename(f)) && !/\+(api|html|not-found)\.[jt]sx?$/.test(f))
    .map((f) => ({ address: addressOfFolders(root, f, { fileIsSegment: true }), from: f, rule: `screen file ${relative(appDir, f)}` }))
    .filter((r) => r.address);
  return { routes, problems: [], tabs: tabsOf(root, routes) };
};

// a layout that draws a tab bar: Expo Router's Tabs, NativeTabs, or the headless TabList
const TAB_LAYOUT = /<(?:Tabs|NativeTabs|TabList)\b/;
const SHARED_GROUP = /^\([^)]*,[^)]*\)$/;
/**
 * The tab bars, from the files alone: a `_layout` that draws tabs makes each child folder (or file) of its folder a tab.
 * Each tab opens at its plainest address. Every screen under that layout has the tab bar, so it can go to every tab.
 * A shared group folder, "(a,b)", is one set of screens in several tabs, not a tab of its own.
 */
const tabsOf = (root, routes) => {
  const layouts = listFiles(root).filter((f) => /^_layout\.[jt]sx?$/.test(basename(f)) && TAB_LAYOUT.test(safeRead(f)));
  return layouts.flatMap((layout) => {
    const dir = dirname(layout);
    const under = routes.filter((r) => r.from.startsWith(dir + sep));
    const byTab = new Map();
    for (const r of under) {
      const key = relative(dir, r.from).split(sep)[0];
      if (!key || SHARED_GROUP.test(key)) continue;
      (byTab.get(key) ?? byTab.set(key, []).get(key)).push(r);
    }
    const tabs = [...byTab].map(([key, list]) => {
      const first = list.slice().sort((a, b) => a.address.split('/').length - b.address.split('/').length || a.address.length - b.address.length)[0];
      // a tab named after its folder; the first tab ("index") is named after its screen later
      const name = key.replace(/^\(|\)$/g, '').replace(/\.\w+$/, '');
      return { address: first.address, title: name === 'index' ? '' : name };
    });
    return tabs.length > 1 ? [{ layout: relative(root, layout), pages: under.map((r) => r.address), tabs }] : [];
  });
};
const safeRead = (f) => {
  try {
    return readFileSync(f, 'utf8');
  } catch {
    return '';
  }
};
