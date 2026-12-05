// Storybook's own font for what the kit draws on a screen: Storybook loads it in its own window only.
const FAMILY = 'Design Kit Sans';
export const SCREEN_FONT = `"${FAMILY}", system-ui, sans-serif`;

// the browser fetches a file only when a mark uses it
if (typeof document !== 'undefined' && document.fonts && ![...document.fonts].some((f) => f.family.includes(FAMILY)))
  for (const [weight, file] of [['400', 'regular'], ['700', 'bold']] as const)
    document.fonts.add(new FontFace(FAMILY, `url(./sb-common-assets/nunito-sans-${file}.woff2)`, { weight }));
