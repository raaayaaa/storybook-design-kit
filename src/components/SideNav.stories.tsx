import type { Meta, StoryObj } from '@storybook/react-vite';
import { SideNav } from './SideNav';

const meta = {
  title: 'Components/SideNav',
  component: SideNav,
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <div style={{ height: 420, display: 'flex' }}><Story /></div>],
} satisfies Meta<typeof SideNav>;
export default meta;
type Story = StoryObj<typeof meta>;

export const HomeActive: Story = { parameters: { route: '/' } };
export const RemindersActive: Story = { parameters: { route: '/reminders' } };
