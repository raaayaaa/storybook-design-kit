/** @jsxRuntime classic */
// Layout guides, manager side: a toolbar button. Greyed out when the open screen has no margins or content column in its CSS.
import React, { useState } from 'react';
import { addons, useChannel, useGlobals } from 'storybook/manager-api';
import { KIT_ICONS } from '../../kit-ui/icons';
import { addKitTool, PLACE, ToolbarButton, ToolbarIcon } from '../../kit-ui/toolbar';
import { EVT_FOUND, GLOBAL_KEY } from './shared';

const ADDON_ID = `${__KIT_NAME__}/layout-guides`;

const Button = () => {
  const [globals, updateGlobals] = useGlobals();
  const [found, setFound] = useState(true);
  useChannel({ [EVT_FOUND]: (d: { found?: boolean }) => setFound(Boolean(d?.found)) });
  const on = globals[GLOBAL_KEY] === 'on';
  return (
    <ToolbarButton label="Layout guides" pressed={on && found} disabled={!found} onClick={() => updateGlobals({ [GLOBAL_KEY]: on ? 'off' : 'on' })}>
      <ToolbarIcon paths={KIT_ICONS.frame} />
    </ToolbarButton>
  );
};

addons.register(ADDON_ID, () => {
  addKitTool(`${ADDON_ID}/button`, { title: 'Layout guides', cluster: 'check', place: PLACE.layoutGuides, render: () => <Button /> });
});
