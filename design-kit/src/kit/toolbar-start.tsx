/** @jsxRuntime classic */
// The start of the kit's group in the toolbar: a thin divider before the kit's buttons. Loaded once by preset.js, before the
// products. The kit's buttons never fold into a menu: when the bar is short of room, Storybook's own bar scrolls.
import React from 'react';
import { addons, types, type API } from 'storybook/manager-api';
import { GLOBALS_UPDATED } from 'storybook/internal/core-events';
import { changedSince, onReload } from '../kit-ui/reload';
import { ToolbarItem } from '../kit-ui/toolbar';

const ID = `${__KIT_NAME__}/toolbar-start`;
// Reload story starts fresh: every setting (size, orientation, mode, language) goes back to how Storybook started
const resetOnReload = (api: API) => {
  let settings: { initialGlobals?: Record<string, unknown>; userGlobals?: Record<string, unknown> } = {};
  api.on(GLOBALS_UPDATED, (e: typeof settings) => {
    settings = e ?? {};
  });
  onReload(api, () => {
    const { initialGlobals, userGlobals } = settings;
    const back = initialGlobals && userGlobals ? changedSince(initialGlobals, userGlobals) : {};
    if (Object.keys(back).length) api.updateGlobals(back);
  });
};

addons.register(ID, (api) => {
  resetOnReload(api);
  addons.add(ID, {
    type: types.TOOL,
    title: 'Design kit',
    // On docs too: Review mode's button is there as well.
    match: ({ viewMode }: { viewMode?: string }) => viewMode === 'story' || viewMode === 'docs',
    render: () => (
      <ToolbarItem cluster="start">
        <span aria-hidden="true" />
      </ToolbarItem>
    )
  });
});

export {};
