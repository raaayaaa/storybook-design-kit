import type { Meta, StoryObj } from '@storybook/react-vite';
import { Reminders, sampleDone, sampleReminders } from './Reminders';

const meta = {
  title: 'Journeys/Reminders/Reminders',
  // a screen has no Docs page: its stories are the states
  tags: ['!autodocs'],
  component: Reminders,
  args: { reminders: sampleReminders, done: sampleDone },
  parameters: { layout: 'fullscreen', route: '/reminders' },
} satisfies Meta<typeof Reminders>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Saved: Story = { args: { saved: true } };
export const Empty: Story = { args: { reminders: [], done: [] } };
