// Routes of a folder-based routes tree (src/routes/): every "+page" component is an address, its folders the path.
import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { listFiles } from '../source.mjs';
import { addressOfFolders } from './folders.mjs';

// The library folder's built-in import name, so page imports of "$lib/..." resolve.
export const aliases = (appDir) => [{ key: '$lib', targets: [join(appDir, 'src/lib')] }, { key: '$lib/*', targets: [join(appDir, 'src/lib/*')] }];

export default (appDir) => {
  const root = join(appDir, 'src/routes');
  if (!existsSync(root)) return { routes: [], problems: ['no src/routes/ folder'] };
  const routes = listFiles(root)
    .filter((f) => /\/\+page\.svelte$/.test(f))
    .map((f) => ({ address: addressOfFolders(root, f), from: f, rule: `page component ${relative(appDir, f)}` }))
    .filter((r) => r.address);
  return { routes, problems: [] };
};
