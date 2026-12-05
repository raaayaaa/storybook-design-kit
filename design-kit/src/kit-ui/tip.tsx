/** @jsxRuntime classic */
// The kit's only tooltip: Storybook's own (the one on its toolbar buttons), with a name in it. The child must take focus.
import React from 'react';
import { SPACE, TEXT } from './sizes';
import { Popover, TooltipNote, TooltipProvider } from './ui';

export const Tip = ({ text, children }: { text: string; children: React.ReactElement<React.DOMAttributes<Element>, string> }) => (
  <TooltipProvider tooltip={<TooltipNote note={text} />}>{children}</TooltipProvider>
);

/** A name beside the pointer, for what has no box of its own (a line). `show` is set here: call it with the text, or null. */
export type PointerTipShow = (text: string | null, at?: { clientX: number; clientY: number }) => void;
export const PointerTip = ({ show }: { show: React.MutableRefObject<PointerTipShow | null> }) => {
  const [tip, setTip] = React.useState<{ text: string; x: number; y: number } | null>(null);
  show.current = (text, at) => setTip(text && at ? { text, x: at.clientX, y: at.clientY } : null);
  if (!tip) return null;
  const left = tip.x > window.innerWidth / 2;
  return (
    <div role="tooltip" style={{ position: 'fixed', zIndex: 20, pointerEvents: 'none', top: tip.y + SPACE.large, ...(left ? { right: window.innerWidth - tip.x } : { left: tip.x + SPACE.small }) }}>
      <TooltipNote note={tip.text} />
    </div>
  );
};

/** A short list on hover, in the box a menu opens in. A click keeps it open, until the next click anywhere or Escape. A line can have a number at its end. */
export const ListTip = ({ lines, children }: { lines: (string | [string, number])[]; children: React.ReactElement<React.DOMAttributes<Element>, string> }) => {
  const [hover, setHover] = React.useState(false);
  const [kept, setKept] = React.useState(false);
  React.useEffect(() => {
    if (!kept) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent) {
        if (e.key !== 'Escape') return;
        e.stopPropagation(); // only the list closes
      }
      setKept(false);
    };
    window.addEventListener('pointerdown', close, true);
    window.addEventListener('keydown', close, true);
    return () => {
      window.removeEventListener('pointerdown', close, true);
      window.removeEventListener('keydown', close, true);
    };
  }, [kept]);
  return (
    <TooltipProvider visible={hover || kept} onVisibleChange={setHover} tooltip={
      <Popover hasChrome padding={SPACE.large}>
        <div style={{ display: 'grid', gap: SPACE.small, maxWidth: 320, fontSize: TEXT.body, lineHeight: '20px', whiteSpace: 'pre-line' }}>
          {lines.map((l) => {
            const [text, n] = typeof l === 'string' ? [l] : l;
            return <div key={text} style={{ display: 'flex', justifyContent: 'space-between', gap: SPACE.large }}><span>{text}</span>{n === undefined ? null : <b>{n}</b>}</div>;
          })}
        </div>
      </Popover>
    }>
      {React.cloneElement(children, { onClick: () => setKept(true) }) as typeof children}
    </TooltipProvider>
  );
};
