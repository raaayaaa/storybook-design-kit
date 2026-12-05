/** @jsxRuntime classic */
// The edit band: the one bar every editing tool shows while it edits (Edit layout on a map, Edit mode on a screen).
// A navy pill floating over the top of the canvas, with a soft glow gliding in it; still with reduced motion. Buttons show
// only when they can be used: icon buttons (class "icon"), text buttons, and the main one (class "go").
import React, { useLayoutEffect, useState } from 'react';
import { KIT } from './colours';
import { CORNER, SPACE, TEXT } from './sizes';
import { HOST_FONT } from './theme';
import { Tip } from './tip';

/** The room the band takes at the top. */
export const BAND_PX = 56;
const B = KIT.band;
const CSS_ID = 'design-kit-band-css';
const CSS = `
.dk-band { position: absolute; top: ${SPACE.medium}px; left: 50%; transform: translateX(-50%); width: max-content; max-width: calc(100% - 16px); height: 40px; z-index: 20; display: flex; align-items: center; gap: ${SPACE.large}px; padding: 0 ${SPACE.small}px 0 ${SPACE.large}px; box-sizing: border-box; isolation: isolate; overflow: hidden; color: ${B.text}; background: ${B.bg}; border: 1px solid ${B.line}; border-radius: ${CORNER.pill}px; box-shadow: 0 4px 16px color-mix(in srgb, ${B.bg} 35%, transparent); font: 400 ${TEXT.body}px/20px ${HOST_FONT}; }
.dk-band::before { content: ''; position: absolute; inset: auto 0 0; height: 70%; z-index: -1; pointer-events: none; background: radial-gradient(50% 100% at 50% 100%, color-mix(in srgb, ${B.accent} 30%, transparent), transparent) 0 0 / 50% 100% no-repeat; animation: dk-glow 8s ease-in-out infinite alternate; }
@keyframes dk-glow { from { background-position: -10% 0; } to { background-position: 110% 0; } }
@media (prefers-reduced-motion: reduce) { .dk-band::before { animation: none; background-position: 50% 0; } }
.dk-band .where { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; max-width: 420px; }
.dk-band .quiet { color: ${B.quiet}; }
.dk-band .right { display: flex; align-items: center; gap: ${SPACE.hair}px; flex: none; }
.dk-band .right button { display: inline-flex; align-items: center; gap: ${SPACE.tiny}px; font: inherit; font-weight: 700; color: inherit; background: transparent; border: 0; border-radius: ${CORNER.pill}px; padding: 0 ${SPACE.row}px; height: 28px; cursor: pointer; }
.dk-band .right button:hover:not(:disabled) { background: color-mix(in srgb, currentColor 12%, transparent); }
.dk-band .right button:disabled { opacity: .45; cursor: default; }
.dk-band .right button.icon { width: 28px; padding: 0; display: inline-flex; align-items: center; justify-content: center; }
.dk-band .right button.icon svg { width: 16px; height: 16px; }
.dk-band .right button.go, .dk-band .right button.go:hover:not(:disabled) { margin-left: ${SPACE.small}px; background: ${B.accent}; color: ${B.bg}; }
.dk-band-list { position: fixed; translate: -50% 0; z-index: 20; margin: 0; padding: ${SPACE.small}px; list-style: none; min-width: 220px; max-width: 360px; max-height: 60vh; overflow: auto; color: ${B.text}; background: ${B.bg}; border: 1px solid ${B.line}; border-radius: ${CORNER.card}px; box-shadow: 0 4px 16px color-mix(in srgb, ${B.bg} 35%, transparent); font: 400 ${TEXT.body}px/20px ${HOST_FONT}; }
.dk-band-list li { display: flex; align-items: center; justify-content: space-between; gap: ${SPACE.large}px; padding-left: ${SPACE.medium}px; overflow-wrap: anywhere; }
.dk-band-list button { display: inline-flex; padding: ${SPACE.small}px; color: inherit; background: transparent; border: 0; border-radius: ${CORNER.pill}px; cursor: pointer; }
.dk-band-list button:hover { background: color-mix(in srgb, currentColor 12%, transparent); }
.dk-band-list button:focus-visible, .dk-band .right button:focus-visible { outline: 2px solid ${B.focus}; outline-offset: 1px; }
`;

/** The band: `where` on the left (what is being edited, or what just happened), the buttons on the right. */
export const EditBand = ({ label, where, children, ...rest }: { label: string; where: React.ReactNode; children: React.ReactNode } & React.HTMLAttributes<HTMLDivElement>) => {
  useLayoutEffect(() => {
    if (document.getElementById(CSS_ID)) return;
    const tag = document.createElement('style');
    tag.id = CSS_ID;
    tag.textContent = CSS;
    document.head.append(tag);
  }, []);
  return (
    <div className="dk-band" role="toolbar" aria-label={label} {...rest}>
      {typeof where === 'string' && where ? (
        <Tip text={where}>
          <span className="where" role="status" tabIndex={0}>{where}</span>
        </Tip>
      ) : where ? (
        <span className="where" role="status">{where}</span>
      ) : null}
      <span className="right">{children}</span>
    </div>
  );
};

/** A short list under the band, centred on it (drawn outside it: the band clips its glow). */
export const BandList = ({ children }: { children: React.ReactNode }) => {
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const r = document.querySelector('.dk-band')?.getBoundingClientRect();
    if (r) setAt({ left: r.left + r.width / 2, top: r.bottom + SPACE.small });
  }, []);
  return at ? <ul className="dk-band-list" style={at}>{children}</ul> : null;
};
