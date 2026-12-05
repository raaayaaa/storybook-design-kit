// Journey, Node side: answers the journey map on Storybook's server channel with the journey model built from the
// project's code and its stories (no browser, no crawl). Loaded by preset.js only when the product is on.
// The scan runs when the tab first asks (a Storybook whose tab is never opened reads nothing), then the answer is
// kept until the story list changes or the person presses Storybook's Reload (then the code is read again).
// @ts-expect-error plain JavaScript (Node)
import { aside } from './node/aside.mjs';
// @ts-expect-error plain JavaScript engine
import { fromCode } from './node/engine/from-code.mjs';
// @ts-expect-error plain JavaScript engine
import { buildModel } from './node/engine/model.mjs';
// @ts-expect-error plain JavaScript engine
import { useTypescript } from './node/ts.mjs';
// @ts-expect-error plain JavaScript (Node)
import { initPictures } from './node/pictures.mjs';
// @ts-expect-error plain JavaScript (Node)
import { initLayout } from './node/layout-file.mjs';
// @ts-expect-error plain JavaScript (Node)
import { readWritten, watchWritten, withWritten } from './node/written.mjs';
// @ts-expect-error plain JavaScript (Node)
import { savePublished, takeMissing } from './node/publish.mjs';
// @ts-expect-error plain JavaScript (Node)
import { placesOf } from './node/discover/workspace.mjs';
// @ts-expect-error plain JavaScript (Node)
import { forgetAliases } from './node/discover/source.mjs';
import { EVT_MODEL, EVT_REQUEST, type IndexEntry, type ScanRequest, type ScanResult } from './shared.ts';
import { indexOf } from './map/index-entries.ts';
// @ts-expect-error plain JavaScript (Node)
import { ALONE_FILE, ENTRIES_DIR, ENTRIES_FILE, writeEntries } from './node/entries.mjs';

type Channel = { on: (event: string, fn: (data: unknown) => void) => void; emit: (event: string, data: unknown) => void };

/** Reads one project: its stories (from the given index, else its stories files), addresses and moves, into a model. */
export const scanProject = async (root: string, index?: IndexEntry[]): Promise<ScanResult> => {
  const t0 = Date.now();
  try {
    forgetAliases();
    if (!useTypescript(root)) return { ok: false, root, error: 'no TypeScript compiler found in this project, so its code cannot be read' };
    // a monorepo: Storybook in a package of its own, the app's routes in another
    const { codeDir, routesDir, storyRoot } = placesOf(root);
    const { evidence, routesFrom } = await fromCode(routesDir ?? codeDir, { index, storyRoot });
    return { ok: true, model: buildModel(evidence), root, routesFrom, ms: Date.now() - t0, at: new Date().toISOString() };
  } catch (e) {
    return { ok: false, root, error: String((e as Error)?.message ?? e).split('\n')[0] ?? 'unknown error' };
  }
};

const keyOf = (index: IndexEntry[]) => index.map((e) => `${e.id}|${e.importPath}|${e.exportName}`).sort().join('\n');

type Presets = { apply: (name: string) => Promise<unknown> };
type Generator = () => Promise<{ getIndex: () => Promise<{ entries: Record<string, unknown> }> } | undefined>;

// the journeys that already have a map story of the project's own (tagged journey:<id>): no second entry for them
// (`menu`: this Storybook shows the kit's entries)
const ownMaps = async (generator: Generator) => {
  const ids = new Set<string>();
  let menu = false;
  try {
    for (const e of Object.values((await (await generator())?.getIndex())?.entries ?? {}) as { importPath?: string; tags?: string[] }[]) {
      if (e.importPath?.endsWith(`/${ENTRIES_DIR}/${ENTRIES_FILE}`) || e.importPath?.endsWith(`/${ENTRIES_DIR}/${ALONE_FILE}`)) {
        menu = true;
        continue;
      }
      for (const t of e.tags ?? []) if (t.startsWith('journey:')) ids.add(t.slice('journey:'.length));
    }
  } catch {
    // no index: every journey gets an entry
    menu = true;
  }
  return { ids, menu };
};

