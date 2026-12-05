// Journey, manager side: which size the screens are drawn at, their pictures (taken by the dev server, see node/pictures.mjs)
// and which screens draw live. All from the map: pictures for the overview, the real screen when zoomed in.
import { useEffect, useRef, useState } from 'react';
import { useChannel } from 'storybook/manager-api';
import { FORCE_REMOUNT } from 'storybook/internal/core-events';
import { PUBLISHED, publishedImg, publishedNow } from './published';
import { EVT_PIC, EVT_PIC_ASK, picKey, type Clickable, type Issues, type PicAnswer, type PicSpec } from '../shared';
export { DEFAULT_SIZE, globalsText, LIVE_K, LIVE_K_NO_PICTURES, screenSize } from './screens';

// How many live screens this computer gets: from the memory and cores the browser reports.
const baseLiveLimit = () => {
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency || 4;
  return mem >= 16 && cores >= 8 ? 8 : mem >= 8 ? 6 : mem >= 4 ? 4 : 3;
};
export const useLiveLimit = () => {
  const [limit, setLimit] = useState(baseLiveLimit);
  useEffect(() => {
    const base = baseLiveLimit();
    const t = setInterval(() => {
      const m = (performance as Performance & { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
      if (!m) return;
      const used = m.usedJSHeapSize / m.jsHeapSizeLimit;
      setLimit((l) => (used > 0.35 ? Math.max(2, l - 2) : used < 0.2 ? Math.min(base, l + 1) : l));
    }, 5000);
    return () => clearInterval(t);
  }, []);
  return limit;
};

export type Pic = { img?: string; els?: Clickable[]; issues?: Issues; stale?: boolean; taking?: boolean; failed?: boolean };
/**
 * The pictures of the given stories (nearest the middle of the view first). `order` changes as the view moves: the server
 * takes the missing ones in that order and sends only what changed. Asked again now and then, so an older picture is
 * noticed when the code changes. `noBrowser`: this project has no hidden browser, the map draws live screens only.
 */
export const usePictures = (order: string[], size: { w: number; h: number }, globals: string, off: boolean) => {
  const [pics, setPics] = useState<Record<string, Pic>>({});
  const [noBrowser, setNoBrowser] = useState(false);
  // the channel's handlers are set once: they call the ask of the latest render (its size, settings, order)
  const askRef = useRef<(all: boolean, retake?: string | true) => void>(() => {});
  const specOf = (id: string): PicSpec => ({ id, w: size.w, h: size.h, globals });
  const emit = useChannel({
    // Storybook's Reload story button on a map: every picture of it is taken again
    [FORCE_REMOUNT]: () => askRef.current(true, true),
    [EVT_PIC]: (a: PicAnswer) => {
      if (a.noBrowser) return setNoBrowser(true);
      setPics((p) => ({ ...p, [picKey(a)]: { img: a.img ?? p[picKey(a)]?.img, els: a.els ?? p[picKey(a)]?.els, issues: a.issues ?? p[picKey(a)]?.issues, stale: a.stale, taking: a.taking, failed: a.failed } }));
    }
  });
  const base = `${location.origin}${location.pathname.replace(/[^/]*$/, '')}`;
  const orderRef = useRef(order);
  orderRef.current = order;
  const ask = (all: boolean, retake?: string | true) => {
    if (off || PUBLISHED) return;
    const ids = [...new Set(orderRef.current)];
    if (ids.length) emit(EVT_PIC_ASK, { specs: ids.map(specOf), all, base, ...(retake ? { retake } : {}) });
  };
  askRef.current = ask;
  const sizeKey = `${size.w}x${size.h}|${globals}`;
  // a new size or new settings: all of them again
  useEffect(() => ask(true), [sizeKey, off]); // eslint-disable-line react-hooks/exhaustive-deps
  // the view moved: the same list in a new order (only changes come back)
  const orderKey = order.join('|');
  useEffect(() => {
    const t = setTimeout(() => ask(false), 400);
    return () => clearTimeout(t);
  }, [orderKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // now and then: has the code changed?
  useEffect(() => {
    const t = setInterval(() => ask(false), 15000);
    return () => clearInterval(t);
  }, [sizeKey, off]); // eslint-disable-line react-hooks/exhaustive-deps
  // a published Storybook: the pictures saved while it was built, nothing taken
  const saved = PUBLISHED ? publishedNow()?.pictures ?? {} : undefined;
  if (saved) {
    const bySize = Object.fromEntries(Object.keys(saved).map((k) => [k.split('|').slice(0, 2).join('|'), k]));
    const pic = (id: string): Pic | undefined => {
      // this look, else the screen's picture at this size in the look it was taken in
      const p = saved[picKey(specOf(id))] ?? saved[bySize[`${id}|${size.w}x${size.h}`] ?? ''];
      return p && { img: publishedImg(p.file), els: p.els, issues: p.issues };
    };
    return { pic, all: saved as unknown as Record<string, Pic>, noBrowser: !Object.keys(saved).length, retake: () => undefined };
  }
  return {
    pic: (id: string) => pics[picKey(specOf(id))],
    /** Changes when any picture changes (for memos). */
    all: pics,
    noBrowser,
    retake: (id: string) => ask(false, id)
  };
};
