// THE ONE PLACE for Screen sizes' words: every label and reason the panel and the toolbar show.
// Rename anything here; nothing else needs to change. Colours live in kit-ui/look.ts, icons in icons.ts.

export const WORDS = {
  sections: { size: 'Screen size' },
  rows: {
    device: 'System bars',
    platform: 'Platform',
    size: 'Size',
    custom: 'Width, height',
    startFrom: 'Start from',
    orientation: 'Orientation',
    camera: 'Camera side',
    browserBar: 'Browser bar',
    frame: 'Device frame',
    length: 'Page length'
  },
  reasons: {
    turnFrameOn: 'Turn Frame on',
    notOnDesktop: 'Not on desktop'
  },
  values: {
    off: 'Off',
    on: 'On',
    keyboard: 'On + keyboard',
    web: 'Web',
    native: 'Native app',
    phone: 'Phone',
    tablet: 'Tablet',
    desktop: 'Desktop',
    custom: 'Custom',
    portrait: 'Portrait',
    landscape: 'Landscape',
    left: 'Left',
    right: 'Right',
    top: 'Top',
    bottom: 'Bottom',
    cropped: 'Cropped',
    full: 'Full length',
    startFromPrompt: 'A preset size'
  },
  /** The Device row: the system parts per size. */
  styles: {
    phone: [
      ['home', 'Phone · home line'],
      ['gesture', 'Phone · gesture bar'],
      ['buttons', 'Phone · 3 buttons']
    ],
    tablet: [
      ['home', 'Tablet · home line'],
      ['taskbar', 'Tablet · taskbar']
    ],
    desktop: [['browser', 'Desktop browser']]
  },
  toolbar: { threeSizes: '3 sizes', zoom: 'Zoom', zoomIn: 'Zoom in', zoomOut: 'Zoom out', fit: 'Fit', actual: '100%' },
  page: (w: number, h: number) => `The page is ${w} × ${h}`,
  shownAt: (pct: number, fit: boolean) => `, shown at ${pct}%${fit ? ' to fit' : ''}`,
  notDrawn: (why: string) => `Screen size is not drawn: ${why}.`,
  snapsTo: (list: string, source: string) => `Snaps to ${list} (${source})`,
  sources: { option: 'from the kit option', css: "from the story's CSS", none: '' }
} as const;
