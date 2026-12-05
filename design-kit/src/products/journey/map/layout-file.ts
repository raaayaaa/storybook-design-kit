// Journeys Edit layout, the saved file both halves agree on: how far each frame
// moved from its default place and how far each line's segments moved, per journey. One file per journey:
// design/edits/layout/journey-<journey id>.json in the project. No imports: the manager and the
// dev server both load it.
// The text is deterministic: keys in sorted order, whole numbers, no zero entries, two-space indent, a trailing newline. The
// same layout always reads the same, so a review sees only what moved. An empty layout has no file.
export type SavedLayout = {
  /** Frame id -> how far it moved from its default place, in map units. */
  frames: Record<string, { dx: number; dy: number }>;
  /** Arrow key -> how far its middle lane moved, in map units (down or right is positive). */
  links: Record<string, number>;
  /** Arrow key -> a short fingerprint of its automatic route when it was nudged (segment directions and count, e.g. "HVHVH:5"). Older files have none. */
  routes?: Record<string, string>;
};

/** Limits a layout is held to (a bigger one is refused, not cut). */
export const LAYOUT_LIMITS = { entries: 2000, keyLength: 1000, value: 100_000 } as const;

export const emptyLayout = (): SavedLayout => ({ frames: {}, links: {} });

const whole = (v: unknown): number => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(-LAYOUT_LIMITS.value, Math.min(LAYOUT_LIMITS.value, n)) : 0;
};
const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** Whole numbers, no zero entries, keys in sorted order. Anything else in the input is dropped. */
export const normaliseLayout = (l: unknown): SavedLayout => {
  const out = emptyLayout();
  const src = record(l);
  const frames = record(src.frames);
  for (const id of Object.keys(frames).sort()) {
    const f = record(frames[id]);
    const dx = whole(f.dx);
    const dy = whole(f.dy);
    if (dx || dy) out.frames[id] = { dx, dy };
  }
  const links = record(src.links);
  for (const key of Object.keys(links).sort()) {
    const v = whole(links[key]);
    if (v) out.links[key] = v;
  }
  // a route fingerprint is kept only for a line that still has a nudge
  const routes = record(src.routes);
  for (const key of Object.keys(routes).sort()) {
    const v = routes[key];
    if (typeof v !== 'string' || !/^[HV]{1,40}:\d{1,3}$/.test(v)) continue;
    if (Object.keys(out.links).some((k) => k === key || k.startsWith(`${key}#`))) (out.routes ??= {})[key] = v;
  }
  return out;
};

export const isEmptyLayout = (l: SavedLayout): boolean => !Object.keys(l.frames).length && !Object.keys(l.links).length;

/** Is this layout too big or are its keys too long? An error to show, or '' when it is fine. */
export const layoutProblem = (l: SavedLayout): string => {
  const keys = [...Object.keys(l.frames), ...Object.keys(l.links), ...Object.keys(l.routes ?? {})];
  if (keys.length > LAYOUT_LIMITS.entries) return `A layout can hold ${LAYOUT_LIMITS.entries} moves at most.`;
  if (keys.some((k) => !k || k.length > LAYOUT_LIMITS.keyLength)) return 'A layout key is empty or too long.';
  return '';
};

/** The file's text: sorted keys, whole numbers, a trailing newline. */
export const layoutText = (l: SavedLayout): string => `${JSON.stringify(normaliseLayout(l), null, 2)}\n`;

/** The file's folder in the project. */
export const LAYOUT_DIR = 'design/edits/layout';
/** A journey id as a safe file name. */
export const safeId = (id: string): string =>
  id.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}._-]/gu, '-').replace(/^\.+/, '').slice(0, 120);
/** One journey's file, from the project root. An id with other signs (a space, brackets) keeps its letters and gets a number of its own, so two ids never share a file. */
export const layoutFileOf = (journey: string): string => {
  const id = journey.normalize('NFC');
  const safe = safeId(id) || 'unnamed';
  if (safe === id) return `${LAYOUT_DIR}/journey-${safe}.json`;
  let n = 0;
  for (const c of id) n = (Math.imul(n, 31) + (c.codePointAt(0) ?? 0)) >>> 0;
  return `${LAYOUT_DIR}/journey-${safe.slice(0, 100)}-${n.toString(36)}.json`;
};
