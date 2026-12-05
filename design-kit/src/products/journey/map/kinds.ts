// The map's Filter menu: what can be hidden, from what a step or state is (an error, an empty screen, outside the app) or from its situation.
import type { Extra, Journey, Link } from './model';
import type { Names } from './names';

const OTHER = 'Other states';
/** A journey always keeps its ends. */
const ENDS = ['Start', 'End'];
const KINDS: [string, RegExp][] = [
  ['Error', /\b(errors?|fail(s|ed|ure)?|invalid|wrong|incorrect|expired|denied|declined|offline|no (connection|internet)|not (found|sent|saved|available)|unavailable|went wrong)\b/i],
  ['Empty', /\b(empty|nothing|none|no \w+ yet|no (results?|items?|data|tasks?|messages?))\b/i],
  ['Loading', /\b(loading|skeleton|syncing|in progress)\b/i]
];
type Item = Extra & { id: string };
/** "Outside the app · Site" is one kind with the other outside steps. */
const kindText = (x: Item) => (x.kind ?? x.card)?.split(' · ')[0];
const stateKind = (s: Item, names: Names) => kindText(s) ?? KINDS.find(([, words]) => words.test(names.state(s.id)))?.[0] ?? OTHER;

/** What the menu lists: the kinds (the usual three first, unnamed states last), and the situations. */
export const menuOf = (J: Journey, names: Names): { kinds: string[]; situations: string[] } => {
  const found = new Set([...J.pages.map(kindText), ...J.pages.flatMap((p) => p.states.map((s) => stateKind(s, names)))].filter((k): k is string => !!k && !ENDS.includes(k)));
  const usual = KINDS.map(([k]) => k).filter((k) => found.has(k));
  const rest = [...found].filter((k) => !usual.includes(k) && k !== OTHER);
  const all = J.pages.flatMap((p) => [p, ...p.states]).flatMap((x) => x.situations ?? []);
  return { kinds: [...usual, ...rest, ...(found.has(OTHER) ? [OTHER] : [])], situations: [...new Set(all)] };
};

/** The journey without what is hidden. A line through a hidden rectangle goes on to the step after it. */
export const without = (J: Journey, names: Names, hidden: ReadonlySet<string>): Journey => {
  if (!hidden.size) return J;
  const off = (x: Item, kind: string | undefined) => (!!kind && !ENDS.includes(kind) && hidden.has(kind)) || (!!x.situations?.length && x.situations.every((s) => hidden.has(s)));
  const gone = new Map<string, Item>();
  const pages = J.pages
    .filter((p) => !off(p, kindText(p)) || !gone.set(p.id, p))
    .map((p) => ({ ...p, states: p.states.filter((s) => !off(s, stateKind(s, names)) || !gone.set(s.id, s)) }));
  for (const p of J.pages) if (gone.has(p.id)) for (const s of p.states) gone.set(s.id, s);
  // a hidden rectangle's lines: on to every step after it
  const ends = (id: string, seen = new Set<string>()): string[] => {
    if (!gone.has(id)) return [id];
    if (seen.has(id) || !gone.get(id)!.card) return [];
    seen.add(id);
    return J.links.filter((l) => l.from === id).flatMap((l) => ends(l.to, seen));
  };
  const links: Link[] = [];
  for (const l of J.links)
    if (!gone.has(l.from))
      ends(l.to).forEach((to, i) => {
        const doubled = to !== l.to && [...J.links, ...links].some((x) => x.from === l.from && x.to === to);
        if (to !== l.from && !doubled) links.push({ ...l, to, id: i ? `${l.id}~${i + 1}` : l.id, level: i && l.level === 'main' ? 'branch' : l.level });
      });
  return { ...J, start: gone.has(J.start) ? (pages[0]?.id ?? J.start) : J.start, pages, links };
};
