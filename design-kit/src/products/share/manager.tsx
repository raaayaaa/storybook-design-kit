/** @jsxRuntime classic */
// Share, manager side: a QR code button in the toolbar. The popover shows the QR code,
// a choice of link (whole Storybook, or the screen only) and an Embed link button.
import React from 'react';
import { addons, useGlobals, useStorybookApi } from 'storybook/manager-api';
import { KIT_ICONS } from '../../kit-ui/icons';
import { Muted, QuietButton, Segmented, usePanel } from '../../kit-ui/panel';
import { addKitTool, PLACE, ToolbarIcon } from '../../kit-ui/toolbar';
import { copyText } from '../../kit-ui/copy';
import { isThisComputerOnly, screenLink, storybookDir, storybookLink, withoutStoryLocked, type StoryRef } from './link';
import { makeQr, qrPath, QR_TOO_LONG } from './qr-code';
import { Button, GLOBALS_UPDATED, PopoverProvider } from './ui';
import { CORNER, SPACE, TEXT } from '../../kit-ui/sizes';

const ADDON_ID = `${__KIT_NAME__}/share`;
const TOOL_ID = `${ADDON_ID}/qr-code`;

// Storybook's start settings, sent by the preview. A setting equal to its start value stays out of the link.
let startGlobals: Record<string, unknown> = {};

const isLocal = () => isThisComputerOnly(window.location.hostname);

const QrBody = () => {
  const api = useStorybookApi();
  const P = usePanel();
  // The 4th value is what the person changed. Settings the story sets itself are left out (story wins), and start values stay out.
  const [, , storyGlobals, userGlobals] = useGlobals();
  const [choice, setChoice] = React.useState<'storybook' | 'screen'>('storybook');
  const current = api.getCurrentStoryData();
  const dir = storybookDir(window.location.origin, window.location.pathname);
  const story: StoryRef | undefined = current
    ? { id: current.id, type: current.type === 'docs' ? 'docs' : 'story' }
    : undefined;
  let link = window.location.href;
  if (story) link = choice === 'storybook' ? storybookLink(dir, story, withoutStoryLocked(userGlobals, storyGlobals, startGlobals), startGlobals) : screenLink(dir, story);
  let qr: { d: string; size: number } | undefined;
  try {
    qr = qrPath(makeQr(link));
  } catch {
    qr = undefined;
  }
  const [failedLink, setFailedLink] = React.useState<string | undefined>();
  const copyEmbed = async () => {
    if (!story) return;
    const embed = screenLink(dir, story);
    if (await copyText(embed)) {
      setFailedLink(undefined);
      api.addNotification({ id: `${ADDON_ID}/copied`, content: { headline: 'Copied' }, duration: 2000 });
    } else {
      setFailedLink(embed);
    }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: SPACE.row, width: 220, padding: SPACE.card, fontFamily: P.font, color: P.text }}>
      {/* the kit's own parts (kit-ui): the same pill toggle, quiet button and muted text as the panel cards */}
      <div data-qr-link={link}>
        <Segmented
          label="QR link"
          items={[
            ['storybook', 'Storybook'],
            ['screen', 'Screen only']
          ]}
          current={choice}
          pick={(k) => setChoice(k === 'screen' ? 'screen' : 'storybook')}
        />
      </div>
      {qr ? (
        <svg
          role="img"
          aria-label="QR code"
          viewBox={`0 0 ${qr.size} ${qr.size}`}
          shapeRendering="crispEdges"
          style={{ width: 196, height: 196, background: '#FFFFFF', borderRadius: CORNER.small }}
        >
          <path d={qr.d} fill="#000000" />
        </svg>
      ) : (
        <span role="status" style={{ textAlign: 'center' }}>
          <Muted>{QR_TOO_LONG}</Muted>
        </span>
      )}
      {isLocal() ? (
        <span style={{ textAlign: 'center' }}>
          <Muted>Works from the preview site. On this laptop, your phone can't open localhost.</Muted>
        </span>
      ) : null}
      <QuietButton onClick={() => void copyEmbed()}>Embed link</QuietButton>
      {failedLink ? (
        <div role="alert" style={{ display: 'flex', flexDirection: 'column', gap: SPACE.tiny, width: '100%' }}>
          <Muted>Could not copy. Select the link and copy it by hand.</Muted>
          <input
            readOnly
            aria-label="Embed link"
            value={failedLink}
            onFocus={(event) => event.currentTarget.select()}
            style={{ width: '100%', boxSizing: 'border-box', font: 'inherit', fontSize: TEXT.body, padding: `${SPACE.tiny}px ${SPACE.medium}px`, borderRadius: CORNER.small, border: `1px solid ${P.line}`, background: P.field, color: P.text }}
          />
        </div>
      ) : null}
    </div>
  );
};


addons.register(ADDON_ID, (api) => {
  api.on(GLOBALS_UPDATED, ({ initialGlobals }: { initialGlobals?: Record<string, unknown> }) => {
    if (initialGlobals) startGlobals = initialGlobals;
  });
  addKitTool(TOOL_ID, {
    cluster: 'right',
    place: PLACE.share,
    title: 'QR code',
    match: ({ viewMode }: { viewMode?: string }) => viewMode === 'story' || viewMode === 'docs',
    render: () => (
      <PopoverProvider ariaLabel="QR code" placement="bottom-end" padding={0} popover={<QrBody />}>
        <Button variant="ghost" padding="small" ariaLabel="QR code" tooltip="QR code">
          <ToolbarIcon paths={KIT_ICONS.qrCode} />
        </Button>
      </PopoverProvider>
    )
  });
});

// Makes the file a module for the bundler, so the entry is not wrapped.
export {};
