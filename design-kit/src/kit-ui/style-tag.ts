import { useLayoutEffect } from 'react';

/** Keeps one style tag with this text in the page. */
export const useStyleTag = (id: string, text: string) =>
  useLayoutEffect(() => {
    let tag = document.getElementById(id);
    if (!tag) {
      tag = document.createElement('style');
      tag.id = id;
      document.head.append(tag);
    }
    if (tag.textContent !== text) tag.textContent = text;
  }, [id, text]);
