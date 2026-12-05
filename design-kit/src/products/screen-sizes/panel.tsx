/** @jsxRuntime classic */
// The Screen size panel: "Screen size" (Device, Platform, Size, the custom size, Orientation, Camera, Browser bar)
// and "Display" (Frame, Length). A row that cannot apply is not shown; one that needs the frame is greyed out with its reason.
// Size "Off": component stories show at their own size.
import React from 'react';
import { useGlobals } from 'storybook/manager-api';
import { Block, Muted, Row, Section, Segmented, SelectBox } from '../../kit-ui/panel';
import { CustomRows } from './custom';
import {
  eventOf,
  G_BAR,
  G_CAMERA,
  G_DEVICE,
  G_FRAME,
  G_H,
  G_LENGTH,
  G_ORIENTATION,
  G_PLATFORM,
  G_SIZE,
  G_STYLE,
  G_W,
  isSized,
  layoutOf,
  orientedSize,
  PRESETS,
  presetByKey,
  readState,
  reasonOff,
  rowShown,
  type Row as SettingRow
} from './device';
import { useStatus } from './status';
import { threeIsOn } from './three';
import { WORDS as W } from './words';

const SIZES = [['off', W.values.off], ['phone', W.values.phone], ['tablet', W.values.tablet], ['desktop', W.values.desktop], ['custom', W.values.custom]] as const;
const START_FROM = [['', W.values.startFromPrompt], ...PRESETS.map((p) => [p.key, p.label] as const)] as const;

export const Panel = () => {
  const [globals, updateGlobals] = useGlobals();
  const status = useStatus();
  const state = readState(globals);
  const off = state.kind === 'off';
  const three = threeIsOn(globals);
  const set = (name: string) => (value: string) => updateGlobals({ [name]: value });
  const setCustom = (w: number, h: number, more: Record<string, string> = {}) => updateGlobals({ [G_SIZE]: 'custom', [G_W]: w, [G_H]: h, ...more });

  // Custom starts from the size on screen (a phone's when the size is off).
  const pickSize = (size: string) => {
    if (size !== 'custom') return updateGlobals({ [G_SIZE]: size, [G_DEVICE]: 'auto' });
    const now = state.preset ? orientedSize(state.preset, state.landscape) : { w: 390, h: 844 };
    setCustom(now.w, now.h);
  };
  // A native app has no desktop or custom size: going native from one of them goes to the phone.
  const pickPlatform = (platform: string) =>
    updateGlobals({ [G_PLATFORM]: platform, ...(platform === 'native' && (state.kind === 'desktop' || state.custom) ? { [G_SIZE]: 'phone', [G_DEVICE]: 'auto' } : {}) });
  // A custom size turns by swapping its sides; the orientation is kept too, for when a preset size is picked again.
  const pickOrientation = (value: string) => {
    const p = state.custom ? state.preset : undefined;
    if (p && p.w !== p.h && (value === 'landscape') !== p.w > p.h) setCustom(p.h, p.w, { [G_ORIENTATION]: value });
    else updateGlobals({ [G_ORIENTATION]: value });
  };
  const startFrom = (key: string) => {
    const p = presetByKey(key);
    if (p) setCustom(p.w, p.h);
  };

  // While a grip or the width bar is held, the numbers follow it.
  const shown = state.custom && status.live ? status.live : state.preset ? orientedSize(state.preset, state.landscape) : undefined;
  const layout = isSized(state) ? layoutOf(state) : undefined;
  const inset = layout ? layout.device.w - layout.screen.w : 0;
  const page = eventOf(state);
  const why = (row: SettingRow) => {
    const r = reasonOff(row, state);
    return r ? W.reasons[r] : undefined;
  };
  const scale = Math.round(status.scale * 100);
  const frameNow = state.keyboard ? 'keyboard' : state.frame ? 'on' : 'off';

  return (
    <Section title={W.sections.size} icon="phone">
        {(page.w !== null && !three) || status.note ? (
          <Block gap={2}>
            {page.w !== null && !three ? (
              <Muted>
                {W.page(page.w, page.h ?? 0)}
                {status.zoomed ? W.shownAt(scale, false) : status.scale < 1 ? W.shownAt(scale, true) : ''}
              </Muted>
            ) : null}
            {status.note ? <Muted>{W.notDrawn(status.note)}</Muted> : null}
          </Block>
        ) : null}
        {off ? null : (
          <>
            <Row label={W.rows.device} labelFor="dk-device" note={why('style')}>
              <SelectBox
                id="dk-device"
                label={W.rows.device}
                items={state.kind === 'off' ? [] : W.styles[state.kind]}
                current={state.kind === 'desktop' ? 'browser' : state.style}
                disabled={why('style') !== undefined}
                pick={set(G_STYLE)}
              />
            </Row>
            <Row label={W.rows.platform}>
              <Segmented label={W.rows.platform} items={[['web', W.values.web], ['native', W.values.native]]} current={state.platform} pick={pickPlatform} />
            </Row>
          </>
        )}
        <Row label={W.rows.size}>
          <Segmented label={W.rows.size} items={SIZES} current={state.custom ? 'custom' : state.kind} off={!off && state.platform === 'native' ? ['desktop', 'custom'] : []} pick={pickSize} />
        </Row>
        {state.custom && shown ? (
          <>
            <CustomRows w={shown.w} base={state.preset?.w ?? shown.w} h={shown.h} inset={inset} marks={status.breakpoints.list} source={status.breakpoints.source} set={setCustom} />
            <Row label={W.rows.startFrom}>
              <SelectBox label={W.rows.startFrom} items={START_FROM} current="" pick={startFrom} />
            </Row>
          </>
        ) : null}
        {off ? null : (
          <Row label={W.rows.orientation}>
            <Segmented label={W.rows.orientation} items={[['portrait', W.values.portrait], ['landscape', W.values.landscape]]} current={state.landscape ? 'landscape' : 'portrait'} pick={pickOrientation} />
          </Row>
        )}
        {rowShown('camera', state) ? (
          <Row label={W.rows.camera} note={why('camera')}>
            <Segmented label={W.rows.camera} disabled={why('camera') !== undefined} items={[['left', W.values.left], ['right', W.values.right]]} current={state.camera} pick={set(G_CAMERA)} />
          </Row>
        ) : null}
        {rowShown('browserBar', state) ? (
          <Row label={W.rows.browserBar} note={why('browserBar')}>
            <Segmented label={W.rows.browserBar} disabled={why('browserBar') !== undefined} items={[['top', W.values.top], ['bottom', W.values.bottom]]} current={state.browserBar} pick={set(G_BAR)} />
          </Row>
        ) : null}
      {off ? null : (
        <>
          <Row label={W.rows.frame}>
            <Segmented
              label={W.rows.frame}
              items={[['off', W.values.off], ['on', W.values.on], ['keyboard', W.values.keyboard]]}
              current={state.kind === 'desktop' && frameNow === 'keyboard' ? 'on' : frameNow}
              off={state.kind === 'desktop' ? ['keyboard'] : []}
              pick={set(G_FRAME)}
            />
          </Row>
          {/* A frame is a physical device, always one screen: Length is only there with the frame off. */}
          {state.frame ? null : (
            <Row label={W.rows.length}>
              <Segmented label={W.rows.length} items={[['cropped', W.values.cropped], ['full', W.values.full]]} current={state.fullLength ? 'full' : 'cropped'} pick={set(G_LENGTH)} />
            </Row>
          )}
        </>
      )}
    </Section>
  );
};
