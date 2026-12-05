// Where the app is, when Storybook runs in a folder of its own (a monorepo: apps/storybook next to apps/app). The folder
// Storybook runs in comes first; when its router finds no addresses there, the workspace's packages are tried and the
// one with the most addresses is the app. Reads only.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { routeCount } from './discover.mjs';

/** How far up from Storybook's folder a workspace root is looked for. */
const UP = 4;
const isDir = (p) => {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
};
const json = (p) => {
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    return undefined;
  }
};

/** The workspace's package globs: pnpm-workspace.yaml's `packages:` list, else package.json's `workspaces`. */
const globsOf = (dir) => {
  const yaml = join(dir, 'pnpm-workspace.yaml');
  if (existsSync(yaml)) {
    const lines = readFileSync(yaml, 'utf8').split('\n');
    const at = lines.findIndex((l) => /^packages\s*:/.test(l));
    if (at >= 0) {
      const out = [];
      for (const l of lines.slice(at + 1)) {
        const m = l.match(/^\s*-\s*['"]?([^'"#]+?)['"]?\s*(#.*)?$/);
        if (m?.[1]) out.push(m[1]);
        else if (l.trim() && !l.trim().startsWith('#')) break;
      }
      return out;
    }
  }
  const ws = json(join(dir, 'package.json'))?.workspaces;
  const list = Array.isArray(ws) ? ws : Array.isArray(ws?.packages) ? ws.packages : undefined;
  return list?.filter((g) => typeof g === 'string');
};

/** The folders a glob names: `apps/*`, `packages/**` (a few levels), or a plain path. Negations are left out. */
const expand = (root, glob) => {
  if (glob.startsWith('!')) return [];
  const parts = glob.replace(/\/+$/, '').split('/');
  const walk = (dir, i) => {
    if (i === parts.length) return [dir];
    const p = parts[i];
    if (p === '**') {
      const out = [dir];
      const down = (d, depth) => {
        if (depth > 3) return;
        for (const n of safeList(d)) if (!n.startsWith('.') && n !== 'node_modules' && isDir(join(d, n))) out.push(join(d, n)), down(join(d, n), depth + 1);
      };
      down(dir, 1);
      return out.flatMap((d) => walk(d, i + 1));
    }
    if (p.includes('*')) {
      const re = new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
      return safeList(dir).filter((n) => re.test(n) && n !== 'node_modules' && isDir(join(dir, n))).flatMap((n) => walk(join(dir, n), i + 1));
    }
    return isDir(join(dir, p)) ? walk(join(dir, p), i + 1) : [];
  };
  return walk(root, 0);
};
const safeList = (d) => {
  try {
    return readdirSync(d);
  } catch {
    return [];
  }
};

/** The workspace root above `dir`, if any. */
const workspaceOf = (dir) => {
  let d = resolve(dir);
  for (let i = 0; i <= UP; i++) {
    const globs = globsOf(d);
    if (globs?.length) return { root: d, globs };
    if (dirname(d) === d) return undefined;
    d = dirname(d);
  }
  return undefined;
};

/**
 * Where to read: { codeDir, routesDir, storyRoot }. One app in one folder: all three are `root`. Storybook in a
 * monorepo package of its own: the routes come from the workspace package with the most addresses, and the code is
 * read from the workspace root (stories and screens may live in any package).
 */
export const placesOf = (root) => {
  const here = { codeDir: root, routesDir: root, storyRoot: root };
  if (routeCount(root) > 0) return here;
  const ws = workspaceOf(root);
  if (!ws) return here;
  let best = { dir: '', n: 0 };
  for (const dir of new Set(ws.globs.flatMap((g) => expand(ws.root, g)))) {
    if (dir === resolve(root) || !existsSync(join(dir, 'package.json'))) continue;
    const n = routeCount(dir);
    if (n > best.n) best = { dir, n };
  }
  return best.n ? { codeDir: ws.root, routesDir: best.dir, storyRoot: root } : here;
};
