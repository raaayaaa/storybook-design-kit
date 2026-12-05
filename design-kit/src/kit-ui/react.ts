// Who drew an element, in React projects: React's own notes on the page (development only). Reads only.
export type Fiber = { type?: unknown; stateNode?: unknown; memoizedProps?: Record<string, unknown> | null; _debugStack?: { stack?: string } | null; _debugSource?: { fileName?: string; lineNumber?: number } | null; _debugOwner?: Fiber | null; return?: Fiber | null };
/** React's note on an element, or null (not React). */
export const fiberOf = (el: Element): Fiber | null => {
  try {
    const key = Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
    return key ? ((el as unknown as Record<string, Fiber>)[key] ?? null) : null;
  } catch {
    return null;
  }
};
// A stack line's file ("at X (http://host/src/a.tsx?t=1:10:5)") as a path from the project, or ''.
const FRAME = /\((?:https?:\/\/[^/\s)]+)?(\/[^\s?):]+)(?:\?[^\s:)]*)?:\d+:\d+\)|at (?:https?:\/\/[^/\s]+)?(\/[^\s?:]+)(?:\?[^\s:]*)?:\d+:\d+$/;
const NOT_OURS = /node_modules|\/@fs\/|react-dom|react\.development|jsx-dev-runtime|\.vite\/deps/;
/** The file that wrote this component's tag, or ''. `skip`: files that don't count. */
export const fileOfFiber = (f: Fiber, skip = NOT_OURS): string => {
  const stack = f._debugStack?.stack;
  if (typeof stack === 'string')
    for (const line of stack.split('\n').slice(1)) {
      const m = FRAME.exec(line.trim());
      const file = m?.[1] ?? m?.[2] ?? '';
      if (file && !skip.test(file)) return file;
    }
  return f._debugSource?.fileName ?? '';
};

/** The boxes a story or Storybook's settings put round the whole screen (React only): not in the app, so never an issue. */
export const frameOf = (root: Element): Set<Element> => {
  const out = new Set<Element>();
  for (let el = root.firstElementChild; el && el.parentElement?.childElementCount === 1 && el.childElementCount === 1; el = el.firstElementChild) {
    const fiber = fiberOf(el);
    if (!fiber || !/\.stories\.|\/\.storybook[\w-]*\//.test(fileOfFiber(fiber))) break;
    out.add(el);
  }
  return out;
};

const LIBRARY = /node_modules|react-dom|react\.development|jsx-dev-runtime|\/deps\//;
/** The file that put this element on the page, also when a UI library drew it: asked up to the box around it. */
const writerOf = (el: Element): string => {
  type Up = Fiber & { return?: Up | null };
  for (let f = fiberOf(el) as Up | null | undefined; f && f.stateNode !== el.parentElement; f = f.return) {
    const file = fileOfFiber(f, LIBRARY);
    if (file) return file;
  }
  return '';
};
/**
 * The screen itself, inside the boxes Storybook's settings or the story put round it (React only; else the page).
 * A story's own box with several things in it is the screen.
 */
export const screenOf = (root: Element): Element => {
  const inner = (el: Element) => [...el.children].sort((a, b) => b.querySelectorAll('*').length - a.querySelectorAll('*').length)[0];
  let screen = root;
  for (let el = inner(root), i = 0; el && i < 24; el = inner(el), i++) {
    const file = writerOf(el);
    const next = inner(el);
    if (/\/\.storybook[\w-]*\//.test(file) || (/\.stories\./.test(file) && el.childElementCount === 1)) screen = next ?? screen;
    else if (file) break;
  }
  // a wrapper with no box of its own
  for (let el = inner(screen); el && screen.getBoundingClientRect().width === 0; el = inner(el)) screen = el;
  return screen;
};
