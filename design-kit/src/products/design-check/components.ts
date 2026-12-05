// Design check, React projects: components that should be the design system's. The project hands over its system
// (parameters.designKit.components), so a component is the system's or it isn't: no guessing from looks.
//   copy  a component made in the app with the name of one the system has
//   drawn a box, card or button drawn in the app (the preview keeps those that look like one)
//   look  the system's component with its colours or corners changed where it's used
import { fileOfFiber, type Fiber as Base } from '../../kit-ui/react.ts';

export type Fiber = Base & { elementType?: unknown; child?: Fiber | null; sibling?: Fiber | null; alternate?: Fiber | null; _debugOwner?: Fiber | null };
export type Hit = { prop: 'copy' | 'look' | 'drawn'; name: string; file: string; what: string; fiber: Fiber };

const MAX_FIBERS = 20000;
// the app's own files, also the ones outside Storybook's folder (a monorepo); never a library's
const LIBRARY = /node_modules|\/\.vite[\w-]*\/|\/deps\/|react-dom|react\.development|jsx-dev-runtime/;
const NOT_APP = /\.stories\.|\/\.storybook[\w-]*\//;
// layout, text and icons take colours and corners by design
const BASIC = /^(Text|Box|Block|Flex|Grid|Container|Column|Row|[XYZHV]?Stack|Spacer|Pressable|Separator|Divider|Line|Slot|Paragraph|Heading|Label|Link|Fragment)$|(View|Image|Icon|Provider)$/;
const LOOK = /^(background(Color|Image)?|bg|border(Top|Bottom|Left|Right)?Color|border(TopLeft|TopRight|BottomLeft|BottomRight|Top|Bottom)?Radius)$/;
const LOOK_CLASS = /^(?:[\w-]+:)*!?(bg|rounded)(-|$)/;

const isType = (v: unknown) => typeof v === 'function' || (typeof v === 'object' && v !== null && '$$typeof' in v);
const nameOf = (t: unknown): string => {
  const c = t as { displayName?: string; name?: string; type?: unknown; render?: unknown } | null;
  return c?.displayName || (typeof t === 'function' ? c?.name : '') || (c?.type ? nameOf(c.type) : c?.render ? nameOf(c.render) : '') || '';
};

/** The system's components by type, with the parts they carry (Card.Header). */
export const systemOf = (exported: Record<string, unknown>): Map<unknown, string> => {
  const out = new Map<unknown, string>();
  const add = (v: unknown, name: string) => {
    if (!out.has(v)) out.set(v, name);
  };
  for (const [name, v] of Object.entries(exported)) {
    if (!/^[A-Z]/.test(name) || !v || (typeof v !== 'function' && typeof v !== 'object')) continue;
    if (isType(v)) add(v, name);
    for (const [part, p] of Object.entries(v)) if (/^[A-Z]/.test(part) && isType(p)) add(p, `${name}.${part}`);
  }
  return out;
};

const each = (top: Fiber, see: (f: Fiber) => boolean | void) => {
  const todo: Fiber[] = [top];
  for (let n = 0; todo.length && n < MAX_FIBERS; n++) {
    const f = todo.pop() as Fiber;
    if (see(f)) return true;
    if (f !== top && f.sibling) todo.push(f.sibling);
    if (f.child) todo.push(f.child);
  }
  return false;
};

/** What a use of the system's component changes of its look. */
export const changedLook = (props: Record<string, unknown>): string[] => {
  const style = [props.style].flat(3).filter((s) => s && typeof s === 'object') as Record<string, unknown>[];
  const set = [props, ...style].flatMap((o) => Object.keys(o).filter((k) => o[k] != null && LOOK.test(k)));
  if (style.some((s) => s.color != null)) set.push('color');
  const classes = typeof props.className === 'string' ? props.className.split(/\s+/).filter((c) => LOOK_CLASS.test(c)) : [];
  return [...new Set([...set, ...classes])];
};

export const componentHits = (top: Fiber, system: Map<unknown, string>): Hit[] => {
  const names = new Set([...system.values()]);
  const systemName = (f: Fiber) => system.get(f.elementType) ?? system.get(f.type);
  // made by the system itself, at any depth: its own business
  const insideSystem = (f: Fiber) => {
    for (let o = f._debugOwner, i = 0; o && i < 60; o = o._debugOwner, i++) if (systemName(o)) return true;
    return false;
  };
  const fileOf = (f: Fiber) => {
    const file = fileOfFiber(f, LIBRARY);
    return NOT_APP.test(file) ? '' : file;
  };
  // the file a component is made in: where what it draws is written
  const madeIn = (f: Fiber) => {
    let file = '';
    each(f, (c) => {
      if (c !== f && c._debugOwner && (c._debugOwner === f || c._debugOwner === f.alternate)) file = fileOf(c);
      return Boolean(file);
    });
    return file;
  };
  const out: Hit[] = [];
  each(top, (f) => {
    const type = f.elementType ?? f.type;
    // a plain element, or one of the system's layout boxes, written in the app
    const plain = typeof type === 'string' ? type : BASIC.test(systemName(f) ?? '') ? (systemName(f) as string) : '';
    if (plain && !/Text|Icon|Image|Label|Heading|Paragraph|Provider|^(svg|img|span|p|h\d|input|textarea|select)$/.test(plain)) {
      const file = fileOf(f);
      if (file && !insideSystem(f)) out.push({ prop: 'drawn', name: plain, file, what: '', fiber: f });
      return;
    }
    if (!isType(type)) return;
    const own = systemName(f);
    const name = own ?? nameOf(type);
    if (!name || BASIC.test(name) || (!own && !names.has(name))) return;
    const file = fileOf(f);
    if (!file || insideSystem(f)) return;
    if (own) {
      const what = changedLook(f.memoizedProps ?? {});
      if (what.length) out.push({ prop: 'look', name, file, what: what.join(', '), fiber: f });
      return;
    }
    // one that draws the system's inside is a wrapper, not a copy
    const made = madeIn(f);
    if (made && !each(f, (c) => systemName(c) === name)) out.push({ prop: 'copy', name, file: made, what: '', fiber: f });
  });
  // what a copy is drawn with is the copy
  const copies = new Set(out.filter((h) => h.prop === 'copy').map((h) => h.fiber));
  const inCopy = (f: Fiber) => Boolean(f._debugOwner && (copies.has(f._debugOwner) || (f._debugOwner.alternate && copies.has(f._debugOwner.alternate))));
  return out.filter((h) => h.prop !== 'drawn' || !inCopy(h.fiber));
};
