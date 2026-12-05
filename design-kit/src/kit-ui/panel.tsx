/** @jsxRuntime classic */
// The kit's shared panel blocks: card, rows with a label, segmented toggle, select, switch, quiet button, small badge. The one
// look every feature's tab uses; colours come from Storybook's theme (theme.ts). Not a product: products import this, never each other.
import React, { useLayoutEffect, useState } from 'react';
import { KitIcon, type KitIconName } from './icons';
import { useStyleTag } from './style-tag';
import { usePanel, type PanelLook } from './theme';
import { CORNER, SPACE, TEXT } from './sizes';
import { PopoverProvider } from './ui';

export { usePanel, type PanelLook } from './theme';
export { KitIcon, type KitIconName } from './icons';

// The focus ring and the hover of a picked line, once for the page.
const CSS_ID = 'design-kit-panel-css';
const Css = ({ P }: { P: PanelLook }) => {
  const text = `
.dk-card button:focus-visible, .dk-card select:focus-visible, .dk-card input:focus-visible, .dk-card textarea:focus-visible { outline: 2px solid ${P.accentText}; outline-offset: 1px; }
.dk-card [data-dk-pick]:hover { background: ${P.well}; }
.dk-btn:hover:not(:disabled):not([aria-pressed="true"]) { color: ${P.accentText} !important; background: color-mix(in srgb, ${P.accent} 7%, transparent) !important; }
.dk-card select:hover:not(:disabled), .dk-card input:hover, .dk-card textarea:hover:not(:disabled) { border-color: ${P.accent} !important; }
`;
  useStyleTag(CSS_ID, text);
  return null;
};

/**
 * A tab: its cards in columns of 360 px or more (a card never splits across two). No more columns than cards, so one or two
 * cards share the whole width instead of leaving a gap; the whole page is never wider than PAGE_MAX.
 */
const PAGE_MAX = 2000;
export const Page = ({ children }: { children: React.ReactNode }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const [cards, setCards] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const count = () => setCards(Math.max(1, el.querySelectorAll(':scope > .dk-card').length));
    count();
    const watch = new MutationObserver(count);
    watch.observe(el, { childList: true });
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ columnWidth: 360, columnCount: cards, columnGap: SPACE.card, padding: SPACE.card, maxWidth: PAGE_MAX, boxSizing: 'border-box' }}>
      {children}
    </div>
  );
};

/**
 * A feature's card, the same in every tab: its icon and title, a quiet "· count", and a chevron that folds
 * it. `soon`: a part whose product is switched off: greyed, "coming soon" at the far right, no chevron, nothing inside.
 */
export const Section = ({
  title,
  icon,
  count,
  soon,
  children
}: {
  title: string;
  icon: KitIconName;
  count?: number | string;
  soon?: boolean;
  children?: React.ReactNode;
}) => {
  const P = usePanel();
  const [folded, setFolded] = useState(false);
  const bodyId = React.useId();
  const open = !soon && !folded;
  const quiet = { color: P.muted, fontWeight: 400 } as const;
  return (
    <section
      className="dk-card"
      aria-label={title}
      style={{ margin: `0 0 ${SPACE.medium}px`, breakInside: 'avoid', paddingBottom: open ? SPACE.tiny : 0, borderRadius: CORNER.card, background: P.card, overflow: 'clip', color: P.text, fontFamily: P.font, opacity: soon ? 0.5 : 1 }}
    >
      <Css P={P} />
      <div style={{ display: 'flex', alignItems: 'center', gap: SPACE.medium, padding: open ? `${SPACE.row}px ${SPACE.card}px ${SPACE.small}px` : `${SPACE.row}px ${SPACE.card}px` }}>
        <button
          type="button"
          disabled={soon}
          aria-expanded={soon ? undefined : open}
          aria-controls={soon ? undefined : bodyId}
          onClick={() => setFolded(!folded)}
          style={{ all: 'unset', boxSizing: 'border-box', flex: '1 1 auto', minWidth: 0, display: 'flex', alignItems: 'center', gap: SPACE.medium, minHeight: 24, cursor: soon ? 'default' : 'pointer', fontFamily: P.font, fontSize: TEXT.title, fontWeight: 500 }}
        >
          <KitIcon name={icon} />
          <span style={{ whiteSpace: 'nowrap' }}>{title}</span>
          {count !== undefined ? <span style={{ ...quiet, whiteSpace: 'nowrap' }}>· {count}</span> : null}
          {soon ? (
            <span style={{ marginLeft: 'auto', fontSize: TEXT.tiny, fontWeight: 700, lineHeight: '18px', padding: `0 ${SPACE.small}px`, borderRadius: CORNER.pill, border: `1px solid ${P.line}`, color: P.muted }}>coming soon</span>
          ) : (
            <span style={{ marginLeft: 'auto', display: 'inline-flex', color: P.muted, transform: open ? 'rotate(90deg)' : 'none' }}>
              <KitIcon name="chevRight" />
            </span>
          )}
        </button>
      </div>
      {open ? <div id={bodyId}>{children}</div> : null}
    </section>
  );
};

