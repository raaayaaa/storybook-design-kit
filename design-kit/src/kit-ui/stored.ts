// The browser's storage, where it can be blocked (storage switched off, a locked frame): reading gives null, writing does nothing.
export const readStored = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
export const writeStored = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* blocked: the choice lasts this visit only */
  }
};
