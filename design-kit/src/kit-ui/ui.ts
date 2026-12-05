// The ONLY file of the shared UI layer that imports Storybook's internal and theming paths:
// the panel wrapper Storybook's own tabs use, its tooltip, and the theme the colours are read from.
// If these paths change in a later Storybook, this is the one place to fix.
export { AddonPanel, Badge, Popover, PopoverProvider, TooltipNote, TooltipProvider } from 'storybook/internal/components';
// @ts-expect-error Storybook 11 lists it under storybook/theming/emotion, a path 10 doesn't have; this one works on both
export { useTheme } from 'storybook/theming';

