import type { Meta, StoryObj } from '@storybook/react-vite';
import { TabBar } from './TabBar';

const meta = {
  title: 'Components/TabBar',
  component: TabBar,
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <div style={{ maxWidth: 390 }}><Story /></div>],
} satisfies Meta<typeof TabBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const HomeActive: Story = { parameters: { route: '/' } };
export const WalkActive: Story = { parameters: { route: '/walk' } };
export const RemindersActive: Story = { parameters: { route: '/reminders' } };