/** Free content inside a card (a note, a list), with the card's padding. */
export const Block = ({ children, gap = 8 }: { children: React.ReactNode; gap?: number }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap, padding: `${SPACE.small}px ${SPACE.card}px` }}>{children}</div>
);

export const Muted = ({ children, small }: { children: React.ReactNode; small?: boolean }) => {
  const P = usePanel();
  return <span style={{ fontSize: small ? TEXT.small : TEXT.body, lineHeight: small ? '16px' : '18px', color: P.muted, overflowWrap: 'anywhere' }}>{children}</span>;
};

/**
 * A label on the left with its hint under it (a real label for the control when `labelFor` is set), the control on the right.
 * `note`: a muted line under the row (why a control is greyed out). `stack`: the control under the label (a slider).
 */
export const Row = ({ label, hint, labelFor, note, stack, children }: { label: string; hint?: string; labelFor?: string; note?: string; stack?: boolean; children?: React.ReactNode }) => {
  const Name = labelFor ? 'label' : 'span';
  const P = usePanel();
  return (
    <div style={{ padding: `${SPACE.row}px ${SPACE.card}px`, fontSize: TEXT.body }}>
      <div style={{ display: 'flex', flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'stretch' : 'center', gap: SPACE.medium }}>
        <span style={{ flex: '1 1 auto', minWidth: 0 }}>
          <Name {...(labelFor ? { htmlFor: labelFor } : {})} style={{ cursor: labelFor ? 'pointer' : undefined }}>
            {label}
          </Name>
          {hint ? <span style={{ display: 'block', fontSize: TEXT.small, lineHeight: '16px', color: P.muted }}>{hint}</span> : null}
        </span>
        <span style={{ display: 'flex', justifyContent: stack ? 'flex-start' : 'flex-end', flexWrap: 'wrap', gap: SPACE.small, minWidth: 0 }}>{children}</span>
      </div>
      {note ? <span style={{ display: 'block', fontSize: TEXT.small, lineHeight: '16px', color: P.muted, marginTop: SPACE.tiny }}>{note}</span> : null}
    </div>
  );
};

/** A quiet button inside a card, under its list (See all, Copy all ...). */
export const QuietButton = ({
  children,
  onClick,
  pressed,
  expanded,
  disabled
}: {
  children: React.ReactNode;
  onClick: () => void;
  pressed?: boolean;
  expanded?: boolean;
  /** Greyed out and not clickable. */
  disabled?: boolean;
}) => {
  const P = usePanel();
  return (
    <button
      type="button"
      className="dk-btn"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      aria-expanded={expanded}
      style={{
        font: 'inherit',
        fontSize: TEXT.body,
        fontWeight: 700,
        padding: `${SPACE.tiny}px ${SPACE.row}px`,
        whiteSpace: 'nowrap',
        borderRadius: CORNER.small,
        border: `1px solid ${pressed ? P.accent : P.line}`,
        background: 'transparent',
        color: P.text,
        opacity: disabled ? 0.5 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer'
      }}
    >
      {children}
    </button>
  );
};

