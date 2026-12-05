/** @jsxRuntime classic */
// Custom size rows in the panel: a width and a height field, and a width bar with the breakpoints marked (it sticks to one within
// SNAP_PX), on the kit's own look.
// A typed number is applied on Enter or when the field is left (typing 2400 never applies 240 on the way); arrow keys apply each step.
// The bar shows its width live while held (setStatus live: the stage draws it) and applies it once, on release.
import React from 'react';
import { Block, Muted, Row, usePanel } from '../../kit-ui/panel';
import { clampCustom, CUSTOM_MAX, CUSTOM_MIN, SNAP_PX, snapWidth } from './device';
import type { BreakpointSource } from './options';
import { setStatus } from './status';
import { WORDS } from './words';
import { CORNER, SPACE, TEXT } from '../../kit-ui/sizes';

const NumberField = ({ label, value, set }: { label: string; value: number; set: (n: number) => void }) => {
  const P = usePanel();
  const [draft, setDraft] = React.useState(String(value));
  // The person has changed this field since they entered it (a drag on the canvas then leaves it alone).
  const [typing, setTyping] = React.useState(false);
  React.useEffect(() => {
    if (!typing) setDraft(String(value));
  }, [value, typing]);
  const valid = (t: string) => /^\d+$/.test(t) && Number(t) >= CUSTOM_MIN && Number(t) <= CUSTOM_MAX;
  const commit = () => {
    setTyping(false);
    const n = clampCustom(Number(draft) || value);
    setDraft(String(n));
    if (n !== value) set(n);
  };
  return (
    <label style={{ display: 'inline-flex', alignItems: 'center', gap: SPACE.small, fontSize: TEXT.body, color: P.text }}>
      <span>{label}</span>
      <input
        type="text"
        inputMode="numeric"
        aria-label={`${label} in px, ${CUSTOM_MIN} to ${CUSTOM_MAX}`}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value.replace(/\D/g, '').slice(0, 4));
          setTyping(true);
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
            return;
          }
          const dir = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
          if (!dir) return;
          e.preventDefault();
          const n = clampCustom((valid(draft) ? Number(draft) : value) + dir * (e.shiftKey ? 10 : 1));
          setDraft(String(n));
          setTyping(false);
          set(n);
        }}
        style={{
          font: 'inherit',
          fontSize: TEXT.body,
          fontWeight: 700,
          lineHeight: '20px',
          width: 64,
          height: 30,
          padding: `0 ${SPACE.medium}px`,
          borderRadius: CORNER.small,
          border: `1px solid ${P.line}`,
          background: P.field,
          color: P.text
        }}
      />
      <span style={{ color: P.muted }}>px</span>
    </label>
  );
};

/**
 * `w` is the device width shown (the held one while the bar or an edge is held), `base` the one applied; `inset` the room the bars
 * take at the sides, so a mark sits where the PAGE is that wide.
 */
const WidthBar = ({ w, base, h, marks, inset, set }: { w: number; base: number; h: number; marks: readonly number[]; inset: number; set: (w: number) => void }) => {
  const P = usePanel();
  const track = React.useRef<HTMLDivElement>(null);
  const held = React.useRef<number | null>(null);
  const pct = (n: number) => `${(Math.min(CUSTOM_MAX, Math.max(0, n)) / CUSTOM_MAX) * 100}%`;
  // A pointer x on the bar becomes a device width; near a mark (SNAP_PX on the bar) it sticks to it.
  const fromX = (clientX: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r || !r.width) return w;
    const n = clampCustom(((clientX - r.left) / r.width) * CUSTOM_MAX);
    return snapWidth(n, marks, inset, (SNAP_PX / r.width) * CUSTOM_MAX);
  };
  const show = (n: number | null) => setStatus({ live: n === null ? null : { w: n, h } });
  const page = w - inset;
  const first = marks[0];
  const text =
    first === undefined
      ? `${w} px`
      : page === first
        ? `${w} px, the page at the ${first} px switch`
        : `${w} px, the page ${page > first ? 'wider' : 'narrower'} than the ${first} px switch`;
  return (
    <div style={{ padding: `${SPACE.small}px ${SPACE.card}px ${marks.length ? SPACE.section : SPACE.tiny}px ${SPACE.card}px` }}>
      <div
        ref={track}
        role="slider"
        tabIndex={0}
        aria-label="Width"
        aria-orientation="horizontal"
        aria-valuemin={CUSTOM_MIN}
        aria-valuemax={CUSTOM_MAX}
        aria-valuenow={w}
        aria-valuetext={text}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.focus();
          held.current = fromX(e.clientX);
          show(held.current);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          held.current = fromX(e.clientX);
          show(held.current);
        }}
        onPointerUp={(e) => {
          e.currentTarget.releasePointerCapture(e.pointerId);
          const n = held.current;
          held.current = null;
          if (n !== null && n !== base) set(n);
          else show(null);
        }}
        onPointerCancel={() => {
          held.current = null;
          show(null);
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 1;
          const k = e.key;
          const n =
            k === 'ArrowRight' || k === 'ArrowUp' ? w + step : k === 'ArrowLeft' || k === 'ArrowDown' ? w - step : k === 'Home' ? CUSTOM_MIN : k === 'End' ? CUSTOM_MAX : undefined;
          if (n === undefined) return;
          e.preventDefault();
          set(clampCustom(n));
        }}
        style={{ position: 'relative', height: 8, borderRadius: CORNER.small, background: P.well, border: `1px solid ${P.line}`, cursor: 'pointer', touchAction: 'none' }}
      >
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: pct(w), background: P.accent, borderRadius: CORNER.small }} />
        {marks.map((bp) => (
          <React.Fragment key={bp}>
            <span style={{ position: 'absolute', left: pct(bp + inset), top: -4, width: 2, height: 16, marginLeft: -1, background: P.text }} />
            <span style={{ position: 'absolute', left: pct(bp + inset), top: 14, transform: 'translateX(-50%)', fontSize: TEXT.body, lineHeight: '18px', color: P.text }}>{bp}</span>
          </React.Fragment>
        ))}
        <span
          style={{
            position: 'absolute',
            left: pct(w),
            top: '50%',
            width: 16,
            height: 16,
            marginLeft: -8,
            marginTop: -8,
            boxSizing: 'border-box',
            borderRadius: '50%',
            background: P.field,
            border: `2px solid ${P.accent}`,
            boxShadow: `0 0 0 1px ${P.line}`,
            pointerEvents: 'none'
          }}
        />
      </div>
    </div>
  );
};


export const CustomRows = ({
  w,
  base,
  h,
  inset,
  marks,
  source,
  set
}: {
  w: number;
  /** The applied width (w can be a held one). */
  base: number;
  h: number;
  inset: number;
  marks: readonly number[];
  source: BreakpointSource;
  set: (w: number, h: number) => void;
}) => (
  <>
    <Row label={WORDS.rows.custom}>
      <NumberField label="Width" value={w} set={(n) => set(n, h)} />
      <NumberField label="Height" value={h} set={(n) => set(w, n)} />
    </Row>
    <Block gap={4}>
      <WidthBar w={w} base={base} h={h} marks={marks} inset={inset} set={(n) => set(n, h)} />
      {marks.length ? <Muted>{WORDS.snapsTo(marks.join(', '), WORDS.sources[source])}</Muted> : null}
    </Block>
  </>
);
