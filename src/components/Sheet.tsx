import { useEffect, useId, useRef, type ReactNode } from 'react';
import './Sheet.css';

export interface SheetProps {
  title: string;
  body?: string;
  children?: ReactNode;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** A question that slides up over a screen. Fills the screen it is placed in. While it is open, everything behind it is out of reach. */
export function Sheet({ title, body, children }: SheetProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const sheet = ref.current;
    if (!sheet) return;
    // everything else in the screen it covers goes inert (and comes back as it was on close)
    const was = new Map<Element, string | null>();
    for (const el of sheet.parentElement?.children ?? []) {
      if (el === sheet) continue;
      was.set(el, el.getAttribute('inert'));
      el.setAttribute('inert', '');
    }
    // focus moves in, unless the sheet is only a picture (a preview nobody can click)
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const live = getComputedStyle(sheet).pointerEvents !== 'none';
    if (live) sheet.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
    return () => {
      for (const [el, v] of was) {
        if (v === null) el.removeAttribute('inert');
        else el.setAttribute('inert', v);
      }
      if (live && before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  // Tab and Shift+Tab go round the sheet's own controls
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const items = [...(ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    if (!items.length) return;
    const [first, last] = [items[0], items[items.length - 1]];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div ref={ref} className="pp-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={body ? bodyId : undefined} onKeyDown={onKeyDown}>
      <div className="pp-sheet__scrim" />
      <div className="pp-sheet__panel">
        <h2 className="pp-sheet__title" id={titleId}>
          {title}
        </h2>
        {body && (
          <p className="pp-muted" id={bodyId}>
            {body}
          </p>
        )}
        {children && <div className="pp-sheet__actions">{children}</div>}
      </div>
    </div>
  );
}
