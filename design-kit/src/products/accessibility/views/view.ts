// What every view on the screen is: on for some settings, then applied (again after each change of the page) and undone.
export type Globals = Record<string, unknown>;
export type Running = { apply: (root: HTMLElement) => void; undo: () => void };
export type View = {
  /** The setting it belongs to (items.ts). */
  global: string;
  /** Its key for the current settings: '' when off. A new key starts it again. */
  key: (g: Globals) => string;
  start: (g: Globals) => Running;
  /** Only on a single screen, not on a journey map's screens. */
  screenOnly?: boolean;
};

/** A style sheet for the page while on, with an attribute on the root element to switch it. */
export const sheetView = (global: string, attr: string, css: (root: string) => string): View => ({
  global,
  key: (g) => (g[global] === 'on' ? 'on' : ''),
  start: () => {
    let style: HTMLStyleElement | null = null;
    return {
      apply: (root) => {
        if (style) return;
        style = document.createElement('style');
        style.setAttribute('data-dk-a11y', 'style');
        style.textContent = css(root.id ? `#${root.id}` : 'body');
        document.head.append(style);
        document.documentElement.setAttribute(attr, '');
      },
      undo: () => {
        style?.remove();
        style = null;
        document.documentElement.removeAttribute(attr);
      }
    };
  }
});
