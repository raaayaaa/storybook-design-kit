// Everything that names Storybook's own page elements (the manager's canvas) lives here, and nowhere else.
// If a later Storybook moves them, this is the one file to fix. Every read fails soft: when something is not found the
// answer is a short reason (the panel shows it), never an error, and the product draws nothing.
//
// Checked against Storybook 10.6: the preview sits in #storybook-preview-wrapper; inside it one box (the element with data-dragging,
// which Storybook sizes for its own viewport tool) holds the iframe, and its parent is the area the box sits in.

export const SELECTORS = {
  wrapper: '#storybook-preview-wrapper',
  iframe: '#storybook-preview-iframe',
  box: '#storybook-preview-wrapper [data-dragging]',
  area: '#storybook-preview-wrapper > div:has(> [data-dragging])',
  /** Storybook's own zoom control in the toolbar: always hidden while Screen sizes is on (one zoom: the kit's). */
  zoom: '[data-testid="sb-preview-toolbar"] button[aria-label="Change zoom level"]',
  /** Storybook's own Viewport button: hidden while Screen sizes is on (one place for the size: the kit's). */
  viewport: '[data-testid="sb-preview-toolbar"] button[aria-label^="Viewport size"]',
  /** Storybook's Background button: the picked colour's name stands next to its icon. */
  background: '[data-testid="sb-preview-toolbar"] button[aria-label^="Preview background"]',
  /** Storybook's own resize handles on the box. */
  handles: '[data-side], [data-edge]'
} as const;

/** Storybook's own preview page styles: its `sb-` classes and `#storybook-` ids (a media rule only for those is not the story's). */
export const STORYBOOK_OWN_SELECTOR = /(^|[\s>+~(])(\.sb-|#storybook-)/;

/** In the preview (the iframe), not the manager: the body class Storybook gives the `padded` layout. */
export const PREVIEW_PADDED = 'body.sb-main-padded';

/** In the preview: the style Storybook's Background button adds, which paints over the page's own background. */
export const PREVIEW_BACKGROUND = 'style#addon-backgrounds-color';

/** The attributes the kit puts on Storybook's elements, so its CSS names its own marks and not Storybook's. */
export const MARK = { area: 'data-kit-sizes-area', box: 'data-kit-sizes-box', stage: 'data-kit-sizes-stage', overlay: 'data-kit-sizes-overlay', board: 'data-kit-sizes-board' } as const;

export type Parts = { ok: true; area: HTMLElement; box: HTMLElement; iframe: HTMLIFrameElement } | { ok: false; reason: string };

/** The least of a document the finder needs (a real document fits; the tests pass a small fake). */
export type Finder = { querySelector: (selector: string) => Element | null };

const pick = (doc: Finder, selector: string): Element | null => {
  try {
    return doc.querySelector(selector);
  } catch {
    return null; // a selector this browser cannot read
  }
};

/** Finds the canvas parts. Never throws. */
export const findParts = (doc: Finder | undefined = typeof document === 'undefined' ? undefined : document): Parts => {
  if (!doc) return { ok: false, reason: 'there is no page' };
  const area = pick(doc, SELECTORS.area);
  const box = pick(doc, SELECTORS.box);
  const iframe = pick(doc, SELECTORS.iframe);
  if (!area || !box || !iframe) return { ok: false, reason: "Storybook's canvas was not found (this Storybook may be too new for the kit)" };
  return { ok: true, area: area as HTMLElement, box: box as HTMLElement, iframe: iframe as HTMLIFrameElement };
};

/** The element that holds the whole preview (watched for a rebuilt canvas); null when it is not there yet. */
export const findWrapper = (doc: Finder | undefined = typeof document === 'undefined' ? undefined : document): Element | null =>
  doc ? pick(doc, SELECTORS.wrapper) : null;
