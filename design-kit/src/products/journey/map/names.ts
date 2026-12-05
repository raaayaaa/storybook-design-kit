// The names the map shows: a page's name, a state's name, any place a reason points at, a journey's title.
// From the model, and from the running Storybook's own story names when the tab has them.
import type { Model } from './model';

export type StoryName = { title: string; name: string };
export type Names = {
  page: (id: string) => string;
  state: (id: string) => string;
  isState: (id: string) => boolean;
  /** a page, a state ("Page: State"), or what was written (an address) */
  at: (id: string | null | undefined) => string;
  journey: (id: string) => string;
};

const lastPart = (t: string | undefined) => String(t ?? '').split('/').filter(Boolean).pop() ?? '';
const deslug = (s: string) => {
  const t = String(s).replace(/[-_]+/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export const namesOf = (model: Model, stories: Record<string, StoryName> = {}): Names => {
  const stateOf = new Map<string, string>();
  for (const p of Object.values(model.pages)) for (const s of p.states ?? []) stateOf.set(s, p.id);
  for (const j of model.journeys) for (const p of j.pages) for (const s of p.states) if (!stateOf.has(s.id)) stateOf.set(s.id, p.id);
  const page = (id: string) => {
    const p = model.pages[id];
    if (p?.name && p.name !== 'Default') return p.name;
    const st = stories[p?.story ?? id];
    if (st) return lastPart(st.title) || st.name;
    return p?.title ? lastPart(p.title) : id;
  };
  const state = (id: string) => {
    const own = model.pages[id];
    if (own?.name && own.name !== 'Default') return own.name;
    const st = stories[own?.story ?? id];
    if (st) return st.name && st.name !== 'Default' ? st.name : lastPart(st.title);
    const m = /--(.+)$/.exec(id);
    return deslug(m ? m[1]! : id);
  };
  return {
    page,
    state,
    isState: (id) => stateOf.has(id),
    at: (id) => {
      if (!id) return '';
      if (model.pages[id]) return page(id);
      const of = stateOf.get(id);
      if (of) return `${page(of)}: ${state(id)}`;
      if (stories[id]) return page(id);
      return id;
    },
    journey: (id) => model.journeys.find((j) => j.id === id)?.title ?? id
  };
};
