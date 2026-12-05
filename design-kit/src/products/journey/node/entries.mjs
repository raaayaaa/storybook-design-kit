// Journeys' side-menu entries: one stories file the kit writes in the project, design/journeys.stories.js, with
// "All journeys" and one map story per journey (tagged kind:map and journey:<id>). Storybook and the builder watch it
// like any stories file, so a rewrite shows in the side menu without a restart. Used by preset.js (through options.cjs) and server.ts.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const ENTRIES_DIR = 'design';
export const ENTRIES_FILE = 'journeys.stories.js';
// journeys of one page that link nowhere yet: one folder of their own
export const ALONE_FILE = 'journeys-alone.stories.js';
export const ENTRIES_GLOB = 'journeys*.stories.js';

/** @param {string} id @param {Set<string>} taken */
const exportName = (id, taken) => {
  const base = `j_${id.replace(/[^\p{ID_Continue}$]/gu, '_')}`;
  let name = base;
  for (let n = 2; taken.has(name); n++) name = `${base}_${n}`;
  taken.add(name);
  return name;
};

const MARK = '// Written by the design kit (Journeys)';

/** The file's text: All journeys first, then each journey by its title, in the model's order. */
/** @param {{ id: string, title: string }[]} journeys */
export const entriesText = (journeys, title = 'Journeys', all = true) => {
  const taken = new Set(['AllJourneys']);
  return [
    `${MARK} from the app's code: one side-menu entry per journey. Rewritten when the journeys change; don't edit.`,
    `export default { title: ${JSON.stringify(title)}, tags: ['kind:map', '!autodocs', '!test', '!manifest'] };`,
    ...(all ? ["export const AllJourneys = { name: 'All journeys', render: () => null };"] : []),
    ...journeys.map(
      (j) => `export const ${exportName(j.id, taken)} = { name: ${JSON.stringify(j.title)}, tags: [${JSON.stringify(`journey:${j.id}`)}], render: () => null };`
    ),
    ''
  ].join('\n');
};

const fileOf = (root) => join(root, ENTRIES_DIR, ENTRIES_FILE);

/** Writes the file only when its text changes (each write makes Storybook read it again), and never over the project's own file. */
const write = (file, text) => {
  try {
    const now = existsSync(file) ? readFileSync(file, 'utf8') : null;
    if (now === text || (now && !now.startsWith(MARK))) return false;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    return true;
  } catch (e) {
    console.warn(`[storybook-design-kit] Journeys could not write ${file}: ${e?.message ?? e}`);
    return false;
  }
};
/** Journeys under Journeys; a journey of one page that leads nowhere else (no line to another journey) in its own folder. */
export const writeEntries = (root, journeys) => {
  const alone = journeys.filter((j) => (j.pages?.length ?? 0) === 1 && !j.jumps?.length);
  const a = write(fileOf(root), entriesText(journeys.filter((j) => !alone.includes(j))));
  const b = write(join(root, ENTRIES_DIR, ALONE_FILE), entriesText(alone, 'Journeys: not linked yet', false));
  return a || b;
};

/** At start: the file from the last run stays as it is; with none yet, All journeys only. */
export const ensureEntries = (root) => {
  if (!existsSync(fileOf(root))) writeEntries(root, []);
};
