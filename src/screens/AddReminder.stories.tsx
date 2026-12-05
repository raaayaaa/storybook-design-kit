import type { Meta, StoryObj } from '@storybook/react-vite';
import { AddReminder } from './AddReminder';

const meta = {
  title: 'Journeys/Reminders/Add reminder',
  // a screen has no Docs page: its stories are the states
  tags: ['!autodocs'],
  component: AddReminder,
  parameters: { layout: 'fullscreen', route: '/reminders/new' },
} satisfies Meta<typeof AddReminder>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Filled: Story = { args: { what: 'Flea treatment', when: '2026-11-20', repeat: 'Every month' } };
export const MissingField: Story = {
  args: { what: '', when: '2026-11-20', errors: { what: 'Add what the reminder is for' } },
};
