// Edit mode's notes, Node side: reads and changes one story's notes file, design/edits/notes/<story id>.json. The browser
// sends the story id and the change; the path is built here, never taken from the browser. No link on the way; a write
// goes to a temp file, then a rename.
import { lstatSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { applyNoteOp, notesFileOf, NOTES_DIR, parseNotes } from '../notes.ts';
import { writeSafely } from './save.mjs';

const MAX_BYTES = 512 * 1024;
const isLink = (p) => {
  try {
    return lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
};

/** The notes file of one story inside <root>/design/edits/notes, or null when it isn't safe. */
export const notesPathOf = (root, story) => {
  if (typeof story !== 'string' || !story || story.length > 200) return null;
  const base = resolve(root);
  const file = resolve(base, notesFileOf(story));
  const dir = resolve(base, NOTES_DIR);
  if (dirname(file) !== dir || !file.startsWith(dir + sep)) return null;
  let p = base;
  for (const part of relative(base, file).split(sep)) {
    p = join(p, part);
    if (isLink(p)) return null;
  }
  return file;
};

const readText = (file) => {
  try {
    const t = readFileSync(file, 'utf8');
    return t.length > MAX_BYTES ? null : t;
  } catch (e) {
    return e?.code === 'ENOENT' ? '' : null;
  }
};

/** A story's notes, or a change to them (then the notes after it). */
export const notesOf = (root, story, op) => {
  const file = notesPathOf(root, story);
  if (!file) return { notes: [], error: 'This story cannot have a notes file.' };
  const text = readText(file);
  if (text === null) return { notes: [], error: `The notes file could not be read (${relative(resolve(root), file)}).` };
  if (!op) return { notes: parseNotes(text, story).notes };
  const r = applyNoteOp(text, story, op);
  if (!r.ok) return { notes: parseNotes(text, story).notes, error: r.error };
  mkdirSync(dirname(file), { recursive: true });
  writeSafely(file, r.text);
  return { notes: r.file.notes };
};
