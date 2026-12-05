// The ONLY file that calls Storybook's sidebar filter: `setFilter` in Storybook 11, `experimental_setFilter` in 10. If a later
// Storybook renames or drops it, this is the one place to fix. It fails soft: when the call is missing or throws, the sidebar just keeps every story
// and the cover in the preview still works.

type Item = { tags?: readonly string[] };
type SetFilter = (id: string, keep: (item: Item) => boolean) => Promise<void> | void;
type FilterApi = { setFilter?: SetFilter; experimental_setFilter?: SetFilter };

/** Sets (or clears) the sidebar filter under `id`. Resolves true when the filter was set. */
export const setSidebarFilter = async (api: unknown, id: string, keep: (item: Item) => boolean): Promise<boolean> => {
  try {
    const a = api as FilterApi | undefined;
    const set = a?.setFilter ?? a?.experimental_setFilter;
    if (typeof set !== 'function') return false;
    await set.call(api, id, keep);
    return true;
  } catch {
    return false;
  }
};
