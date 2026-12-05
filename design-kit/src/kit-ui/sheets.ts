// The page's style sheets that can be read: not another site's, not the kit's own.
export const pageSheets = (adopted = false): CSSStyleSheet[] =>
  [...Array.from(document.styleSheets), ...(adopted ? document.adoptedStyleSheets : [])].filter((s) => {
    if ((s.ownerNode as Element | null)?.id?.startsWith('kit-')) return false;
    try {
      return Boolean(s.cssRules);
    } catch {
      return false;
    }
  });
