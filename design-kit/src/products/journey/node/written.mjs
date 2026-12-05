// Journeys written by hand (or by an agent): design/journeys/<name>.json in the project. Each becomes a journey of the model, next to
// the ones read from the code; one with the same id takes that one's place.
import { existsSync, readdirSync, readFileSync, watch } from 'node:fs';
import { join } from 'node:path';

export const WRITTEN_DIR = 'design/journeys';
const list = (x) => (Array.isArray(x) ? x.filter((y) => y && typeof y === 'object') : []);
const text = (x) => (typeof x === 'string' && x.trim() ? x.trim() : undefined);

/** One file as a journey: every step and state is kept, in the file's order. `known`: the ids of Storybook's stories. */
export const journeyOf = (id, file, known) => {
  const at = (x) => `${id}/${x}`;
  const pages = {};
  const parent = new Map();
  // a screen the journey comes back to is a step of its own (home, home~2); links by its story go to the first
  const own = (s, i) => {
    const id = at(text(s.id) ?? text(s.story) ?? `step-${i}`);
    let free = id;
    for (let k = 2; pages[free]; k++) free = `${id}~${k}`;
    return free;
  };
  let n = 0;
  const pageOf = (s) => {
    const page = own(s, ++n);
    const missing = text(s.story) && known && !known.has(s.story);
    const story = missing ? undefined : text(s.story);
    const opens = text(s.opens);
    const situations = Array.isArray(s.situations) ? s.situations.map(text).filter(Boolean) : [];
    const more = { story, name: text(s.name), tag: text(s.tag), note: text(s.note), kind: text(s.kind), ...(opens ? { opens } : {}), ...(situations.length ? { situations } : {}) };
    pages[page] = { id: page, ...more, states: [] };
    // no screen: a rectangle with its words
    return { id: page, ...more, ...(story ? {} : { card: missing ? 'Story not found' : (more.kind ?? (opens ? 'Another map' : 'No screen yet')) }), marks: [] };
  };
  const step = (s) => {
    const p = pageOf(s);
    return {
      ...p,
      states: list(s.states).map((x) => {
        const st = pageOf(x);
        parent.set(st.id, p.id);
        pages[p.id].states.push(st.id);
        return st;
      })
    };
  };
  const stages = list(file.stages).map((s) => ({ title: text(s.title) ?? 'Stage', steps: list(s.steps).map(step) }));
  const steps = [...stages.flatMap((s) => s.steps), ...list(file.steps).map(step)].map((p, i) => ({ ...p, col: i }));
  // no links written: each step leads to the next
  const written = file.links ? list(file.links).map((l) => ({ ...l, from: at(l.from), to: at(l.to) })) : steps.slice(1).map((p, i) => ({ from: steps[i].id, to: p.id }));
  const links = written
    .filter((l) => pages[l.from] && pages[l.to])
    .map((l, i) => ({ id: `${id}-${i}`, from: l.from, to: l.to, words: text(l.words) ?? '', button: text(l.button), kind: text(l.words) ? 'link' : 'next', level: 'branch', sources: ['design'] }));
  // the main path: from the first step, always the first link
  for (let p = steps[0]?.id, seen = new Set(); p && !seen.has(p); ) {
    seen.add(p);
    const l = links.find((x) => x.from === p && !seen.has(x.to) && !parent.has(x.to));
    if (l) l.level = 'main';
    p = l?.to;
  }
  return {
    journey: {
      id, title: text(file.title) ?? id, origin: 'design', written: true, start: steps[0]?.id, pages: steps, jumps: [],
      // a state under its own step needs no line
      links: links.filter((l) => parent.get(l.to) !== l.from),
      ...(stages.length ? { stages: stages.map((s) => ({ title: s.title, pages: s.steps.map((p) => p.id) })) } : {})
    },
    pages,
    links,
    lost: written.length - links.length
  };
};

/** The journeys in the project's files. One that can't be read is named in the terminal, the rest stay. */
export const readWritten = (root, index = []) => {
  const dir = join(root, WRITTEN_DIR);
  if (!existsSync(dir)) return [];
  const known = index.length ? new Set(index.map((e) => e.id)) : undefined;
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().flatMap((f) => {
    try {
      const j = journeyOf(f.slice(0, -5), JSON.parse(readFileSync(join(dir, f), 'utf8')), known);
      if (j.lost) console.warn(`[storybook-design-kit] ${WRITTEN_DIR}/${f}: ${j.lost} link${j.lost > 1 ? 's' : ''} to a step that isn't in the file`);
      return [j];
    } catch (e) {
      console.warn(`[storybook-design-kit] ${WRITTEN_DIR}/${f} can't be read: ${e?.message ?? e}`);
      return [];
    }
  });
};

export const withWritten = (model, written) => {
  const ids = new Set(written.map((w) => w.journey.id));
  return {
    ...model,
    journeys: [...written.map((w) => w.journey), ...model.journeys.filter((j) => !ids.has(j.id))],
    pages: Object.assign({}, model.pages, ...written.map((w) => w.pages)),
    links: [...written.flatMap((w) => w.links), ...model.links]
  };
};

/** Calls `changed` a moment after a file was saved. */
export const watchWritten = (root, changed) => {
  let soon;
  if (existsSync(join(root, WRITTEN_DIR)))
    watch(join(root, WRITTEN_DIR), () => {
      clearTimeout(soon);
      soon = setTimeout(changed, 300);
    });
};