/** Pill toggle: one item is on (aria-pressed), like the kit's other toggles. */
export const Segmented = ({
  items,
  current,
  pick,
  label,
  disabled,
  off
}: {
  items: readonly (readonly [string, string])[];
  current: string | undefined;
  pick: (key: string) => void;
  label: string;
  /** Greyed out and not clickable (the row's `note` says why). */
  disabled?: boolean;
  /** Single items greyed out and not clickable. */
  off?: readonly string[];
}) => {
  const P = usePanel();
  return (
    <div role="group" aria-label={label} aria-disabled={disabled || undefined} style={{ display: 'inline-flex', background: P.well, border: `1px solid ${P.line}`, borderRadius: CORNER.pill, padding: SPACE.hair, opacity: disabled ? 0.5 : 1 }}>
      {items.map(([key, title]) => {
        const on = current === key;
        const itemOff = disabled || Boolean(off?.includes(key));
        return (
          <button
            key={key}
            type="button"
            className="dk-btn"
            aria-pressed={on}
            disabled={itemOff}
            onClick={() => pick(key)}
            style={{
              font: 'inherit',
              fontSize: TEXT.body,
              fontWeight: 700,
              lineHeight: '20px',
              padding: `${SPACE.hair}px ${SPACE.medium}px`,
              borderRadius: CORNER.frame,
              border: 'none',
              whiteSpace: 'nowrap',
              cursor: itemOff ? 'not-allowed' : 'pointer',
              opacity: itemOff && !disabled ? 0.45 : 1,
              color: on ? P.text : P.segOff,
              background: on ? P.card : 'transparent',
              boxShadow: on ? `0 0 0 1px ${P.accent} inset` : 'none'
            }}
          >
            {title}
          </button>
        );
      })}
    </div>
  );
};

// The text inset on the left and the chevron inset on the right are the same number.
const INSET = SPACE.card;
const SELECT_WIDTH = 168;
/** A native select with the kit's own chevron: never the native flush one. One width for every dropdown; in a narrow panel it
 * shrinks and long text ends in an ellipsis, so it never runs out of the card. */
export const SelectBox = ({
  items,
  current,
  pick,
  label,
  id,
  disabled
}: {
  items: readonly (readonly [string, string])[];
  current: string;
  pick: (key: string) => void;
  label: string;
  id?: string;
  /** Greyed out and not clickable (the row's `note` says why). */
  disabled?: boolean;
}) => {
  const P = usePanel();
  return (
    <span style={{ position: 'relative', display: 'inline-flex', flex: '0 1 auto', width: SELECT_WIDTH, minWidth: 0, maxWidth: '100%' }}>
      <select
        id={id}
        aria-label={label}
        value={current}
        disabled={disabled}
        onChange={(e) => pick(e.target.value)}
        style={{
          font: 'inherit',
          fontSize: TEXT.body,
          fontWeight: 700,
          lineHeight: '20px',
          opacity: disabled ? 0.5 : 1,
          height: 32,
          padding: `0 ${INSET + 10 + INSET}px 0 ${INSET}px`,
          borderRadius: CORNER.small,
          border: `1px solid ${P.line}`,
          appearance: 'none',
          WebkitAppearance: 'none',
          backgroundColor: P.field,
          color: P.text,
          width: '100%',
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          cursor: disabled ? 'not-allowed' : 'pointer'
        }}
      >
        {items.map(([key, title]) => (
          <option key={key} value={key}>
            {title}
          </option>
        ))}
      </select>
      <span style={{ position: 'absolute', insetInlineEnd: SPACE.medium, top: '50%', marginTop: -7, display: 'inline-flex', color: P.muted, pointerEvents: 'none' }}>
        <KitIcon name="chevDown" size={14} />
      </span>
    </span>
  );
};

