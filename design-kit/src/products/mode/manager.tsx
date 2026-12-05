/** @jsxRuntime classic */
// Mode, manager side: a "Mode" card in the Design kit tab. Theme and Contrast: the app's own when it has them, else a rough look
// from its own colours (the preview says which, after each render).
import React, { useState } from 'react';
import { addons, useChannel, useGlobals } from 'storybook/manager-api';
import { Row, Section, Segmented, SelectBox } from '../../kit-ui/panel';
import { addToTab } from '../../kit-ui/tabs';
import { EVT_HOST, G_CONTRAST, G_THEME, type HostInfo } from './shared';

const ADDON_ID = `${__KIT_NAME__}/mode`;
const THEMES = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['dim', 'Dark dimmed']
] as const;
const CONTRASTS = [
  ['normal', 'Normal'],
  ['high', 'High']
] as const;
const FROM_APP = 'From the app';
// no dark or high contrast of the app's own: the kit makes one from its colours
const FROM_KIT = 'Made by the kit, not in the app';

const Card = () => {
  const [globals, updateGlobals] = useGlobals();
  const [info, setInfo] = useState<HostInfo>({ host: null, rough: true });
  useChannel({ [EVT_HOST]: (d: HostInfo) => setInfo(d) });
  const { host, rough, system } = info;
  const ownGlobal = host?.via === 'global' ? host : null;
  const picked = String(globals[G_THEME] ?? 'app');
  const theme = ownGlobal ? (globals[ownGlobal.global] === ownGlobal.values.dark ? 'dark' : 'light') : picked !== 'app' ? picked : info.dark ? 'dark' : 'light';
  const ownContrast = ownGlobal?.contrast;
  const contrast = ownContrast ? (globals[ownContrast.global] === ownContrast.values.high ? 'high' : 'normal') : String(globals[G_CONTRAST] ?? 'normal');
  // with the app's own dark, a rough high contrast would fight it: only on its light
  const contrastOff = !ownContrast && ((host !== null && theme === 'dark') || (!host && !rough));
  const pickTheme = (v: string) => {
    if (ownGlobal) updateGlobals({ [ownGlobal.global]: v === 'dark' ? ownGlobal.values.dark : ownGlobal.values.light, ...(v === 'dark' && !ownContrast ? { [G_CONTRAST]: 'normal' } : {}) });
    else updateGlobals({ [G_THEME]: v, ...(host && v === 'dark' ? { [G_CONTRAST]: 'normal' } : {}) });
  };
  const pickContrast = (v: string) => {
    if (ownContrast) updateGlobals({ [ownContrast.global]: ownContrast.values[v === 'high' ? 'high' : 'normal'] });
    else updateGlobals({ [G_CONTRAST]: v });
  };
  return (
    <Section title="Mode" icon="contrast">
      {system ? (
        <Row label="Design system" hint={FROM_APP} labelFor="kit-mode-system">
          <SelectBox
            id="kit-mode-system"
            label="Design system"
            items={system.options.map((o) => [o.value, o.title] as const)}
            current={String(globals[system.global] ?? system.options[0]?.value ?? '')}
            pick={(v) => updateGlobals({ [system.global]: v })}
          />
        </Row>
      ) : null}
      <Row label="Theme" hint={host ? FROM_APP : rough ? FROM_KIT : undefined} note={!host && !rough ? 'No colours to swap on this screen' : undefined}>
        <Segmented label="Theme" items={host ? THEMES.slice(0, 2) : THEMES} current={theme} pick={pickTheme} disabled={!host && !rough} />
      </Row>
      <Row label="Contrast" hint={ownContrast ? FROM_APP : contrastOff ? undefined : FROM_KIT} note={host && !ownContrast && theme === 'dark' ? "Works on the app's light theme" : undefined}>
        <Segmented label="Contrast" items={CONTRASTS} current={contrast} pick={pickContrast} disabled={contrastOff} />
      </Row>
    </Section>
  );
};

addons.register(ADDON_ID, () => {
  addToTab('kit', { id: 'mode', order: 20, render: () => <Card /> });
});
