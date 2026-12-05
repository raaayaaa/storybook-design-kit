/** @jsxRuntime classic */
// Click-through, manager side: the toolbar button (hidden on maps), the Back chip over the canvas, and each screen's lines
// for the preview, from the journey model the server reads from the code (asked for here when no map was opened yet).
import React from 'react';
import { addons, useGlobals, useStorybookApi, type API } from 'storybook/manager-api';
import { KIT } from '../../../kit-ui/colours';
import { KIT_ICONS } from '../../../kit-ui/icons';
import { addKitTool, PLACE, ToolbarButton, ToolbarIcon } from '../../../kit-ui/toolbar';
import { indexOf } from '../map/index-entries';
import { clickData, type ModelLike } from './match';
import { loadPublished, PUBLISHED } from '../map/published';
import { EVT_CLICK_ASK, EVT_CLICK_DATA, EVT_CLICK_TRAIL, EVT_MODEL, EVT_REQUEST, G_CLICK, type ScanResult } from '../shared';
import { CORNER, SPACE, TEXT } from '../../../kit-ui/sizes';
import { HOST_FONT } from '../../../kit-ui/theme';

const ID = `${__KIT_NAME__}/click-through`;
const C = KIT.click;

const Button = () => {
  const api = useStorybookApi();
  const [globals, updateGlobals] = useGlobals();
  if (api.getCurrentStoryData()?.tags?.includes('kind:map')) return null;
  const on = globals[G_CLICK] === 'on';
  return (
    <ToolbarButton label="Click-through" pressed={on} onClick={() => updateGlobals({ [G_CLICK]: on ? 'off' : 'on' })}>
      <ToolbarIcon paths={KIT_ICONS.pointer} />
    </ToolbarButton>
  );
};

// "‹ Back": top left of the canvas, outside the screen, clear of the app's own bars; one screen back each press
const backChip = (api: API) => {
  let chip: HTMLButtonElement | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  const place = () => {
    const box = document.getElementById('storybook-preview-wrapper')?.getBoundingClientRect();
    if (!chip || !box) return;
    chip.style.left = `${Math.round(box.left + 12)}px`;
    chip.style.top = `${Math.round(box.top + 12)}px`;
  };
  api.on(EVT_CLICK_TRAIL, (n: number) => {
    if (!n) {
      clearInterval(timer);
      timer = undefined;
      chip?.remove();
      chip = null;
      return;
    }
    if (!chip) {
      chip = document.createElement('button');
      chip.type = 'button';
      chip.textContent = '‹ Back';
      chip.setAttribute('aria-label', 'Back to the previous screen');
      chip.style.cssText = `position:fixed;z-index:20;padding:${SPACE.tiny}px ${SPACE.card}px;border-radius:${CORNER.pill}px;border:1px solid ${C.chipLine};background:${C.chipBg};color:${C.chipInk};font:${TEXT.body}px/18px ${HOST_FONT};cursor:pointer`;
      chip.addEventListener('click', () => window.history.back());
      document.body.append(chip);
    }
    place();
    // the canvas moves when the panel or the sidebar does
    timer ??= setInterval(place, 400);
  });
};

// the lines of one screen: from the last model the server sent; none yet, the code is read first
const lines = (api: API) => {
  let model: ModelLike | undefined;
  const waiting = new Set<string>();
  const send = (story: string) => model && api.emit(EVT_CLICK_DATA, clickData(model, story));
  api.on(EVT_MODEL, (r: ScanResult) => {
    if (!r?.ok) return;
    model = r.model as unknown as ModelLike;
    for (const s of waiting) send(s);
    waiting.clear();
  });
  api.on(EVT_CLICK_ASK, async (story: string) => {
    if (model) return send(story);
    waiting.add(story);
    // a published Storybook: the map saved while it was built
    if (PUBLISHED) {
      const p = await loadPublished();
      if (p?.result.ok) model = p.result.model as unknown as ModelLike;
      for (const s of waiting) send(s);
      waiting.clear();
      return;
    }
    try {
      const index = (await (await fetch('index.json')).json()) as { entries?: Record<string, unknown> };
      api.emit(EVT_REQUEST, { index: indexOf(index.entries) });
    } catch {
      // no index: no lines, taps do what the app does
    }
  });
};

addons.register(ID, (api) => {
  backChip(api);
  lines(api);
  addKitTool(`${ID}/button`, { title: 'Click-through', cluster: 'try', place: PLACE.clickThrough, render: () => <Button /> });
});
