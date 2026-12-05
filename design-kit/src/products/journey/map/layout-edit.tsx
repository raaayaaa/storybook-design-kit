/** @jsxRuntime classic */
// Journeys Edit layout, manager side: the saved layout of
// one journey, undo and redo, what is picked, the Edit tab's switch (the only way in and out of editing), and the parts drawn
// while editing: the row (Reset, Undo, Redo), a move target
// over each frame and card, the grey guides, the picked line's ends and a handle on each of its segments. The maths is
// edit.ts; the map is laid out again with the layout (layout.ts), so moved frames take their lines with them.
// The file is read and written by the dev server (node/layout-file.mjs): design/edits/layout/journey-<id>.json.
// Off in a built Storybook (nothing to write to). Everything here that is not the drawing keeps one size on screen (1/zoom).
import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useChannel } from 'storybook/manager-api';
import { KIT } from '../../../kit-ui/colours';
import { BAND_PX, EditBand } from '../../../kit-ui/band';
import { Section, SwitchRow } from '../../../kit-ui/panel';
import { EVT_LAYOUT, EVT_LAYOUT_GET, EVT_LAYOUT_SAVE, type LayoutAnswer } from '../shared';
import { emptyLayout, isEmptyLayout, layoutText, normaliseLayout, type SavedLayout } from './layout-file';
import { CORNER, SPACE, TEXT } from '../../../kit-ui/sizes';
import {
  createHistory,
  dragOffsets,
  HANDLE_MIN_PX,
  levelsFor,
  nudgeOf,
  offsetsOf,
  routeWith,
  snapBox,
  snapLevel,
  STUB,
  withLineOffsets,
  withMove,
  type Box,
  type Guide,
  type Pt,
  type Seg
} from './edit';
import { IconButton } from '../../../kit-ui/icon-button';

/** How long after the last move the file is written. */
export const LAYOUT_SAVE_DELAY_MS = 400;

/** A frame or card that moves: its key, its words (for the label), its box now, its default place (without its own move). */
export type EditItem = { key: string; label: string; box: Box; home: { x: number; y: number }; /** a stage (under its screens) or its title card */ part?: 'stage' | 'title' };
/** A line that can be edited: its key, drawn points, its automatic route and segments, and its label's spot. */
export type EditLineGeo = {
  key: string;
  pts: Pt[];
  auto?: Pt[];
  mid?: number;
  segs?: Seg[];
  endStub?: number;
  labelAt?: Pt;
  labelHalf?: number;
};

const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName));

/**
 * One journey's saved layout over Storybook's channel: read when the journey opens, saved LAYOUT_SAVE_DELAY_MS after the
 * last change (a run of moves is one write), sent at once on leaving. on false (a built Storybook): nothing is asked.
 */
