// A finding's id: its check, a path to its element that a toast or a banner coming or going does not change, and its words.
// The picked row stays on the same problem when the screen changes around it.
import { KIT_PARTS } from '../../../kit-ui/parts.ts';

const KIT = KIT_PARTS;
const stepOf = (el: Element): string => {
  const tag = el.localName;
  const id = el.getAttribute('id');
  if (id) return `${tag}#${id}`;
  const testId = el.getAttribute('data-testid');
  const cls = String(el.getAttribute('class') ?? '');
  const twin = (o: Element) =>
    // The kit's own parts (a screen's end line, a layer) come and go: never counted.
    !o.matches(KIT) &&
    o.localName === tag &&
    (testId ? o.getAttribute('data-testid') === testId : String(o.getAttribute('class') ?? '') === cls);
  const twins = el.parentElement ? Array.from(el.parentElement.children).filter(twin) : [el];
  return `${tag}${testId ? `[${testId}]` : `.${cls}`}:${twins.indexOf(el)}`;
};
export const elementPath = (el: Element): string => {
  const steps: string[] = [];
  for (let n: Element | null = el; n && n !== n.ownerDocument.body; n = n.parentElement) {
    const step = stepOf(n);
    steps.push(step);
    if (step.includes('#')) break; // an id is the page's own name for it
  }
  return steps.reverse().join('>');
};
const hashOf = (text: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
};
/** A stable id per finding, the same on the next scan for the same problem; a second one alike gets a count. */
export const findingIds = () => {
  const seen = new Map<string, number>();
  return (check: string, el: Element | null, message: string) => {
    // Numbers in the words left out: a stop number or a "same for N more" moves when something is added above.
    const base = `${check}-${hashOf(`${el ? elementPath(el) : ''}|${message.replace(/\d+(\.\d+)?/g, '#')}`)}`;
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n ? `${base}-${n + 1}` : base;
  };
};
