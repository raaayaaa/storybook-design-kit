// The ONLY file of this product that imports from Storybook's internal paths: the events that say the globals are set or changed
// (its toolbar button comes from the kit's own kit-ui/toolbar). If these paths change in a later Storybook, this is the one place to fix.
export { GLOBALS_UPDATED, SET_GLOBALS } from 'storybook/internal/core-events';