/** The answer: the code's journeys with the written ones, read again each time; the side menu's entries follow (one per journey). */
const withMenu = async (root: string, r: ScanResult, known: IndexEntry[], generator: Generator): Promise<ScanResult> => {
  const written = readWritten(root, known);
  if (!r.ok && !written.length) return r;
  const model = withWritten(r.ok ? r.model : buildModel([]), written) as { journeys: { id: string; title: string; pages?: unknown[] }[] };
  const own = await ownMaps(generator);
  if (own.menu) writeEntries(root, model.journeys.filter((j) => j.pages?.length && !own.ids.has(j.id)));
  return r.ok ? { ...r, model } : { ok: true, model, root, routesFrom: 'none', ms: 0, at: new Date().toISOString() };
};

/** Called by preset.js with Storybook's server channel. `root`: the folder Storybook runs in (story paths are relative to it). */
export const init = (channel: Channel, { root, port, presets, configDir, settings }: { root: string; port?: number; presets?: Presets; configDir?: string; settings?: { code?: boolean } }) => {
  initPictures(channel, { root, port, configDir });
  initLayout(channel, { root });
  let last: { key: string; result: Promise<ScanResult> } | undefined;
  const generator: Generator = async () => (await presets?.apply('storyIndexGenerator')) as Awaited<ReturnType<Generator>>;
  let known: IndexEntry[] = [];
  const answer = (r: ScanResult) => withMenu(root, r, known, generator);
  const scan = (key: string, index: IndexEntry[], again = false) => {
    if (last && last.key === key && !again) return last.result;
    known = index;
    const result: Promise<ScanResult> =
      settings?.code === false
        ? Promise.resolve({ ok: true, model: buildModel([]), root, routesFrom: 'none', ms: 0, at: new Date().toISOString() })
        : (aside(import.meta.url, root, index.length ? index : undefined) as Promise<ScanResult>);
    last = { key, result };
    return result;
  };
  // at start, in the background: read the code with Storybook's own story index, the same one the map asks with
  void (async () => {
    try {
      const g = await generator();
      if (!g || last) return;
      const index = indexOf((await g.getIndex()).entries);
      if (!last && index.length) await answer(await scan(keyOf(index), index));
    } catch {
      // no index yet: the map's first request reads the code
    }
  })();
  channel.on(EVT_REQUEST, async (data) => {
    const req = (data ?? {}) as Partial<ScanRequest>;
    const index = Array.isArray(req.index) ? req.index.filter((e) => e && e.type === 'story') : [];
    channel.emit(EVT_MODEL, await answer(await scan(keyOf(index), index, req.again)));
  });
  // a written journey was saved: open maps follow
  watchWritten(root, async () => last && channel.emit(EVT_MODEL, await answer(await last.result)));
};

/**
 * storybook build: the map read once and saved in the published Storybook (node/publish.mjs), so it opens there as it does in
 * storybook dev. Returns the folder to copy, or null when the code could not be read.
 */
export const publish = async ({ root, presets, configDir, settings }: { root: string; presets?: Presets; configDir?: string; settings?: { code?: boolean } }) => {
  const generator: Generator = async () => (await presets?.apply('storyIndexGenerator')) as Awaited<ReturnType<Generator>>;
  let index: IndexEntry[] = [];
  try {
    index = indexOf((await (await generator())?.getIndex())?.entries);
  } catch {
    // no index: the reader finds the stories files itself
  }
  const read: ScanResult =
    settings?.code === false
      ? { ok: true, model: buildModel([]), root, routesFrom: 'none', ms: 0, at: new Date().toISOString() }
      : ((await aside(import.meta.url, root, index.length ? index : undefined)) as ScanResult);
  const result = await withMenu(root, read, index, generator);
  // the side menu's entries were just written: Storybook's story list for this build is read again, so they are in it
  // (on a fresh copy the list was made before they existed)
  try {
    ((await generator()) as { invalidateAll?: () => void } | undefined)?.invalidateAll?.();
  } catch {
    // an older Storybook without it: the entries come with the next build
  }
  return savePublished({ root, configDir, result, index });
};

/** After storybook build: pictures of the screens that have none yet (node/publish.mjs). */
export const takePictures = (args: { root: string; outputDir: string; configDir?: string; start?: { w: number; h: number }; log?: (s: string) => void }) => takeMissing(args) as Promise<number>;
