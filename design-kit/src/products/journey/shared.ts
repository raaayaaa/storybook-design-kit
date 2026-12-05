// Journey, both sides: the channel events between the journey map (manager) and the code scan (Storybook's dev server).
// Kept free of Node and browser code, so the manager bundle and the server bundle can both import it.

/** The tab asks for the model. `index`: the running Storybook's story entries, so story ids match the sidebar exactly. */
export const EVT_REQUEST = 'design-kit/journey/request';
/** The server answers with one ScanResult. */
export const EVT_MODEL = 'design-kit/journey/model';

/** One story entry as the tab sends it (the fields the scan reads). */
export type IndexEntry = { type: 'story'; id: string; title: string; name: string; exportName: string; importPath: string };

export type ScanRequest = { index: IndexEntry[]; again?: boolean };

export type ScanResult =
  | {
      ok: true;
      /** The journey model the engine builds (node/engine/model.mjs). */
      model: unknown;
      /** The folder that was read. */
      root: string;
      /** Where the addresses came from (discovery, or none). */
      routesFrom: string;
      /** How long the scan took, in milliseconds. */
      ms: number;
      /** When it was read (ISO time). */
      at: string;
    }
  | { ok: false; error: string; root?: string };

// ---------- Screen pictures ----------
/** The tab asks for pictures, nearest the middle of the view first. */
export const EVT_PIC_ASK = 'design-kit/journey/pictures/ask';
/** The server answers each picture on its own, from the disk at once, a new one when it is taken. */
export const EVT_PIC = 'design-kit/journey/pictures/one';

/** One picture: a story at a window size with the toolbar's settings ("key:value;key:value", Storybook's URL form). */
export type PicSpec = { id: string; w: number; h: number; globals: string };
export type PicAnswer = PicSpec & {
  /** The picture as a data URL (JPEG), or none yet. */
  img?: string;
  /** Where each clickable sits on it (screen pixels), its names (lower case) and address. */
  els?: Clickable[];
  /** The issues the kit's checks found on it: how many of each kind. */
  issues?: Issues;
  /** An older picture: the code changed since it was taken. */
  stale?: boolean;
  /** A new one is being taken. */
  taking?: boolean;
  /** It could not be taken for this code version (Reload story still tries). */
  failed?: boolean;
  /** No hidden browser in this project: the map shows live screens only. */
  noBrowser?: boolean;
};
/** A clickable on a screen, as the picture taker saw it. */
export type Clickable = { x: number; y: number; w: number; h: number; names: string[]; href?: string };
export type Issues = Record<string, number>;
export const picKey = (s: PicSpec) => `${s.id}|${s.w}x${s.h}|${s.globals}`;

// ---------- Edit layout (one saved file per journey, see node/layout-file.mjs) ----------
/** The tab asks for one journey's saved layout: { journey, n }. */
export const EVT_LAYOUT_GET = 'design-kit/journey/layout/get';
/** The tab saves one journey's layout: { journey, n, layout, base: the layout it was made on } (an empty layout deletes the file). */
export const EVT_LAYOUT_SAVE = 'design-kit/journey/layout/save';
/** The server answers both: { journey, n, ok, layout?, error? }. */
export const EVT_LAYOUT = 'design-kit/journey/layout/answer';
export type LayoutAnswer = { journey: string; n: number; ok: boolean; layout?: import('./map/layout-file').SavedLayout; error?: string };

// Click-through: the preview asks for a screen's lines (a story id); the manager answers with ClickData (click/match.ts);
// the preview tells the manager how many screens the person can go back through (0 hides the Back chip).
export const EVT_CLICK_ASK = 'design-kit/journey/click/ask';
export const EVT_CLICK_DATA = 'design-kit/journey/click/data';
export const EVT_CLICK_TRAIL = 'design-kit/journey/click/trail';
/** The global the Click-through button sets: 'on' | 'off'. */
export const G_CLICK = 'clickThrough';

// ---------- A published Storybook (storybook build): the map, saved once while it is built (see node/publish.mjs) ----------
/** The folder in the published Storybook that holds the map, its saved layouts and its pictures. */
export const PUBLISHED_DIR = 'design-kit-journeys';
/** A picture in the published Storybook: its file in PUBLISHED_DIR, where its clickables sit and its issues. */
export type PublishedPic = { file: string; els?: Clickable[]; issues?: Issues };
export type Published = {
  result: ScanResult;
  /** Each journey's saved layout (Edit layout), when it has one. */
  layouts: Record<string, import('./map/layout-file').SavedLayout>;
  /** By picKey: the current picture of each screen. */
  pictures: Record<string, PublishedPic>;
};
