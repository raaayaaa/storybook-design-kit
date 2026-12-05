/** @jsxRuntime classic */
// Review mode, manager side: a toolbar switch "Hide work in progress". Off by default for each person; the choice is kept in browser storage.
// On: the sidebar leaves out stories tagged as work in progress (filter.ts) and the preview covers one opened directly (preview.ts).
import React from 'react';
import { addons, useGlobals } from 'storybook/manager-api';
import { KIT_ICONS } from '../../kit-ui/icons';
import { addKitTool, PLACE, ToolbarButton, ToolbarIcon } from '../../kit-ui/toolbar';
import { setSidebarFilter } from './filter.ts';
import { isWip } from './options.ts';
import { GLOBAL_KEY, pageConfig } from './settings.ts';
import { GLOBALS_UPDATED, SET_GLOBALS } from './ui.ts';
import { choiceAtStart, saveChoice, savedChoice } from './choice.ts';

const ADDON_ID = `${__KIT_NAME__}/review-mode`;

const applyFilter = (api: unknown, on: boolean) => {
  const config = pageConfig();
  return setSidebarFilter(api, ADDON_ID, (item) => !on || !isWip(item.tags, config));
};

const Switch = () => {
  const [globals, updateGlobals] = useGlobals();
  const on = globals[GLOBAL_KEY] === 'on';
  const toggle = () => {
    const next = on ? 'off' : 'on';
    saveChoice(next);
    updateGlobals({ [GLOBAL_KEY]: next });
  };
  return (
    <ToolbarButton label="Hide work in progress" pressed={on} onClick={toggle}>
      <ToolbarIcon paths={KIT_ICONS.construction} />
    </ToolbarButton>
  );
};

addons.register(ADDON_ID, (api) => {
  // The sidebar follows the global, whoever set it: the button, the saved choice (the preview starts with it), or a link that has it.
  // Until the global is known, the saved choice is used, so a saved "on" does not flash the work in progress stories.
  const follow = (payload?: { globals?: Record<string, unknown> }) => {
    const value = (payload?.globals ?? api.getGlobals())?.[GLOBAL_KEY] ?? savedChoice();
    void applyFilter(api, value === 'on');
  };
  // Once, when the preview has announced its start settings: a saved "on" becomes the person's own change.
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    const choice = choiceAtStart(api.getUserGlobals(), GLOBAL_KEY, savedChoice());
    if (choice) api.updateGlobals({ [GLOBAL_KEY]: choice });
  };
  follow();
  api.on(SET_GLOBALS, (payload?: { globals?: Record<string, unknown> }) => {
    follow(payload);
    start();
  });
  api.on(GLOBALS_UPDATED, follow);
  addKitTool(`${ADDON_ID}/switch`, {
    title: 'Hide work in progress',
    cluster: 'check',
    place: PLACE.hideWip,
    match: ({ viewMode }: { viewMode?: string }) => viewMode === 'story' || viewMode === 'docs',
    render: () => <Switch />
  });
});

// Makes the file a module for the bundler, so the entry is not wrapped.
export {};
