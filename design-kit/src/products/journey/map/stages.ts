// A journey's stages (Set up, First use, Every day ...): its own when it is written in a file, else the folders its screens
// sit in in Storybook's menu: the designer names and orders the folders, the map follows. Each stage gets its own columns, next to each other.
import type { Journey, Page } from './model';
import type { StoryName } from './names';

const folders = (title: string | undefined) => String(title ?? '').split('/').map((x) => x.trim()).filter(Boolean).slice(0, -1);

/** The folder whose subfolders are the stages: the one that splits most of the screens into two or more real groups. */
const stageFolder = (paths: string[][]): string[] | null => {
  let best: { at: string[]; n: number } | null = null;
  const tried = new Set<string>();
  for (const p of paths)
    for (let d = 0; d < p.length; d++) {
      const at = p.slice(0, d), key = at.join('/');
      if (tried.has(key)) continue;
      tried.add(key);
      const size = new Map<string, number>();
      for (const q of paths) if (q.length > d && at.every((x, i) => q[i] === x)) size.set(q[d]!, (size.get(q[d]!) ?? 0) + 1);
      const real = [...size.values()].filter((n) => n > 1);
      const n = [...size.values()].reduce((a, b) => a + b, 0);
      if (real.length > 1 && (!best || n > best.n || (n === best.n && d > best.at.length))) best = { at, n };
    }
  return best && best.n * 2 >= paths.length ? best.at : null;
};

const stepsOf = (J: Journey) => J.links.filter((l) => l.level !== 'everywhere' && l.from !== l.to && !l.jump);

/** The journey with its pages grouped by stage (columns start again in each), or as it was when the menu shows no stages. */
export const withStages = (J: Journey, stories: Record<string, StoryName>): Journey => {
  const pathOf = (id: string | undefined) => folders(id ? stories[id]?.title : undefined);
  if (J.stages) return inStages(J, J.stages);
  const at = stageFolder(J.pages.map((p) => pathOf(p.story)));
  const plain = () => (J.written ? { ...inStages(J, [{ title: '', pages: J.pages.map((p) => p.id) }]), stages: undefined } : J);
  if (!at) return plain();
  const stageAt = (id: string | undefined) => {
    const p = pathOf(id);
    return at.every((x, i) => p[i] === x) ? p[at.length] : undefined;
  };
  const steps = stepsOf(J);
  const stage = new Map<string, string>();
  for (const p of J.pages) {
    const own = stageAt(p.story) ?? p.states.map((s) => stageAt(s.story)).find(Boolean);
    if (own) stage.set(p.id, own);
  }
  // a screen kept elsewhere in the menu (a shared sign-in) goes with the screen it leads to, else the one before it
  for (let changed = true; changed; ) {
    changed = false;
    for (const p of J.pages) {
      if (stage.has(p.id)) continue;
      const near = steps.filter((l) => l.from === p.id).map((l) => stage.get(l.to)).find(Boolean) ?? steps.filter((l) => l.to === p.id).map((l) => stage.get(l.from)).find(Boolean);
      if (near) {
        stage.set(p.id, near);
        changed = true;
      }
    }
  }
  const first = stage.get(J.start) ?? stageAt(J.start);
  for (const p of J.pages) if (!stage.has(p.id) && first) stage.set(p.id, first);
  // the menu's own order, the start's stage first
  const menu = [...new Set(Object.keys(stories).map((id) => stageAt(id)).filter((x): x is string => !!x))];
  const order = [...new Set(stage.values())].sort((a, b) => Number(b === first) - Number(a === first) || menu.indexOf(a) - menu.indexOf(b));
  if (order.length < 2) return plain();
  return inStages(J, order.map((title) => ({ title, pages: J.pages.filter((p) => stage.get(p.id) === title).map((p) => p.id) })));
};

/** Each stage's pages in their own columns, by how far in they are. */
const inStages = (J: Journey, given: { title: string; pages: string[] }[]): Journey => {
  // a screen in no stage is never left out: the start goes first, the rest last
  const placed = new Set(given.flatMap((s) => s.pages));
  const loose = J.pages.map((p) => p.id).filter((id) => !placed.has(id));
  const order = given.map((s, i) => ({ ...s, pages: [...(i === 0 ? loose.filter((id) => id === J.start) : []), ...s.pages, ...(i === given.length - 1 ? loose.filter((id) => id !== J.start) : [])] }));
  const steps = stepsOf(J);
  const main = new Set(steps.filter((l) => l.level === 'main').flatMap((l) => [l.from, l.to]));
  const pages: Page[] = [];
  const stages: NonNullable<Journey['stages']> = [];
  let col = 0;
  for (const [i, { title, pages: members }] of order.entries()) {
    const ids = new Set(members);
    const own = J.pages.filter((p) => ids.has(p.id));
    if (!own.length) continue;
    const inside = steps.filter((l) => ids.has(l.from) && ids.has(l.to));
    const depth = new Map<string, number>();
    const walk = (start: Page) => {
      if (depth.has(start.id)) return;
      depth.set(start.id, 0);
      const queue = [start.id];
      for (let id = queue.shift(); id; id = queue.shift())
        for (const l of inside) if (l.from === id && !depth.has(l.to)) {
          depth.set(l.to, depth.get(id)! + 1);
          queue.push(l.to);
        }
    };
    own.filter((p) => !inside.some((l) => l.to === p.id)).forEach(walk);
    own.forEach(walk);
    const sorted = [...own].sort((a, b) => Number(main.has(b.id)) - Number(main.has(a.id)));
    const rows = new Map<number, number>();
    for (const p of sorted) {
      const d = depth.get(p.id)!;
      rows.set(d, (rows.get(d) ?? -1) + 1);
      pages.push({ ...p, col: col + d, row: rows.get(d) });
    }
    col += Math.max(...depth.values()) + 1;
    stages.push({ title, no: i + 1, pages: own.map((p) => p.id) });
  }
  return { ...J, pages, stages };
};
