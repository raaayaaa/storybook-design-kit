// Channel events. The kit's name comes from package.json (the build puts it in).
/** Public: sent on every change of the screen size; the payload is ScreenSizeEvent (src/index.ts). */
export const EVT_SCREEN_SIZE = `${__KIT_NAME__}/screen-size`;
// Inside the product, preview to manager: the widths the story's CSS switches at, a zoom gesture over the page, the page's height.
export const EVT_CSS_WIDTHS = `${__KIT_NAME__}/screen-size-css-widths`;
export const EVT_ZOOM = `${__KIT_NAME__}/screen-size-zoom`;
/** The app's own colour at the top and bottom of the screen: the system bars take it. */
export const EVT_PAGE_EDGES = `${__KIT_NAME__}/screen-size-page-edges`;
export const EVT_PAGE_HEIGHT = `${__KIT_NAME__}/screen-size-page-height`;
// Manager to preview: whether the view can move now (zoomed in, or a long page); the page only takes Space and drags then.
export const EVT_CAN_PAN = `${__KIT_NAME__}/screen-size-can-pan`;
