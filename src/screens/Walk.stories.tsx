import type { Meta, StoryObj } from '@storybook/react-vite';
import { Walk } from './Walk';

const meta = {
  title: 'Journeys/Walk/Walk',
  // a screen has no Docs page: its stories are the states
  tags: ['!autodocs'],
  component: Walk,
  args: { initialSeconds: 754, running: true, distanceKm: 1.2, steps: 1640 },
  parameters: { layout: 'fullscreen', route: '/walk' },
} satisfies Meta<typeof Walk>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Walking: Story = {};
export const Paused: Story = { args: { running: false } };
export const GpsLost: Story = { args: { signal: 'lost' } };
export const JustStarted: Story = { args: { initialSeconds: 0, distanceKm: 0, steps: 0 } };
export const LongWalk: Story = { args: { initialSeconds: 3720, distanceKm: 5.1, steps: 6900 } };
