// The toolbar zoom (Screen sizes) and a journey map, through window events, so neither product imports the other.
// The map, while shown, says its scale; the toolbar's - / Fit / 100% / + then go to the map, not the screen.
import * as React from 'react';

export type MapZoomAsk = { factor: number } | { kind: 'fit' | 'actual' };
const ASK = 'design-kit:map-zoom';
const SCALE = 'design-kit:map-scale';
const g = globalThis as unknown as { __designKitMapScale?: number | null };

/** The map: its scale now, or null when it is gone. */
export const sayMapScale = (k: number | null) => {
  g.__designKitMapScale = k;
  window.dispatchEvent(new Event(SCALE));
};

/** The toolbar: the map's scale while a map is shown, else null. */
export const useMapScale = (): number | null => {
  const [k, setK] = React.useState<number | null>(g.__designKitMapScale ?? null);
  React.useEffect(() => {
    const on = () => setK(g.__designKitMapScale ?? null);
    on();
    window.addEventListener(SCALE, on);
    return () => window.removeEventListener(SCALE, on);
  }, []);
  return k;
};

/** The toolbar: asks the map to zoom. True when a map took it. */
export const askMap = (a: MapZoomAsk): boolean => !window.dispatchEvent(new CustomEvent<MapZoomAsk>(ASK, { detail: a, cancelable: true }));

/** The map: answers the toolbar's zoom while it is shown. */
export const onMapAsk = (run: (a: MapZoomAsk) => void): (() => void) => {
  const on = (e: Event) => {
    e.preventDefault();
    run((e as CustomEvent<MapZoomAsk>).detail);
  };
  window.addEventListener(ASK, on);
  return () => window.removeEventListener(ASK, on);
};
