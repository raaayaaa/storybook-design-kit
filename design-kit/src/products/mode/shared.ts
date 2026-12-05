// Mode: the settings and the message both sides use.
/** The picked theme: 'light' | 'dark' | 'dim', or 'app' until one is picked (the app's own, untouched). */
export const G_THEME = 'modeTheme';
/** The rough contrast: 'normal' | 'high'. */
export const G_CONTRAST = 'modeContrast';
/** Sent by the preview after each render: what the app has of its own, and whether a rough look can be made. */
export const EVT_HOST = `${__KIT_NAME__}/mode/host`;

/** The app's own light and dark: a global it owns (with its own high contrast when it has one), or a dark style in its CSS. */
export type HostMode =
  | { via: 'global'; global: string; values: { light: string; dark: string }; contrast?: { global: string; values: { normal: string; high: string } } }
  | { via: 'style'; style: HostStyle };
export type HostStyle = { kind: 'attr'; name: string } | { kind: 'class' } | { kind: 'media' };
/** The app's own design systems: a global that picks one, and its choices. */
export type HostSystem = { global: string; options: { value: string; title: string }[] };
export type HostInfo = { host: HostMode | null; rough: boolean; system?: HostSystem | null; /** The app itself is dark now. */ dark?: boolean };
