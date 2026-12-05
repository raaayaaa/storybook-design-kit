// The colour picked with Storybook's Background button: the canvas round a screen and a journey map's board follow it.
import { useGlobals, useParameter } from 'storybook/manager-api';
import { KIT } from './colours';
import { panelOn, usePanel, type PanelLook } from './theme';

type Options = Record<string, { value: string } | undefined>;

/** The picked colour; light when none is picked, whatever Storybook's theme is. */
export const useBackground = (): string => {
  const [globals] = useGlobals();
  const options = useParameter<{ options?: Options } | undefined>('backgrounds', undefined)?.options ?? (KIT.backgrounds as Options);
  const picked = globals.backgrounds as string | { value?: string } | undefined;
  return (options[(typeof picked === 'string' ? picked : picked?.value) ?? ''] ?? options.light ?? KIT.backgrounds.light).value;
};

/** The panel look for what is drawn on the canvas. */
export const useCanvasPanel = (): PanelLook => {
  return panelOn(usePanel(), useBackground());
};
