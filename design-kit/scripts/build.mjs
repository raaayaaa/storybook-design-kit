// Build: type check first (fails the build on any type error), then one manager bundle per product, then the public types.
// Needs esbuild and tsc on the path or in node_modules/.bin. No network.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const bin = (name) => resolve(root, 'node_modules/.bin', name);
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: 'inherit' });
const { name } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));

rmSync(resolve(root, 'dist'), { recursive: true, force: true });
run(bin('tsc'), ['-p', 'tsconfig.json', '--noEmit']);

// The kit's own manager files (src/kit/*.tsx): shared by every product, loaded by preset.js when a product needs them.
for (const file of readdirSync(resolve(root, 'src/kit')).filter((f) => f.endsWith('.tsx'))) {
  run(bin('esbuild'), [
    `src/kit/${file}`,
    `--outfile=dist/kit/${file.replace(/\.tsx$/, '.js')}`,
    '--bundle',
    '--format=esm',
    '--platform=browser',
    '--target=es2022',
    '--jsx=transform',
    `--define:__KIT_NAME__=${JSON.stringify(name)}`,
    '--external:react',
    '--external:storybook/*',
    '--external:@storybook/*'
  ]);
}

// Every folder in src/products is a product. Its manager.tsx is the file Storybook loads in the manager when it is switched on.
// A product may also have a preview.ts (loaded in the preview, only when it is on) and an options.ts (read by preset.js, only when it is on).
const products = readdirSync(resolve(root, 'src/products'), { withFileTypes: true }).filter((d) => d.isDirectory());
for (const { name: id } of products) {
  run(bin('esbuild'), [
    `src/products/${id}/manager.tsx`,
    `--outfile=dist/products/${id}/manager.js`,
    '--bundle',
    '--format=esm',
    '--platform=browser',
    '--target=es2022',
    '--jsx=transform',
    `--define:__KIT_NAME__=${JSON.stringify(name)}`,
    '--external:react',
    '--external:storybook/*',
    '--external:@storybook/*'
  ]);
  if (existsSync(resolve(root, `src/products/${id}/preview.ts`))) {
    run(bin('esbuild'), [
      `src/products/${id}/preview.ts`,
      `--outfile=dist/products/${id}/preview.js`,
      '--bundle',
      '--format=esm',
      '--platform=browser',
      '--target=es2022',
      `--define:__KIT_NAME__=${JSON.stringify(name)}`,
      '--external:storybook/*',
      '--external:@storybook/*',
      // a dependency the host's bundler loads, never copied into the kit's files
      '--external:axe-core'
    ]);
  }
  // A server.ts runs in Node on Storybook's server channel (dev only). Its compiler (typescript) comes from the host project.
  if (existsSync(resolve(root, `src/products/${id}/server.ts`))) {
    run(bin('esbuild'), [
      `src/products/${id}/server.ts`,
      `--outfile=dist/products/${id}/server.mjs`,
      '--bundle',
      '--format=esm',
      '--platform=node',
      '--target=node20',
      `--define:__KIT_NAME__=${JSON.stringify(name)}`,
      '--external:typescript',
      // the code reader is CommonJS: give it a require in the ESM bundle
      "--banner:js=import { createRequire as __kitRequire } from 'node:module'; const require = __kitRequire(import.meta.url);"
    ]);
  }
  if (existsSync(resolve(root, `src/products/${id}/options.ts`))) {
    run(bin('esbuild'), [
      `src/products/${id}/options.ts`,
      `--outfile=dist/products/${id}/options.cjs`,
      '--bundle',
      '--format=cjs',
      '--platform=node',
      '--target=node18'
    ]);
  }
}
run(bin('tsc'), ['-p', 'tsconfig.json', '--noEmit', 'false', '--declaration', '--emitDeclarationOnly', '--outDir', 'dist/types', '--rootDir', 'src']);
run('node', ['-e', "require('fs').cpSync('dist/types/index.d.ts','dist/index.d.ts');require('fs').rmSync('dist/types',{recursive:true})"]);

// The public types file must stand alone: every relative import in it must point at a file that exists in dist.
const dts = readFileSync(resolve(root, 'dist/index.d.ts'), 'utf8');
for (const m of dts.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]*)['"]/g)) {
  const target = resolve(root, 'dist', m[1]);
  if (![target, `${target}.d.ts`, `${target}/index.d.ts`].some((f) => existsSync(f))) throw new Error(`dist/index.d.ts imports ${m[1]}, which is not in dist`);
}