/** A big warning inside a card: a change that reaches further than this screen. Its buttons say yes or no. */
export const Warning = ({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) => {
  const P = usePanel();
  return (
    <div role="alert" style={{ margin: `${SPACE.medium}px ${SPACE.card}px`, padding: `${SPACE.row}px ${SPACE.card}px`, borderRadius: CORNER.medium, border: `1px solid ${P.warn}`, borderInlineStartWidth: 4, background: P.warnBg }}>
      <div style={{ display: 'flex', gap: SPACE.medium, alignItems: 'flex-start', color: P.warnText, fontWeight: 700, fontSize: TEXT.body, lineHeight: '20px' }}>
        <KitIcon name="triangleAlert" />
        <span>{title}</span>
      </div>
      {text ? <div style={{ color: P.text, fontSize: TEXT.small, lineHeight: '18px', marginTop: SPACE.tiny, marginInlineStart: SPACE.section }}>{text}</div> : null}
      {children ? <div style={{ display: 'flex', gap: SPACE.medium, marginTop: SPACE.medium, marginInlineStart: SPACE.section, flexWrap: 'wrap' }}>{children}</div> : null}
    </div>
  );
};

/** A text typed over in place, as wide as its card and as tall as its words. Enter or leaving it ends, Escape puts it back. */
export const TextArea = ({ label, value, note, done }: { label: string; value: string; /** a quiet line under it */ note?: string; done: (v: string) => void }) => {
  const P = usePanel();
  const [text, setText] = useState(value);
  const box = React.useRef<HTMLTextAreaElement>(null);
  const back = React.useRef(false);
  useLayoutEffect(() => {
    if (document.activeElement !== box.current) setText(value);
  });
  return (
    <>
    <span style={{ position: 'relative', display: 'flex' }}>
      <textarea
        ref={box}
        aria-label={label}
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (back.current) setText(value);
          else done(text.trim());
          back.current = false;
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Escape') back.current = true;
          if (e.key === 'Enter') e.preventDefault();
          if (e.key === 'Enter' || e.key === 'Escape') box.current?.blur();
        }}
        style={{ fieldSizing: 'content', font: 'inherit', fontSize: TEXT.body, lineHeight: '20px', minHeight: 32, padding: `${SPACE.tiny + 1}px ${SPACE.section}px ${SPACE.tiny + 1}px ${INSET}px`, borderRadius: CORNER.small, border: `1px solid ${P.line}`, backgroundColor: P.field, color: P.text, width: '100%', resize: 'none', overflow: 'hidden', boxSizing: 'border-box' } as React.CSSProperties}
      />
      <span style={{ position: 'absolute', right: SPACE.medium, top: SPACE.medium, display: 'inline-flex', color: P.muted, pointerEvents: 'none' }}>
        <KitIcon name="pencil" size={14} />
      </span>
    </span>
    {note ? <Muted small>{note}</Muted> : null}
    </>
  );
};

export const Switch = ({ label, on, set, id, disabled }: { label: string; on: boolean; set: (on: boolean) => void; id?: string; disabled?: boolean }) => {
  const P = usePanel();
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => set(!on)}
      style={{ position: 'relative', width: 34, height: 18, borderRadius: CORNER.pill, border: 'none', background: on ? P.accent : P.line, cursor: disabled ? 'not-allowed' : 'pointer', padding: 0, flex: 'none', opacity: disabled ? 0.5 : 1 }}
    >
      <span style={{ position: 'absolute', top: 2, left: on ? 18 : 2, width: 14, height: 14, borderRadius: CORNER.pill, background: on ? P.onAccent : P.muted }} />
    </button>
  );
};

