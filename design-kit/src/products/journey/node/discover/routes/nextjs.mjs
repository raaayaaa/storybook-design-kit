// Routes of a file-based app folder (app/ or src/app/): every page file is an address, its folders the path.
import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { listFiles } from '../source.mjs';
import { addressOfFolders } from './folders.mjs';

export default (appDir) => {
  const root = ['app', 'src/app'].map((d) => join(appDir, d)).find(existsSync);
  if (!root) return { routes: [], problems: ['no app/ or src/app/ folder'] };
  const routes = listFiles(root)
    .filter((f) => /\/page\.(tsx|jsx|ts|js)$/.test(f))
    .map((f) => ({ address: addressOfFolders(root, f), from: f, rule: `page file ${relative(appDir, f)}` }))
    .filter((r) => r.address);
  return { routes, problems: [] };
};
