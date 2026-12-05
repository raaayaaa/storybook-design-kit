// Journey, Node side: reads and writes one journey's saved layout (Edit layout). One file per journey in the project:
// design/edits/layout/journey-<safe id>.json. The browser sends only the journey id and the
// layout; the path is built here, never taken from the browser. Writes go to a temp file, then a rename, so a file is
// never half written. An empty layout deletes the file (Reset). A link (symlink) in the way is refused.
import { lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { EVT_LAYOUT, EVT_LAYOUT_GET, EVT_LAYOUT_SAVE } from '../shared.ts';
import { emptyLayout, isEmptyLayout, LAYOUT_DIR, layoutFileOf, layoutProblem, layoutText, normaliseLayout } from '../map/layout-file.ts';

const MAX_BYTES = 512 * 1024;

const isLink = (p) => {
  try {
    return lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
};

/** The file of one journey, inside <root>/design/edits/layout, or null when the id or a folder on the way is not safe. */
export const layoutPathOf = (root, journey) => {
  if (typeof journey !== 'string' || !journey.trim() || journey.length > 200) return null;
  const base = resolve(root);
  const file = resolve(base, layoutFileOf(journey));
  const dir = resolve(base, LAYOUT_DIR);
  if (dirname(file) !== dir || relative(base, file).startsWith('..') || !file.startsWith(dir + sep)) return null;
  // no link anywhere from the root to the file (design, design/edits, design/edits/layout, the file)
  let p = base;
  for (const part of relative(base, file).split(sep)) {
    p = join(p, part);
    if (isLink(p)) return null;
  }
  return file;
};

/**
 * One journey's layout from disk. No file: an empty layout. A file that can't be read or isn't valid JSON (a merge
 * conflict, say): not ok, so editing stays off and the next move can't write over the moves in it.
 */
export const readLayout = (root, journey) => {
  const file = layoutPathOf(root, journey);
  if (!file) return { ok: false, error: 'This journey id cannot have a layout file.', layout: emptyLayout() };
  const rel = relative(resolve(root), file);
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (e) {
    if (e?.code === 'ENOENT') return { ok: true, layout: emptyLayout(), file: rel };
    return { ok: false, error: `The layout file could not be read (${rel}).`, layout: emptyLayout() };
  }
  if (text.length > MAX_BYTES) return { ok: false, error: 'The layout file is too big to read.', layout: emptyLayout() };
  try {
    return { ok: true, layout: normaliseLayout(JSON.parse(text || '{}')), file: rel };
  } catch {
    return { ok: false, error: `The layout file is broken (${rel}). Fix or delete it to edit this journey again.`, layout: emptyLayout() };
  }
};

// what the person changed since `base`, on top of what the file has now (another window, a git pull)
const merged = (base, mine, disk) => {
  const out = { frames: {}, links: {}, routes: {} };
  for (const part of Object.keys(out))
    for (const key of new Set([...Object.keys(mine[part] ?? {}), ...Object.keys(disk[part] ?? {})])) {
      const [b, m, d] = [base, mine, disk].map((l) => l[part]?.[key]);
      const value = JSON.stringify(m) === JSON.stringify(b) ? d : m;
      if (value !== undefined) out[part][key] = value;
    }
  return normaliseLayout(out);
};

/** Writes one journey's layout (sorted, whole numbers). Empty: the file goes. `base`: the layout the changes were made on. */
export const writeLayout = (root, journey, raw, base) => {
  const file = layoutPathOf(root, journey);
  if (!file) return { ok: false, error: 'This journey id cannot have a layout file.' };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'The layout must be an object.' };
  const now = readLayout(root, journey);
  if (!now.ok) return { ok: false, error: now.error };
  const layout = base ? merged(normaliseLayout(base), normaliseLayout(raw), now.layout) : normaliseLayout(raw);
  const problem = layoutProblem(layout);
  if (problem) return { ok: false, error: problem };
  const rel = relative(resolve(root), file);
  try {
    if (isEmptyLayout(layout)) {
      rmSync(file, { force: true });
      return { ok: true, file: rel, layout };
    }
    const text = layoutText(layout);
    if (text.length > MAX_BYTES) return { ok: false, error: 'The layout is too big to save.' };
    mkdirSync(dirname(file), { recursive: true });
    if (layoutPathOf(root, journey) !== file) return { ok: false, error: 'The layout folder is not a plain folder.' };
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tmp, text, { flag: 'wx' });
    renameSync(tmp, file);
    return { ok: true, file: rel, layout };
  } catch (e) {
    return { ok: false, error: `The layout was not saved: ${String(e?.message ?? e).split('\n')[0]}` };
  }
};

/** Answers the journey map: get (read) and save (write); each answer names the journey and the request number. */
export const initLayout = (channel, { root }) => {
  const answer = (req, res) => channel.emit(EVT_LAYOUT, { journey: req?.journey, n: req?.n, ...res });
  channel.on(EVT_LAYOUT_GET, (req) => answer(req, readLayout(root, req?.journey)));
  channel.on(EVT_LAYOUT_SAVE, (req) => answer(req, writeLayout(root, req?.journey, req?.layout, req?.base)));
};
