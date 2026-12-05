// The kit's shared sizes: text, corners, spacing and the canvas dots. A product never writes its own.

/** Text sizes in px. `map`: a card's words on a journey map; `board`: names on a zoomed-out board; `page`: a page's title. */
export const TEXT = { tiny: 11, small: 12, body: 13, title: 14, map: 18, page: 22, board: 28 } as const;

/** Corners in px. `frame`: a screen on a journey map; `pill`: fully round. */
export const CORNER = { small: 4, medium: 6, card: 10, frame: 14, pill: 999 } as const;

/** Padding, margins and gaps in px. `row`: above and below a row; `card`: a card's sides; `section`: between groups; `page`: a page's edge. */
export const SPACE = { hair: 2, tiny: 4, small: 6, medium: 8, row: 10, card: 12, large: 16, section: 24, page: 48 } as const;

/** The space between the canvas dots in px. */
export const DOT_GAP = 24;
