/** @jsxRuntime classic */
// Placeholders for the toolbar buttons and panel cards whose products are switched off: greyed out, "coming soon", in
// their places, so the toolbar and the tabs already read as they will. On only with the kit option `comingSoon: true` (preset.js); off by default, so a project
// never sees a button that does nothing. Each one goes when its product comes (then the product adds the real button).
import React from 'react';
import { KIT_ICONS } from '../kit-ui/icons';
import { addons } from 'storybook/manager-api';
import { Section, type KitIconName } from '../kit-ui/panel';
import { addToTab, type KitTab } from '../kit-ui/tabs';
import { addKitTool, PLACE, ToolbarButton, ToolbarIcon, type ToolbarCluster } from '../kit-ui/toolbar';

const SOON: { id: string; label: string; cluster: ToolbarCluster; place: number; icon: React.ReactNode }[] = [
  { id: 'layout-guides', label: 'Layout guides', cluster: 'check', place: PLACE.layoutGuides, icon: <ToolbarIcon paths={KIT_ICONS.frame} /> },
  { id: 'click-through', label: 'Click-through', cluster: 'try', place: PLACE.clickThrough, icon: <ToolbarIcon paths={KIT_ICONS.pointer} /> },
  { id: 'edit-mode', label: 'Edit mode', cluster: 'right', place: PLACE.editMode, icon: <ToolbarIcon paths={KIT_ICONS.squarePen} /> }
];

// the cards, in order (the built ones take the numbers between: Screen size 10, Edit layout 10).
const SOON_CARDS: { tab: KitTab; title: string; icon: KitIconName; order: number; product?: string }[] = [
  { tab: 'kit', title: 'Mode', icon: 'contrast', order: 20, product: 'mode' },
  { tab: 'kit', title: 'Simulate', icon: 'eye', order: 30, product: 'accessibility' },
  { tab: 'kit', title: 'Highlight on the screen', icon: 'scan', order: 40, product: 'accessibility' },
  { tab: 'kit', title: 'Accessibility issues', icon: 'a11y', order: 50, product: 'accessibility' },
  { tab: 'edit', title: 'Selected element', icon: 'frame', order: 20, product: 'edit' },
  { tab: 'edit', title: 'Notes', icon: 'type', order: 30, product: 'edit' }
];

// a placeholder goes once its product is on (preset.js lists the products that are on)
const PRODUCT_OF: Record<string, string> = { 'layout-guides': 'layoutGuides', 'click-through': 'journey', 'edit-mode': 'edit' };
const on = new Set(((globalThis as { __designKitOn?: string[] }).__designKitOn ?? []).map(String));

const ID = `${__KIT_NAME__}/coming-soon`;
addons.register(ID, () => {
  for (const s of SOON.filter((x) => !on.has(PRODUCT_OF[x.id] ?? ''))) {
    addKitTool(`${ID}/${s.id}`, {
      title: `${s.label} (coming soon)`,
      cluster: s.cluster,
      place: s.place,
      render: () => (
        <ToolbarButton label={`${s.label} (coming soon)`} disabled onClick={() => {}}>
          {s.icon}
        </ToolbarButton>
      )
    });
  }
  for (const c of SOON_CARDS.filter((x) => !on.has(x.product ?? ''))) addToTab(c.tab, { id: `soon-${c.title}`, order: c.order, render: () => <Section title={c.title} icon={c.icon} soon /> });
});

export {};
