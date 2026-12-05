// Content, DOM side: find the visible texts, apply and undo the pretend language, watch the page for changes.
// Plain DOM, no framework. Walks into open shadow roots. Our own writes never start another scan (quiet).
import { pretendText, type Pretend, type PretendDigits } from './pretend.ts';
import type { ScannedText } from './shared.ts';

const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);

type Found = { kind: 'text'; node: Text; el: Element } | { kind: 'placeholder'; el: HTMLInputElement | HTMLTextAreaElement };

// What the screen showed before we changed it, per node. `shown` is what we wrote, so we only undo our own write.
const original = new WeakMap<Text, string>();
const shown = new WeakMap<Text, string>();
const originalHint = new WeakMap<Element, string>();
const shownHint = new WeakMap<Element, string>();
const touchedTexts = new Set<Text>();
const touchedHints = new Set<Element>();
const roots = new Set<ShadowRoot>(); // open shadow roots found by a scan; pruned when their host leaves the page

const visible = (el: Element) => {
  const check = (el as Element & { checkVisibility?: (o?: object) => boolean }).checkVisibility;
  return check ? check.call(el, { visibilityProperty: true }) : el.getClientRects().length > 0;
};

/** Every text node and placeholder under `root`, in page order, inside open shadow roots too. */
const walk = (root: Node, out: Found[] = []): Found[] => {
  if (root instanceof ShadowRoot) roots.add(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      if (n.nodeType === Node.TEXT_NODE) return FILTER_ACCEPT;
      const el = n as Element;
      if (SKIP.has(el.tagName) || (el as HTMLElement).isContentEditable) return FILTER_REJECT;
      return FILTER_ACCEPT;
    }
  });
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) {
      const el = n.parentElement;
      // A textarea's own text is the person's, not the page's; its placeholder is still handled below.
      if (el && el.tagName !== 'TEXTAREA' && (n.nodeValue ?? '').trim()) out.push({ kind: 'text', node: n as Text, el });
      continue;
    }
    const el = n as Element;
    if (el.shadowRoot) walk(el.shadowRoot, out);
    if (el.hasAttribute('placeholder') && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) out.push({ kind: 'placeholder', el: el as HTMLInputElement });
  }
  return out;
};
const FILTER_ACCEPT = 1;
const FILTER_REJECT = 2;

const textOf = (n: Text) => {
  const was = original.get(n);
  const now = n.nodeValue ?? '';
  return was !== undefined && now === shown.get(n) ? was : now;
};
const hintOf = (el: Element) => {
  const was = originalHint.get(el);
  const now = el.getAttribute('placeholder') ?? '';
  return was !== undefined && now === shownHint.get(el) ? was : now;
};

/** The visible texts as they were before any pretend, with the element each one sits in. */
export const scan = (root: Element): { texts: ScannedText[]; targets: Map<string, Element> } => {
  const texts: ScannedText[] = [];
  const targets = new Map<string, Element>();
  for (const f of walk(root)) {
    if (!visible(f.el)) continue;
    const text = (f.kind === 'text' ? textOf(f.node) : hintOf(f.el)).replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const id = `t${texts.length + 1}`;
    texts.push({ id, text });
    targets.set(id, f.el);
  }
  return { texts, targets };
};

export type Pretending = { script: Pretend; long: boolean; digits: PretendDigits };
export const isActive = (p: Pretending) => p.script !== 'off' || p.long || p.digits === 'eastern';

/** Show every text (and placeholder) in the pretend language; with everything off, put back what we changed. */
export const apply = (root: Element, p: Pretending) => {
  if (!isActive(p)) return undo();
  for (const n of touchedTexts) if (!n.isConnected) touchedTexts.delete(n);
  for (const el of touchedHints) if (!el.isConnected) touchedHints.delete(el);
  for (const f of walk(root)) {
    if (f.kind === 'text') {
      const n = f.node;
      const now = n.nodeValue ?? '';
      // The app wrote a new text: start from it.
      if (original.get(n) === undefined || (now !== shown.get(n) && now !== original.get(n))) original.set(n, now);
      const fake = pretendText(p.script, original.get(n) ?? now, p.long, p.digits);
      shown.set(n, fake);
      if (now !== fake) n.nodeValue = fake;
      touchedTexts.add(n);
    } else {
      const now = f.el.getAttribute('placeholder') ?? '';
      if (originalHint.get(f.el) === undefined || (now !== shownHint.get(f.el) && now !== originalHint.get(f.el))) originalHint.set(f.el, now);
      const fake = pretendText(p.script, originalHint.get(f.el) ?? now, p.long, p.digits);
      shownHint.set(f.el, fake);
      if (now !== fake) f.el.setAttribute('placeholder', fake);
      touchedHints.add(f.el);
    }
  }
};

/** Restores only what still shows our pretend value: if the app drew something new there, it stays. */
export const undo = () => {
  for (const n of touchedTexts) if (n.isConnected && n.nodeValue === shown.get(n)) n.nodeValue = original.get(n) ?? n.nodeValue;
  for (const el of touchedHints) if (el.isConnected && el.getAttribute('placeholder') === shownHint.get(el)) el.setAttribute('placeholder', originalHint.get(el) ?? '');
  touchedTexts.clear();
  touchedHints.clear();
};

// ---- watching ---------------------------------------------------------------------------------------------------

let observer: MutationObserver | undefined;
let onChange: (() => void) | undefined;
const watching = new Set<Node>();

/** Run our own writes without the observer hearing them. */
export const quiet = <T>(fn: () => T): T => {
  try {
    return fn();
  } finally {
    observer?.takeRecords();
  }
};

/** Call `fn` whenever the text or a placeholder under `root` (or a shadow root found by the last scan) changes. Safe to call again. */
export const watch = (root: Element, fn: () => void) => {
  onChange = fn;
  observer ??= new MutationObserver(() => onChange?.());
  for (const r of roots) if (!r.host.isConnected) roots.delete(r);
  // Anything we watch that is no longer wanted (an old story's root, a shadow root that left): stop observing it, keep the rest.
  const wanted = new Set<Node>([root, ...roots]);
  if ([...watching].some((w) => !wanted.has(w))) {
    observer.disconnect();
    watching.clear();
  }
  for (const node of [root, ...roots]) {
    if (watching.has(node)) continue;
    watching.add(node);
    observer.observe(node, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder'] });
  }
};
export const stopWatching = () => {
  observer?.disconnect();
  watching.clear();
};

// ---- direction --------------------------------------------------------------------------------------------------

let dirEl: Element | undefined;
let dirBefore: string | null = null;
/** Set `dir` on the root when it reads the other way; with none picked, give back what was there before. */
export const setDirection = (root: Element, dir: string | undefined) => {
  if (dirEl && (dirEl !== root || root.getAttribute('dir') !== dir)) restoreDirection();
  if (!dir || dirEl || getComputedStyle(root).direction === dir) return;
  dirEl = root;
  dirBefore = root.getAttribute('dir');
  root.setAttribute('dir', dir);
};
const restoreDirection = () => {
  if (!dirEl) return;
  if (dirBefore === null) dirEl.removeAttribute('dir');
  else dirEl.setAttribute('dir', dirBefore);
  dirEl = undefined;
};