/** A switch with its label (pressing the words presses the switch). `disabled`: greyed out, the note says why. */
export const SwitchRow = ({
  label,
  hint,
  note,
  on,
  set,
  disabled
}: {
  label: string;
  hint?: string;
  note?: string;
  on: boolean;
  set: (on: boolean) => void;
  disabled?: boolean;
}) => {
  const id = React.useId();
  return (
    <Row label={label} hint={hint} note={note} labelFor={disabled ? undefined : id}>
      <Switch id={id} label={label} on={on} set={set} disabled={disabled} />
    </Row>
  );
};

/** A button that opens a small panel under it. */
export const MenuButton = ({ text, label, children }: { text: string; label: string; children: React.ReactNode }) => {
  const P = usePanel();
  return (
    <PopoverProvider ariaLabel={label} placement="bottom-end" padding={SPACE.large} popover={<>{children}</>}>
      <button
        type="button"
        className="dk-btn"
        style={{ display: 'inline-flex', gap: SPACE.small, alignItems: 'center', font: 'inherit', fontFamily: P.font, fontSize: TEXT.body, fontWeight: 700, lineHeight: '20px', padding: `${SPACE.small}px ${SPACE.card}px`, color: P.text, background: P.card, border: `1px solid ${P.line}`, borderRadius: CORNER.pill, cursor: 'pointer' }}
      >
        {text}
        <KitIcon name="chevDown" size={14} />
      </button>
    </PopoverProvider>
  );
};

/** One line of a list of checkboxes. */
export const CheckRow = ({ label, on, set }: { label: string; on: boolean; set: (on: boolean) => void }) => {
  const P = usePanel();
  return (
    <label style={{ display: 'flex', gap: SPACE.medium, alignItems: 'center', padding: `${SPACE.tiny}px 0`, color: P.text, fontSize: TEXT.body, lineHeight: '20px', cursor: 'pointer' }}>
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} style={{ flex: 'none', width: 16, height: 16, margin: 0, accentColor: P.accent }} />
      {label}
    </label>
  );
};

/** A range with its value and a button back to the default. */
export const Slider = ({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  resetTo,
  set,
  disabled
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  resetTo?: number;
  set: (v: number) => void;
  /** Greyed out and not movable (the card says why). */
  disabled?: boolean;
}) => {
  const P = usePanel();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: SPACE.row, width: '100%', minWidth: 0, opacity: disabled ? 0.5 : 1 }}>
      <input
        type="range"
        disabled={disabled}
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        style={{ flex: '1 1 120px', minWidth: 80, accentColor: P.accent, cursor: disabled ? 'not-allowed' : 'pointer' }}
      />
      <span style={{ fontSize: TEXT.body, fontWeight: 700, minWidth: 42, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
        {value}
        {unit}
      </span>
      {resetTo !== undefined && value !== resetTo ? (
        <button
          type="button"
          aria-label={`Reset ${label} to ${resetTo}${unit}`}
          disabled={disabled}
          onClick={() => set(resetTo)}
          style={{ font: 'inherit', fontSize: TEXT.body, fontWeight: 700, padding: `${SPACE.hair}px ${SPACE.medium}px`, borderRadius: CORNER.small, border: `1px solid ${P.line}`, background: 'transparent', color: P.text, cursor: 'pointer' }}
        >
          {resetTo}
          {unit}
        </button>
      ) : null}
    </div>
  );
};

/** A small label. `color` (#rgb or #rrggbb, from a plug-in) is the fill; its text is black or white, whichever reads better. */
export const Badge = ({ label, color, textColor }: { label: string; color?: string; textColor?: string }) => {
  const P = usePanel();
  return (
    <span
      style={{
        flex: 'none',
        fontSize: TEXT.tiny,
        fontWeight: 700,
        lineHeight: '16px',
        padding: `0 ${SPACE.small}px`,
        borderRadius: CORNER.medium,
        whiteSpace: 'nowrap',
        background: color ?? P.well,
        color: color ? (textColor ?? P.text) : P.text,
        border: color ? 'none' : `1px solid ${P.line}`
      }}
    >
      {label}
    </span>
  );
};
