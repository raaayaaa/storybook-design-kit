// Content, preview side. Added to the preview only when the product is on (preset.js).
// Plain JS and DOM, no React: it works whatever framework draws the stories. It re-runs after a story or docs page renders
// (about 50 ms later) and when the page changes, never from a framework hook.
import { addons } from 'storybook/preview-api';
import { DOCS_ROOT, STORY_ROOT } from './adapter.ts';
import { apply, isActive, quiet, scan, setDirection, stopWatching, watch } from './dom.ts';
import { isPretend, type Pretend } from './pretend.ts';
import { EVT_CLOSE, EVT_OPEN, EVT_TEXTS, WHICH } from '../../kit-ui/texts.ts';
import { G_DIGITS, G_DIRECTION, G_LANGUAGE, G_LENGTH, makeReading, type ContentReader } from './shared.ts';

type Context = { id: string; globals: Record<string, unknown>; parameters?: { designKit?: { contentReader?: ContentReader } }; viewMode?: string };

// The settings are Storybook globals, so they travel in the address and in Share's link.
export const globalTypes = {
  [G_LANGUAGE]: { name: 'Pretend language', description: 'Show the texts in another script: off, persian, mixed, cjk or tall.' },
  [G_DIGITS]: { name: 'Pretend digits', description: 'western or eastern digits.' },
  [G_LENGTH]: { name: 'Pretend length', description: 'off, or long (40% longer).' },
  // Declared here so the setting exists on a Storybook that has none. A host that declares its own `direction` keeps its own (the two merge).
  [G_DIRECTION]: { name: 'Direction', description: 'ltr or rtl.' }
};
export const initialGlobals = { [G_LANGUAGE]: 'off', [G_DIGITS]: 'western', [G_LENGTH]: 'off' };

let globals: Record<string, unknown> = {};
let storyId: string | undefined;
let mode: 'story' | 'docs' = 'story';
let reader: ContentReader | undefined;
let panelOpen = false;
const readings = new WeakMap<ContentReader, ReturnType<typeof makeReading>>();
const readingFor = (r: ContentReader) => readings.get(r) ?? (readings.set(r, makeReading()), readings.get(r)!);
let targets = new Map<string, Element>();
let timer: number | undefined;
let round = 0;

const channel = () => {
  try {
    return addons.getChannel();
  } catch {
    return undefined;
  }
};

const rootEl = (): Element =>
  document.querySelector(mode === 'docs' ? DOCS_ROOT : STORY_ROOT) ?? document.querySelector(`${STORY_ROOT}, ${DOCS_ROOT}`) ?? document.body;

const script = (): Pretend => (isPretend(globals[G_LANGUAGE]) ? globals[G_LANGUAGE] : 'off');

// What the panel gets: the reader's items, or the plain texts. A reader that fails never breaks it.
const publish = async (root: Element, mine: number) => {
  if (!storyId) return;
  const { texts, targets: found } = scan(root);
  targets = found;
  const { items, note, error } = await (reader ? readingFor(reader) : makeReading())(reader, texts, { storyId, globals });
  if (mine === round) channel()?.emit(EVT_TEXTS, { storyId, items, note, error });
};

const pretendNow = () => ({ script: script(), long: globals[G_LENGTH] === 'long', digits: globals[G_DIGITS] === 'eastern' ? ('eastern' as const) : ('western' as const) });

const run = () => {
  const mine = ++round;
  const root = rootEl();
  const pretending = pretendNow();
  quiet(() => {
    apply(root, pretending);
    setDirection(root, ['ltr', 'rtl'].find((d) => d === globals[G_DIRECTION]));
  });
  // Watch only while something needs it: the panel is open, or a pretend setting is on.
  if (panelOpen || isActive(pretending)) watch(root, schedule);
  else stopWatching();
  if (panelOpen) void publish(root, mine);
};
function schedule() {
  window.clearTimeout(timer);
  timer = window.setTimeout(run, 50);
}

// The decorator only reads the story's settings and the optional reader; it draws nothing and returns the story untouched.
export const decorators = [
  (story: () => unknown, context: Context) => {
    globals = context.globals;
    reader = context.parameters?.designKit?.contentReader; // this story's own: never the last story's
    return story();
  }
];

const ch = channel();
if (ch) {
  ch.on('storyRendered', (id: string) => ((storyId = id), (mode = 'story'), schedule()));
  ch.on('docsRendered', (id: string) => ((storyId = id), (mode = 'docs'), schedule()));
  ch.on('globalsUpdated', (e: { globals?: Record<string, unknown> }) => {
    if (e?.globals) globals = e.globals;
    schedule();
  });
  ch.on('storyChanged', () => (targets = new Map()));
  ch.on(EVT_OPEN, () => {
    if (!panelOpen && reader) readingFor(reader).reopen(); // a real open, not a re-announce: a failed load may try again
    panelOpen = true;
    schedule();
  });
  ch.on(EVT_CLOSE, () => {
    // Stop right now (not through the 50 ms wait), so a page that keeps changing cannot keep us listening.
    panelOpen = false;
    window.clearTimeout(timer);
    round++;
    if (!isActive(pretendNow())) stopWatching();
    else schedule();
  });
}
addEventListener(WHICH, (e) => {
  const el = e.composedPath()[0];
  (e as CustomEvent<{ id?: string }>).detail.id = [...targets].find(([, t]) => t === el)?.[0];
});