export const useLayoutEdit = (journey: string | null, on: boolean, saved?: Record<string, SavedLayout>) => {
  const [layout, setLayout] = useState<SavedLayout>(emptyLayout);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const history = useRef(createHistory());
  const [, setSteps] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [editable, setEditable] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditingNow] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [selLine, setSelLine] = useState<string | null>(null);
  const [hotLine, setHotLine] = useState<string | null>(null);
  const hotTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [dragSeg, setDragSeg] = useState<{ key: string; src: number } | null>(null);
  const dragged = useRef(false);
  const asked = useRef(0);
  const journeyRef = useRef(journey);
  journeyRef.current = journey;

  const waiting = useRef<{ journey: string; layout: SavedLayout } | null>(null);
  // the layout as the file last had it, and the one before the last save
  const base = useRef(emptyLayout());
  const before = useRef(emptyLayout());

  const emit = useChannel({
    [EVT_LAYOUT]: (a: LayoutAnswer) => {
      if (!a || a.journey !== journeyRef.current) return;
      if (a.n === asked.current) {
        // the read: a move made before it answered wins (it is saved over it)
        if (a.ok && a.layout && !history.current.canUndo) setLayout((base.current = normaliseLayout(a.layout)));
        setEditable(a.ok);
        setLoaded(true);
        setError(a.ok ? '' : a.error ?? 'The layout could not be read.');
        return;
      }
      setError(a.ok ? '' : `Not saved: ${a.error ?? 'unknown reason'}`);
      if (!a.ok) base.current = before.current;
      else if (a.layout && !waiting.current && layoutText(layoutRef.current) === layoutText(base.current) && layoutText(a.layout) !== layoutText(base.current)) {
        // the file had moves from elsewhere: shown too, and no Undo that would take them away
        setLayout((base.current = normaliseLayout(a.layout)));
        history.current.clear();
        setSteps((n) => n + 1);
      }
    }
  });

  // saving: one write per run of moves; flush() sends the waiting one now
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const w = waiting.current;
    waiting.current = null;
    if (!w) return;
    emit(EVT_LAYOUT_SAVE, { journey: w.journey, n: -1, layout: w.layout, base: base.current });
    before.current = base.current;
    base.current = w.layout;
  }, [emit]);
  const schedule = useCallback(
    (l: SavedLayout) => {
      if (!journeyRef.current) return;
      waiting.current = { journey: journeyRef.current, layout: normaliseLayout(l) };
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, LAYOUT_SAVE_DELAY_MS);
    },
    [flush]
  );

  useEffect(() => {
    setLayout((base.current = before.current = emptyLayout()));
    setLoaded(false);
    setEditable(false);
    setError('');
    setEditingNow(false);
    setSel(null);
    setSelLine(null);
    history.current.clear();
    setSteps((n) => n + 1);
    // a published Storybook: the layout saved while it was built, nothing to save to
    if (!on && journey && saved) {
      setLayout((base.current = normaliseLayout(saved[journey] ?? emptyLayout())));
      setLoaded(true);
      return;
    }
    if (!on || !journey) return;
    asked.current += 1;
    emit(EVT_LAYOUT_GET, { journey, n: asked.current });
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [journey, on, saved]); // eslint-disable-line react-hooks/exhaustive-deps

  const show = useCallback(
    (l: SavedLayout) => {
      setLayout(l);
      schedule(l);
      setSteps((n) => n + 1);
    },
    [schedule]
  );
  const commit = useCallback(
    (next: SavedLayout, before: SavedLayout) => {
      const n = normaliseLayout(next);
      setLayout(n);
      if (layoutText(n) === layoutText(before)) return;
      history.current.push(before);
      show(n);
    },
    [show]
  );
  const undo = useCallback(() => {
    const prev = history.current.undo(layoutRef.current);
    if (prev) show(prev);
  }, [show]);
  const redo = useCallback(() => {
    const next = history.current.redo(layoutRef.current);
    if (next) show(next);
  }, [show]);
  // Reset is a step like any other: Undo brings the layout (and its file) back
  const reset = useCallback(() => {
    const before = layoutRef.current;
    if (isEmptyLayout(before)) return;
    commit(emptyLayout(), before);
    setSel(null);
    setSelLine(null);
  }, [commit]);
  /** Lets go of what is picked. True when something was picked (so Esc did not leave editing). */
  const clear = useCallback(() => {
    const had = !!(sel || selLine);
    setSel(null);
    setSelLine(null);
    return had;
  }, [sel, selLine]);
  const setEditing = useCallback(
    (v: boolean) => {
      flush();
      setEditingNow(v);
      setSel(null);
      setSelLine(null);
      setHotLine(null);
      setGuides([]);
    },
    [flush]
  );

  // Keys while editing: undo, redo; Esc lets go first, then leaves editing.
  const keys = useRef({ undo, redo, clear, setEditing });
  keys.current = { undo, redo, clear, setEditing };
  useEffect(() => {
    if (!editing) return;
    const key = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const mod = (e.metaKey || e.ctrlKey) && !e.altKey;
      const k = e.key.toLowerCase();
      if (mod && k === 'z' && !e.shiftKey) {
        e.preventDefault();
        keys.current.undo();
      } else if (mod && ((k === 'z' && e.shiftKey) || (k === 'y' && e.ctrlKey && !e.metaKey && !e.shiftKey))) {
        e.preventDefault();
        keys.current.redo();
      } else if (e.key === 'Escape' && !keys.current.clear()) keys.current.setEditing(false);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [editing]);

  const hot = useCallback((key: string | null) => {
    if (hotTimer.current) clearTimeout(hotTimer.current);
    hotTimer.current = null;
    if (key) setHotLine(key);
    else hotTimer.current = setTimeout(() => setHotLine(null), 250);
  }, []);
  const pick = useCallback((key: string) => {
    setSel(key);
    setSelLine(null);
  }, []);
  const selectLine = useCallback((key: string) => {
    setSelLine(key);
    setSel(null);
  }, []);
  // the click that ends a drag neither selects nor clears anything
  const markDragged = () => {
    dragged.current = true;
    setTimeout(() => (dragged.current = false), 0);
  };
  const follow = (move: (m: PointerEvent) => void, end: () => void) => {
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      end();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  /** Drag a frame or card: snaps to the others' edges and middles, else the grid; Alt: free. One drag, one undo step. */
  const startMove = (e: React.PointerEvent, it: EditItem, k: number, others: Box[]) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).focus?.({ preventScroll: true });
    const before = layoutRef.current;
    const o = before.frames[it.key] ?? { dx: 0, dy: 0 };
    const [sx, sy] = [e.clientX, e.clientY];
    let last: SavedLayout | null = null;
    setSel(it.key);
    setSelLine(null);
    follow(
      (m) => {
        if (!last && Math.hypot(m.clientX - sx, m.clientY - sy) < 3) return;
        const raw = { x: it.home.x + o.dx + (m.clientX - sx) / k, y: it.home.y + o.dy + (m.clientY - sy) / k };
        const r = snapBox(raw, { w: it.box.w, h: it.box.h }, others, k, m.altKey);
        setGuides(r.guides);
        last = withMove(before, it.key, r.x - it.home.x, r.y - it.home.y);
        setLayout(last);
      },
      () => {
        setGuides([]);
        if (!last) return;
        markDragged();
        commit(last, before);
      }
    );
  };
  /** Arrow keys on a picked frame or card: 1 map unit, 10 with Shift; one step each. Esc lets go. */
  const nudge = (e: React.KeyboardEvent, it: EditItem) => {
    const d = nudgeOf(e.key, e.shiftKey);
    if (!d) {
      if (e.key === 'Escape' && sel) {
        e.preventDefault();
        e.stopPropagation();
        setSel(null);
      }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const before = layoutRef.current;
    const o = before.frames[it.key] ?? { dx: 0, dy: 0 };
    setSel(it.key);
    commit(withMove(before, it.key, o.dx + d[0], o.dy + d[1]), before);
  };
  /** Drag one drawn segment across itself: snaps level with the line's other parallel segments and its ends' levels. */
  const startSeg = (e: React.PointerEvent, l: EditLineGeo, s: Seg, k: number) => {
    const P = l.auto;
    if (e.button !== 0 || !P || !s.srcs.length) return;
    e.stopPropagation();
    e.preventDefault();
    setSelLine(l.key);
    setSel(null);
    const before = layoutRef.current;
    const o0 = offsetsOf(l.key, P, l.mid ?? -1, before.links);
    const endStub = l.endStub ?? STUB;
    const ax = s.h ? 1 : 0; // a segment across moves up and down
    const c0 = s.a[ax];
    const levels = levelsFor(l.segs ?? [], s, P);
    const [sx, sy] = [e.clientX, e.clientY];
    let last: SavedLayout | null = null;
    follow(
      (m) => {
        const d = ax ? m.clientY - sy : m.clientX - sx;
        if (!last && Math.abs(d) < 2) return;
        if (!last) setDragSeg({ key: l.key, src: s.srcs[0] ?? 0 });
        const { c, snap } = snapLevel(c0 + d / k, levels, k, m.altKey);
        const o = dragOffsets(P, o0, s, c, endStub, STUB);
        const along = routeWith(P, o, endStub, STUB).pts.map((p) => p[1 - ax] ?? 0);
        setGuides(snap === null ? [] : [{ axis: ax ? 'y' : 'x', at: snap, from: Math.min(...along) - 24 / k, to: Math.max(...along) + 24 / k, dash: true }]);
        last = withLineOffsets(before, l.key, o, P);
        setLayout(last);
      },
      () => {
        setDragSeg(null);
        setGuides([]);
        if (!last) return;
        markDragged();
        commit(last, before);
      }
    );
  };
  /** Double-click a moved (hollow) handle: that segment goes back to its automatic place. */
  const resetSeg = (l: EditLineGeo, s: Seg) => {
    if (!l.auto || !s.moved) return;
    const before = layoutRef.current;
    const o = offsetsOf(l.key, l.auto, l.mid ?? -1, before.links);
    for (const i of s.srcs) o[i] = 0;
    commit(withLineOffsets(before, l.key, o, l.auto), before);
  };

  return {
    on,
    loaded,
    editable,
    error,
    /** The layout now (while dragging, the live one). */
    layout,
    editing: on && editing,
    setEditing,
    sel,
    selLine,
    hotLine,
    guides,
    dragSeg,
    canUndo: history.current.canUndo,
    canRedo: history.current.canRedo,
    /** True right after a drag (its click is not a click). */
    dragged,
    undo,
    redo,
    reset,
    clear,
    hot,
    selectLine,
    pick,
    startMove,
    nudge,
    startSeg,
    resetSeg
  };
};
export type LayoutEdit = ReturnType<typeof useLayoutEdit>;

// ---- The look: the Edit layout, drawn with the
// Journeys board's colours (--b-*: ink, frame, main, quiet). Every colour, size, hover and icon of Edit layout is here and in
// EDIT_CSS; components only set positions and sizes that follow the zoom.
/** The band's height and a gap: the map keeps its content below it while editing. */
export const EDIT_ROW_PX = BAND_PX + 12;
export const EDIT_CSS = `
.dkj-ctl { display: flex; gap: ${SPACE.medium}px; align-items: center; }
.dkj-msg { align-self: center; max-width: 420px; padding: ${SPACE.tiny}px ${SPACE.row}px; border-radius: ${CORNER.pill}px; background: var(--b-frame); color: var(--b-quiet); font-size: ${TEXT.body}px; font-weight: 500; line-height: 1.3; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.dkj-mv { position: absolute; z-index: 6; cursor: move; border-radius: ${CORNER.medium}px; touch-action: none; }
.dkj-mv:focus { outline: none; }
.dkj-mv.stage { z-index: -1; }
.dkj-mv.stage.sel, .dkj-mv.title.sel { outline: 3px solid var(--b-main); }
.dkj-mv:focus-visible:not(.sel) { outline: 2px dashed var(--b-main); outline-offset: 2px; }
.dkj-vp.editing .dkj-cap { cursor: move; }
.dkj-hd { position: absolute; z-index: 7; background: var(--b-main); border: 1.5px solid var(--b-frame); border-radius: ${CORNER.pill}px; touch-action: none; box-shadow: ${KIT.map.lift}; }
.dkj-hd.y { width: 24px; height: 10px; cursor: ns-resize; }
.dkj-hd.x { width: 10px; height: 24px; cursor: ew-resize; }
.dkj-hd.moved { background: var(--b-frame); border-color: var(--b-main); }
.dkj-hd.faint { opacity: 0.45; }
.dkj-hd.active { box-shadow: 0 0 0 3px color-mix(in srgb, var(--b-main) 30%, transparent); }
.dkj-hd::before { content: ''; position: absolute; inset: -8px; }
.dkj-guide { position: absolute; z-index: 5; pointer-events: none; background: var(--b-main); opacity: 0.7; }
.dkj-guide.dash { background-color: transparent; opacity: 0.9; }
.dkj-ends { position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: visible; z-index: 7; pointer-events: none; }
.dkj-ends circle { fill: var(--b-frame); stroke: var(--b-ink); }
`;

/**
 * the Edit layout row (top right, before the zoom), only while editing. Editing is turned on and off only by the Edit
 * tab's switch, so the row has no Edit layout button: a quiet note, Reset layout, Undo, Redo. The notes: a save or read
 * that did not work; line edits skipped because their line changed.
 */
export const EditBar = ({ edit, stale }: { edit: LayoutEdit; stale: number }) => {
  if (!edit.editing) return null;
  // the band. Edit layout saves each move at once, so no changes count, Discard or Save: Reset layout takes their place.
  const note = edit.error || (stale > 0 ? `${stale} line ${stale === 1 ? 'edit no longer matches and was' : 'edits no longer match and were'} skipped` : '');
  return (
    <EditBand
      label="Edit journeys layout"
      data-no-pan=""
      where={note || <span className="quiet">Editing layout</span>}
    >
      {edit.canUndo || edit.canRedo ? (
        <>
          <IconButton icon="undo" tip="Undo" keys="Meta+Z Control+Z" disabled={!edit.canUndo} onClick={edit.undo} />
          <IconButton icon="redo" tip="Redo" keys="Meta+Shift+Z Control+Shift+Z Control+Y" disabled={!edit.canRedo} onClick={edit.redo} />
        </>
      ) : null}
      {isEmptyLayout(edit.layout) ? null : (
        <button type="button" onClick={edit.reset}>
          Reset layout
        </button>
      )}
      <button type="button" onClick={() => edit.setEditing(false)}>
        Done
      </button>
    </EditBand>
  );
};

// ---- The Edit tab (add-on panel, kit-ui parts): one switch, so nobody moves screens by accident. The map's tab owns the
// edit; the panel is another React tree, so the tab shares it here (shareEdit) and the panel reads it (null: map not open).
type Shared = { edit: LayoutEdit } | null;
let shared: Shared = null;
const listeners = new Set<() => void>();
export const shareEdit = (next: Shared) => {
  shared = next;
  listeners.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};

export const EditPanel = () => {
  const edit = useSyncExternalStore(subscribe, () => shared)?.edit;
  // greyed out away from a journey's map (no line of text: her call); a layout file that can't be read says why
  const off = !edit || !edit.on || (!edit.editable && !edit.editing);
  const why = edit?.on && !edit.editing && edit.error ? edit.error : undefined;
  return (
    <Section title="Edit journeys layout" icon="move">
      <SwitchRow label="Turn on" note={why} disabled={off} on={Boolean(edit?.editing)} set={(on) => edit && (edit.editable || !on) && edit.setEditing(on)} />
    </Section>
  );
};

/** Where a handle sits: the middle of its segment, slid along it clear of the line's label. */
const handleAt = (l: EditLineGeo, s: Seg, k: number): Pt => {
  const half = l.labelAt && l.labelHalf ? l.labelHalf + 18 / k : 0;
  for (const t of [0.5, 0.3, 0.7, 0.18, 0.82, 0.1, 0.9]) {
    const q: Pt = [s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t];
    if (!half || !l.labelAt || Math.hypot(q[0] - l.labelAt[0], q[1] - l.labelAt[1]) > half) return q;
  }
  return [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
};

/**
 * The editing parts on the board (inside the zoomed layer): a move target over each card (its title included), the
 * guides, the picked line's two ends, and a handle on every segment of the picked line (faint on a hovered one). The picked
 * card's ring is the map's own (the grey ring of a lit line's frames). Look: EDIT_CSS.
 */
export const EditLayer = ({ edit, k, items, lines, capPx }: { edit: LayoutEdit; k: number; items: EditItem[]; lines: EditLineGeo[]; capPx: number }) => {
  if (!edit.editing) return null;
  const selL = edit.selLine ? lines.find((l) => l.key === edit.selLine) : undefined;
  const hotL = edit.hotLine && edit.hotLine !== edit.selLine ? lines.find((l) => l.key === edit.hotLine) : undefined;
  const ends = selL?.pts.length ? [selL.pts[0] as Pt, selL.pts[selL.pts.length - 1] as Pt] : [];
  return (
    <>
      {items.map((it) => (
        <div
          key={`mv-${it.key}`}
          role="button"
          tabIndex={0}
          data-no-pan=""
          className={`dkj-mv${it.part ? ` ${it.part}` : ''}${edit.sel === it.key ? ' sel' : ''}`}
          aria-label={`Move ${it.label}`}
          style={{ left: it.box.x - 6 / k, top: it.box.y - (it.part ? 0 : capPx) - 6 / k, width: it.box.w + 12 / k, height: it.box.h + (it.part ? 0 : capPx) + 12 / k }}
          onPointerDown={(e) => edit.startMove(e, it, k, items.filter((q) => q.key !== it.key && (q.part === 'stage') === (it.part === 'stage')).map((q) => q.box))}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => edit.nudge(e, it)}
          onFocus={() => edit.pick(it.key)}
        />
      ))}
      {edit.guides.map((g, i) => (
        <div
          key={`gd${i}`}
          aria-hidden="true"
          className={`dkj-guide${g.dash ? ' dash' : ''}`}
          style={{
            ...(g.axis === 'x' ? { left: g.at - 0.5 / k, top: g.from, width: 1 / k, height: g.to - g.from } : { left: g.from, top: g.at - 0.5 / k, width: g.to - g.from, height: 1 / k }),
            ...(g.dash ? { backgroundImage: `repeating-linear-gradient(${g.axis === 'x' ? 180 : 90}deg, var(--b-main) 0 ${4 / k}px, transparent ${4 / k}px ${7 / k}px)` } : null)
          }}
        />
      ))}
      {ends.length ? (
        <svg aria-hidden="true" className="dkj-ends">
          {ends.map((p, i) => (
            <circle key={i} cx={p[0]} cy={p[1]} r={4.5 / k} style={{ strokeWidth: 2 / k }} />
          ))}
        </svg>
      ) : null}
      {[selL, hotL].map(
        (l) =>
          l?.segs &&
          l.segs.map((sg) => {
            if (!sg.srcs.length) return null; // the stub at a fixed end stays where it is
            const active = !!edit.dragSeg && edit.dragSeg.key === l.key && sg.srcs.includes(edit.dragSeg.src);
            if (!active && Math.hypot(sg.b[0] - sg.a[0], sg.b[1] - sg.a[1]) * k < HANDLE_MIN_PX) return null;
            const [hx, hy] = handleAt(l, sg, k);
            return (
              <div
                key={`hd${l.key}:${sg.srcs.join(',')}`}
                data-no-pan=""
                aria-hidden="true"
                className={`dkj-hd ${sg.h ? 'y' : 'x'}${sg.moved ? ' moved' : ''}${l !== selL ? ' faint' : ''}${active ? ' active' : ''}`}
                style={{ left: hx, top: hy, transform: `translate(-50%, -50%) scale(${1 / k})` }}
                onPointerEnter={() => edit.hot(l.key)}
                onPointerLeave={() => edit.hot(null)}
                onPointerDown={(e) => edit.startSeg(e, l, sg, k)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  edit.resetSeg(l, sg);
                }}
                onClick={(e) => e.stopPropagation()}
              />
            );
          })
      )}
    </>
  );
};
