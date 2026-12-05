// The kit's own fixed colours. No imports, so the manager, the preview and Node can all read it.
// Everything else comes from the host's Storybook theme (look.ts).
export const KIT = {
  /** Storybook's own Background choices, when the project sets none. Light is the canvas until another is picked. */
  backgrounds: { light: { value: '#F8F8F8' }, dark: { value: '#333333' } },
  /** Text and marks drawn on the light canvas (breakpoint numbers, 3 sizes names). */
  inkLight: '#2E3438',
  /** The drag grips on a custom size's screen edges, in a light host. */
  gripLight: '#4A5560',
  /** Journeys map on a light canvas. On a dark one it takes the theme's colours. */
  map: {
    frame: '#FFFFFF',
    ink: '#2B2622',
    main: '#8A8580',
    back: '#B9B3AC',
    card: '#2B2622',
    cardSub: '#E8E2DB',
    shadow: '0 0 0 3px #FFFFFF, 0 6px 22px rgba(43, 38, 34, 0.18)',
    shadowDark: '0 2px 8px rgba(0, 0, 0, 0.45)',
    lift: '0 1px 3px rgba(43, 38, 34, 0.25)',
    /** Lines from a state, one colour each. */
    paths: ['#12675F', '#A84B0F', '#7A5600'],
    /** "Updating…" on an older picture. */
    updatingBg: '#FFF3E0',
    updatingInk: '#6B3D00'
  },
  /** The journey map's cards that are no screen: one colour for each kind. */
  cards: { start: '#7FD1AE', end: '#B9B3AC', outside: '#9CC3E6', decision: '#F2C261', none: '#C9C4BE', note: '#F4D94F', problem: '#F29A8E', other: '#C3A9F0' },
  /** Click-through: the short note over a screen (light or dark, the opposite of the screen behind it) and the Back chip. */
  click: { toastDark: '#1A1A1A', toastLight: '#F2F2F2', chipBg: '#FFFFFF', chipLine: '#767676', chipInk: '#1A1A1A', shadow: 'rgba(0, 0, 0, 0.3)' },
  /** Layout guides over a screen: margins and padding (pink), the space outside a capped content column (blue), the label. */
  guides: { line: '#D6007A', tint: 'rgba(214, 0, 122, 0.13)', cap: '#1F6FEB', capTint: 'rgba(31, 111, 235, 0.08)', labelBg: 'rgba(26, 26, 26, 0.9)', labelInk: '#FFFFFF' },
  /** Edit mode's notes: the numbered pins on a screen. */
  note: { pin: '#B45309', done: '#6B7280', text: '#FFFFFF', ring: '#FFFFFF' },
  /** Storybook's own outline blue, round the component under the pointer in Edit mode. */
  outline: '#2980B9',
  /** The edit band across the top while editing. */
  band: { bg: '#16213E', text: '#F2F5FB', quiet: '#B9C4DC', line: '#34446E', accent: '#8FB4FF', focus: '#FFFFFF' },
  /** Screen sizes: the drawn device round a sized screen (shell, bars, browser, keyboard). */
  device: {
    shell: '#1A1A1A',
    camera: '#000000',
    screen: '#FFFFFF',
    windowDot: 'rgba(128, 128, 128, 0.55)',
    light: {
      ink: '#1A1A1A',
      bar: '#FFFFFF',
      browser: { bg: '#F1F3F4', pill: '#E3E6E9', ink: '#5F6368', text: '#3C3B3A', line: '#D6D4D2', strip: '#E3E6E9', tab: '#FFFFFF' },
      window: { bg: '#DEE1E6', edge: '#C8CBD0', pill: '#FFFFFF', text: '#3C4043' },
      keys: { bg: '#D3D6DC', key: '#FFFFFF', fn: '#AEB3BC', text: '#1A1A1A' },
      unframed: '0 0 0 1px rgba(0, 0, 0, 0.14), 0 8px 28px rgba(0, 0, 0, 0.18)',
      desktop: '0 0 0 1px #B8BCC2, 0 14px 44px rgba(0, 0, 0, 0.28)',
      phone: '0 14px 44px rgba(0, 0, 0, 0.35)'
    },
    dark: {
      ink: '#F2F2F2',
      bar: '#121214',
      browser: { bg: '#1F1F22', pill: 'rgba(255, 255, 255, 0.16)', ink: '#E8EAED', text: '#E8EAED', line: 'rgba(255, 255, 255, 0.12)', strip: 'rgba(0, 0, 0, 0.28)', tab: 'rgba(255, 255, 255, 0.16)' },
      window: { bg: '#1C1C1E', edge: '#000000', pill: '#2B2B2E', text: '#C8CBD0' },
      keys: { bg: '#2A2A2C', key: '#5B5B5F', fn: '#3D3D40', text: '#F2F2F2' },
      unframed: '0 0 0 1px rgba(255, 255, 255, 0.18), 0 8px 28px rgba(0, 0, 0, 0.18)',
      desktop: '0 0 0 1px #000000, 0 14px 44px rgba(0, 0, 0, 0.28)',
      phone: '0 0 0 1px rgba(255, 255, 255, 0.16), 0 14px 44px rgba(0, 0, 0, 0.35)'
    }
  },
  /** A small menu floating over the board. */
  menuShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
  /** Accessibility: the marks drawn on the screen. */
  a11y: {
    /** A problem outlined on the screen (tap target too small, no focus ring, can't reach), with white words on its label. */
    problem: '#BD0032',
    problemText: '#FFFFFF',
    /** Focus order: the dashed line and the numbered badge's ring and number; the badge is white. */
    focusInk: '#1F2937',
    focusBadge: '#FFFFFF',
    /** Forced colours (an approximation of a high-contrast palette): page, text, links, disabled, focus. */
    forced: { bg: '#000000', text: '#FFFFFF', link: '#FFFF00', disabled: '#3FF23F', focus: '#1AEBFF' }
  },
  /** Design check: an issue outlined on the screen, with white words on its tag (violet: apart from Accessibility's red). */
  design: { issue: '#6D28D9', issueText: '#FFFFFF' },
  /** Review mode: the note shown in place of a story. */
  noteBg: '#FFFFFF',
  noteInk: '#1A1A1A'
} as const;
