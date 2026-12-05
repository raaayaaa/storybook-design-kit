// Edit mode's notes: what the Edit tab, the screen and the server agree on. A note sits on a screen at a spot (x, y as
// fractions of the screen's box, so it follows a size change), with a text and an optional tag (a role). The notes of one
// story are one file in the project: design/edits/notes/<story id>.json. Pure: no DOM, no Node.

export type Note = { id: string; x: number; y: number; text: string; tag: string; resolved: boolean; created: string };
export type NotesFile = { story: string; notes: Note[] };
export type NoteOp =
  | { op: 'add'; note: { x: number; y: number; text: string; tag?: string } }
  | { op: 'resolve'; id: string; resolved: boolean }
  | { op: 'delete'; id: string };

/** Roles only: the kit holds no names. */
export const NOTE_TAGS = ['Product', 'Development', 'Content', 'Design'] as const;
export const NOTES_DIR = 'design/edits/notes';
export const MAX_NOTE = 1000;

/** A story id as a file name. Plain ids stay as they are; any other keeps its letters and gets a number of its own, so two stories never share a file. */
export const safeId = (id: string) => {
  if (/^[A-Za-z0-9_-]{1,160}$/.test(id)) return id;
  let n = 0;
  for (const c of id) n = (Math.imul(n, 31) + (c.codePointAt(0) ?? 0)) >>> 0;
  return `${id.replace(/[^\p{L}\p{M}\p{N}_-]/gu, '_').slice(0, 60)}-${n.toString(36)}`;
};
export const notesFileOf = (story: string) => `${NOTES_DIR}/${safeId(story)}.json`;

const clamp01 = (n: unknown): number | null => (typeof n === 'number' && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : null);

export const parseNotes = (text: string, story: string): NotesFile => {
  try {
    const raw = JSON.parse(text || '{}') as { notes?: unknown };
    const notes = (Array.isArray(raw.notes) ? raw.notes : []).flatMap((n): Note[] => {
      const o = n as Partial<Note> | null;
      if (!o || typeof o.id !== 'string' || typeof o.text !== 'string') return [];
      return [{ id: o.id, x: clamp01(o.x) ?? 0.5, y: clamp01(o.y) ?? 0.5, text: o.text, tag: typeof o.tag === 'string' ? o.tag : '', resolved: o.resolved === true, created: typeof o.created === 'string' ? o.created : '' }];
    });
    return { story, notes };
  } catch {
    return { story, notes: [] };
  }
};

/** The file as it is, when it can be changed without losing anything in it: every note has its own id and text. */
const readable = (text: string): { notes?: Record<string, unknown>[]; [k: string]: unknown } | null => {
  try {
    const raw = JSON.parse(text || '{}') as { notes?: unknown } | null;
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
    if (raw.notes === undefined) return raw as Record<string, unknown>;
    if (!Array.isArray(raw.notes)) return null;
    const whole = raw.notes.every((n) => typeof n === 'object' && n !== null && typeof (n as Note).id === 'string' && typeof (n as Note).text === 'string');
    return whole ? (raw as { notes: Record<string, unknown>[] }) : null;
  } catch {
    return null;
  }
};

/** One change to a notes file's text: add, resolve (or reopen) or delete. Fields the kit does not know are kept. */
export const applyNoteOp = (existing: string, story: string, req: unknown, now = new Date()): { ok: true; text: string; file: NotesFile } | { ok: false; error: string } => {
  const raw = readable(existing);
  if (!raw) return { ok: false, error: `The notes file is broken (${notesFileOf(story)}). Fix or delete it to add notes again.` };
  const notes = [...(raw.notes ?? [])];
  const r = req as Partial<NoteOp> | null;
  if (!r || typeof r !== 'object') return { ok: false, error: 'The note request is empty.' };
  if (r.op === 'add') {
    const n = (r as Extract<NoteOp, { op: 'add' }>).note;
    const text = typeof n?.text === 'string' ? n.text.trim() : '';
    const x = clamp01(n?.x);
    const y = clamp01(n?.y);
    if (!text) return { ok: false, error: 'The note has no text.' };
    if (text.length > MAX_NOTE) return { ok: false, error: `A note can be ${MAX_NOTE} characters at most.` };
    if (x === null || y === null) return { ok: false, error: 'The note has no spot on the screen.' };
    const tag = typeof n?.tag === 'string' && (NOTE_TAGS as readonly string[]).includes(n.tag) ? n.tag : '';
    notes.push({ id: `n${now.getTime().toString(36)}${notes.length}`, x, y, text, tag, resolved: false, created: now.toISOString() });
  } else if (r.op === 'resolve' || r.op === 'delete') {
    const id = (r as { id?: string }).id;
    const at = notes.findIndex((o) => o.id === id);
    if (at < 0) return { ok: false, error: 'This note is not in the file any more.' };
    if (r.op === 'resolve') notes[at] = { ...notes[at], resolved: (r as { resolved?: unknown }).resolved !== false };
    else notes.splice(at, 1);
  } else return { ok: false, error: 'Unknown note action.' };
  const text = `${JSON.stringify({ ...raw, story, notes }, null, 2)}\n`;
  return { ok: true, text, file: parseNotes(text, story) };
};

/** The Edit tab asks for a story's notes, or changes one: { id, story, op? }. The answer: { id, story, notes, error? }. */
export const EVT_NOTES_ASK = `${__KIT_NAME__}/edit/notes-ask`;
export const EVT_NOTES = `${__KIT_NAME__}/edit/notes`;
/** The notes to draw on the screen, and whether the next click places a new one: the manager to the screen. */
export const EVT_NOTES_SHOW = `${__KIT_NAME__}/edit/notes-show`;
/** `cursor`: the pointer while placing; `check`: the path of a resolved note's icon. */
export type NotesShow = { story: string; notes: Note[]; placing: boolean; hidden: boolean; cursor: string; check: string };
/** A note's spot was clicked (or Escape pressed): the screen to the manager. */
export const EVT_NOTE_PLACED = `${__KIT_NAME__}/edit/note-placed`;
/** A note added, resolved or deleted on the screen: the screen to the manager. */
export const EVT_NOTE_DO = `${__KIT_NAME__}/edit/note-do`;
export type NoteDo = { story: string; op: NoteOp };
