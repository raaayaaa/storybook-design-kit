// Review mode, preview side. Added to the preview only when the product is on (preset.js).
// When the switch is on and the open story is work in progress, a plain cover says so. A visual cover, not security.
// Plain DOM, no React: it works whatever framework draws the stories.
import { KIT } from '../../kit-ui/colours.ts';
import { addons } from 'storybook/preview-api';
import { isWip } from './options.ts';
import { GLOBAL_KEY, pageConfig } from './settings.ts';
import { SPACE, TEXT } from '../../kit-ui/sizes.ts';
import { SCREEN_FONT } from '../../kit-ui/font.ts';

export const COVER_TEXT = 'This is work in progress';
const COVER_ATTR = 'data-kit-review-cover';

// The kind and status tags a host adds with an indexer exist only in the story index, not in the preview. Read once, fail soft.
let indexTags: Map<string, string[]> | undefined;
let loading: Promise<void> | undefined;
type Index = { entries?: Record<string, { id: string; tags?: string[] }> };
const loadIndex = (): Promise<void> =>
  (loading ??= fetch('index.json')
    .then((r) => r.json() as Promise<Index>)
    .then((index) => {
      indexTags = new Map(Object.values(index.entries ?? {}).map((e) => [e.id, e.tags ?? []]));
    })
    .catch(() => {
      indexTags = new Map();
    }));

// Read the index as soon as the preview starts, so the first switch does not wait for it (this file loads only when the product is on).
void loadIndex();

const removeCover = () => document.querySelectorAll(`[${COVER_ATTR}]`).forEach((n) => n.remove());
const addCover = () => {
  if (document.querySelector(`[${COVER_ATTR}]`)) return;
  const cover = document.createElement('div');
  cover.setAttribute(COVER_ATTR, '');
  cover.setAttribute('role', 'status');
  cover.textContent = COVER_TEXT;
  cover.style.cssText =
    'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;' +
    `background:${KIT.noteBg};color:${KIT.noteInk};font:700 ${TEXT.board}px/1.3 ${SCREEN_FONT};text-align:center;padding:${SPACE.section}px`;
  document.body.append(cover);
};

type Context = { id: string; globals: Record<string, unknown>; tags?: string[]; viewMode?: string };

// The story that is open now and whether the cover is wanted for it. Late answers (the index arriving) use this, not what they started with.
let latest: { context: Context; wanted: boolean } | undefined;
const decide = () => {
  if (!latest?.wanted) return removeCover();
  const { context } = latest;
  const tags = [...new Set([...(context.tags ?? []), ...(indexTags?.get(context.id) ?? [])])];
  if (isWip(tags, pageConfig())) addCover();
  else removeCover();
};

// A decorator with no framework in it: it reads the story's tags and the switch, adds or removes one plain element,
// and returns the story untouched. It runs again whenever the story or the switch changes.
export const decorators = [
  (story: () => unknown, context: Context) => {
    latest = { context, wanted: context.globals[GLOBAL_KEY] === 'on' && context.viewMode !== 'docs' };
    decide();
    if (latest.wanted && !indexTags) void loadIndex().then(decide);
    return story();
  }
];

// A story that is missing or fails to start must not sit under an old cover: these events only come with an error, so the cover goes.
for (const event of ['storyMissing', 'storyErrored', 'storyThrewException']) {
  try {
    addons.getChannel().on(event, () => {
      latest = undefined;
      removeCover();
    });
  } catch {
    // No channel: nothing to listen to.
  }
}

// A page with no story decorator (a docs-only page, a story that failed to start) must not keep an old cover.
// Storybook announces the story that is about to show; if the cover belongs to another story, it goes. If the decorator
// already ran for that story, the cover is its own and stays. With no channel the decorator still does the main job.
for (const event of ['storyChanged', 'docsRendered']) {
  try {
    addons.getChannel().on(event, (id: unknown) => {
      if (typeof id !== 'string' || latest?.context.id === id) return;
      latest = undefined;
      removeCover();
    });
  } catch {
    // No channel: nothing to listen to.
  }
}

// The preview always starts at off. The manager applies the person's saved choice as their own change (choiceAtStart),
// so Share's link carries it. A link that sets the global wins.
export const initialGlobals = { [GLOBAL_KEY]: 'off' };
