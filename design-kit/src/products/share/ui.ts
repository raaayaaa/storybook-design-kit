// The ONLY file that imports from `storybook/internal/components` (the button and popover
// Storybook's own toolbar uses). If that path changes in a later Storybook, this is the one place to fix.
export { Button, PopoverProvider } from 'storybook/internal/components';

// Storybook's event that carries the start settings (`initialGlobals`). Its name is internal, so it lives here.
export const GLOBALS_UPDATED = 'globalsUpdated';
