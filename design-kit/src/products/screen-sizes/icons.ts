// The status bar and address bar icons, as inline SVG that takes the text colour (currentColor). Drawn by the frame (frame.ts).
// Each icon: its size in px and the SVG inside, so the drawing can place them without loading a file. Drawn for the kit:
// plain shapes (bars, arcs, rounded boxes), no copied artwork.
export type Icon = { w: number; h: number; viewBox: string; body: string };

/** Signal: four bars, short to tall. */
export const SIGNAL: Icon = {
  w: 18.5,
  h: 12.5,
  viewBox: '0 0 18.5 12.5',
  body: [8, 5.5, 3, 0].map((y, i) => `<rect x="${i * 5}" y="${y}" width="3.5" height="${12.5 - y}" rx="1" fill="currentColor"/>`).join('')
};

/** Wi-Fi: a dot and two arcs above it. */
export const WIFI: Icon = {
  w: 18,
  h: 14,
  viewBox: '0 0 18 14',
  body:
    '<circle cx="9" cy="12" r="1.6" fill="currentColor"/>' +
    '<path d="M5.1 8.4a5.5 5.5 0 0 1 7.8 0M2 5.3a9.9 9.9 0 0 1 14 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
};

/** Battery: a pale outline with its tip, filled almost full. */
export const BATTERY: Icon = {
  w: 27,
  h: 14,
  viewBox: '0 0 27 14',
  body:
    '<rect x="0.5" y="0.5" width="23.5" height="13" rx="3.5" fill="none" stroke="currentColor" opacity="0.35"/>' +
    '<rect x="25" y="4.75" width="2" height="4.5" rx="1" fill="currentColor" opacity="0.4"/>' +
    '<rect x="2.5" y="2.5" width="19.5" height="9" rx="2" fill="currentColor"/>'
};

/** Lock (the address bar): a rounded body and its loop. */
export const LOCK: Icon = {
  w: 16,
  h: 16,
  viewBox: '0 0 16 16',
  body:
    '<path d="M5.75 7.5V5.5a2.75 2.75 0 0 1 5.5 0v2" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
    '<rect x="4" y="7.25" width="9" height="7.75" rx="1.5" fill="currentColor"/>'
};
