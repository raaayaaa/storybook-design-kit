// The TypeScript compiler every reader uses: the host project's own (the folder Storybook runs in), else the one next
// to the kit. Not bundled: the kit ships without it. `ts` is a live binding, so `useTypescript` can switch it later.
// Only a compiler with the JavaScript API counts: TypeScript 7 (the native one) has none, so a project on it falls
// back to the kit's own.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const tryLoad = (dir) => {
  try {
    const t = createRequire(join(dir, 'noop.js'))('typescript');
    return typeof t?.createSourceFile === 'function' && t.ScriptTarget ? t : undefined;
  } catch {
    return undefined;
  }
};

export let ts = tryLoad(process.cwd()) ?? tryLoad(here);

/** Loads the compiler from this project first. Returns it, or undefined when neither the project nor the kit has one. */
export const useTypescript = (projectDir) => {
  ts = tryLoad(projectDir) ?? tryLoad(here) ?? ts;
  return ts;
};
