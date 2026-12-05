import type { Meta, StoryObj } from '@storybook/react-vite';
import { WalkHistory } from './WalkHistory';

const meta = {
  title: 'Journeys/Walk/Walk history',
  // a screen has no Docs page: its stories are the states
  tags: ['!autodocs'],
  component: WalkHistory,
  parameters: { layout: 'fullscreen', route: '/walk/history' },
} satisfies Meta<typeof WalkHistory>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Empty: Story = { tags: ['wip'], args: { walks: [] } };
