/** @jsxRuntime classic */
// The kit's icon button: an icon with its name in the tooltip. Where it sits (the edit band, a map) sets its size and colour.
import React from 'react';
import { KitIcon, type KitIconName } from './icons';
import { Tip } from './tip';

/** `name`: what a screen reader says, when it's more than the tooltip. */
export const IconButton = ({ icon, tip, name = tip, keys, disabled, onClick }: { icon: KitIconName; tip: string; name?: string; keys?: string; disabled?: boolean; onClick: () => void }) => (
  <Tip text={tip}>
    <button type="button" className="icon" aria-label={name} aria-keyshortcuts={keys} disabled={disabled} onClick={onClick}>
      <KitIcon name={icon} />
    </button>
  </Tip>
);
