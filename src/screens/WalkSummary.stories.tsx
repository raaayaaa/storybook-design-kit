import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { WalkSummary } from './WalkSummary';

const meta = {
  title: 'Journeys/Walk/Walk summary',
  // a screen has no Docs page: its stories are the states
  tags: ['!autodocs'],
  component: WalkSummary,
  args: { minutes: 32, distanceKm: 2.4, steps: 3120, goalMinutes: 45, onShare: fn() },
  parameters: { layout: 'fullscreen', route: '/walk/summary' },
} satisfies Meta<typeof WalkSummary>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
