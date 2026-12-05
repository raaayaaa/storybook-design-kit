import type { Meta, StoryObj } from '@storybook/react-vite';
import { ReminderDetail } from './ReminderDetail';

const meta = {
  title: 'Journeys/Reminders/Reminder detail',
  // a screen has no Docs page: its stories are the states
  tags: ['!autodocs'],
  component: ReminderDetail,
  args: { id: 'vet' },
  parameters: { layout: 'fullscreen', route: '/reminders/vet' },
} satisfies Meta<typeof ReminderDetail>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Done: Story = { args: { id: 'worm' }, parameters: { route: '/reminders/worm' } };
