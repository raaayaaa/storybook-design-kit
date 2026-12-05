// Journey, manager side: a published Storybook (storybook build) has no server to read the code or take pictures. Its map
// was saved while it was built (node/publish.mjs): read once from the published files, for the map and for Click-through.
import { useEffect, useState } from 'react';
import { PUBLISHED_DIR, type Published } from '../shared';

export const PUBLISHED = (globalThis as { CONFIG_TYPE?: string }).CONFIG_TYPE === 'PRODUCTION';

let loading: Promise<Published | null> | undefined;
let loaded: Published | null | undefined;
/** The saved map; null when this Storybook was built without it. */
export const loadPublished = () =>
  (loading ??= fetch(`${PUBLISHED_DIR}/journeys.json`)
    .then((r) => (r.ok ? (r.json() as Promise<Published>) : null))
    .catch(() => null)
    .then((p) => (loaded = p)));
/** What is loaded now (undefined: not yet). */
export const publishedNow = () => loaded;
/** The saved map in a published Storybook (undefined while it loads); always undefined in storybook dev. */
export const usePublished = () => {
  const [p, setP] = useState<Published | null | undefined>(loaded);
  useEffect(() => {
    if (PUBLISHED && p === undefined) void loadPublished().then(setP);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return p;
};
/** A picture's address in the published files. */
export const publishedImg = (file: string) => `${PUBLISHED_DIR}/${file}`;
