// Click-through: where a tap leads, from the journey map's lines and the app's addresses. Pure, so it is tested without a browser.

/** A line from one screen: the words of what starts it and the story it opens ('back' for the app's back). */
export type TapLink = { words: string; to: string };
/** One address of the app and the story that shows it ('/plants/:id' -> 'screens-plant--default'). */
export type RouteLink = { pattern: string; story: string };
/** What the preview needs for one screen. */
export type ClickData = { story: string; /** it is on a journey */ known: boolean; links: TapLink[]; routes: RouteLink[] };

type Page = { id: string; story?: string | null; patterns?: string[]; states?: string[] };
type Line = { from: string; to: string; words?: string; button?: string; kind?: string };
export type ModelLike = { pages: Record<string, Page>; links: Line[] };

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/** The lines that start on a story (one of a page's states: also its page's), and every address the app has. */
export const clickData = (model: ModelLike, story: string): ClickData => {
  // a step that is no screen (a decision, something outside the app) is passed through: on to its first link
  const storyOf = (id: string, seen: string[] = []): string | undefined => {
    const p = model.pages[id];
    if (!p || p.story) return p?.story ?? id;
    const on = model.links.find((l) => l.from === id && !seen.includes(l.to));
    return on ? storyOf(on.to, [...seen, id]) : p.patterns ? id : undefined;
  };
  const startsOn = (l: Line) => l.from === story || model.pages[l.from]?.story === story;
  const links: TapLink[] = [];
  const states = Object.values(model.pages).filter((p) => p.states?.some((s) => s === story || model.pages[s]?.story === story));
  const ofPage = new Set(states.flatMap((p) => [p.id, p.story]));
  for (const l of [...model.links.filter(startsOn), ...model.links.filter((x) => ofPage.has(x.from))]) {
    const words = l.button ?? l.words;
    if (!words) continue;
    const to = l.kind === 'back' || l.to === '(previous)' ? 'back' : storyOf(l.to);
    if (to && !links.some((x) => norm(x.words) === norm(words))) links.push({ words, to });
  }
  const routes = Object.values(model.pages).flatMap((p) => (p.story ? (p.patterns ?? []).map((pattern) => ({ pattern, story: p.story! })) : []));
  return { story, known: states.length > 0 || Object.values(model.pages).some((p) => p.story === story), links, routes };
};

/** The line a tapped thing starts, by its words (exactly, ignoring case and spaces). */
export const linkFor = (links: TapLink[], words: string): TapLink | undefined => {
  const w = norm(words);
  return w ? links.find((l) => norm(l.words) === w) : undefined;
};

/** The story an address opens: a plain segment beats a :param, which beats a * catch-all. */
export const routeFor = (routes: RouteLink[], address: string): string | undefined => {
  const parts = address.split(/[?#]/)[0]!.split('/').filter(Boolean);
  let best: { story: string; score: number } | undefined;
  for (const r of routes) {
    const ps = r.pattern.split('/').filter(Boolean);
    let score = 0;
    let ok = true;
    for (let i = 0; i < Math.max(ps.length, parts.length); i++) {
      const p = ps[i];
      if (p === '*' || p === '**') { score += 0; break; }
      if (p === undefined || parts[i] === undefined) { ok = false; break; }
      if (p.startsWith(':') || (p.startsWith('[') && p.endsWith(']'))) score += 1;
      else if (p === parts[i]) score += 2;
      else { ok = false; break; }
    }
    if (ok && (!best || score > best.score)) best = { story: r.story, score };
  }
  return best?.story;
};
