import type { Meta, StoryObj } from '@storybook/react-vite';
import { Home } from './Home';

const meta = {
  title: 'Journeys/Home/Home',
  // a screen has no Docs page: its stories are the states
  tags: ['!autodocs'],
  component: Home,
  args: { dogName: 'Buddy', walkedMinutes: 27, goalMinutes: 45 },
  parameters: { layout: 'fullscreen', route: '/' },
} satisfies Meta<typeof Home>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const GoalMet: Story = { args: { walkedMinutes: 45 } };
