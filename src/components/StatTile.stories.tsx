import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatTile } from './StatTile';

const meta = {
  title: 'Components/StatTile',
  component: StatTile,
  args: { value: '2.4', unit: 'km', label: 'Distance', tone: 'plain' },
  argTypes: { tone: { control: 'inline-radio', options: ['plain', 'tint'] } },
  decorators: [(Story) => <div style={{ width: 170 }}><Story /></div>],
} satisfies Meta<typeof StatTile>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Tint: Story = { args: { tone: 'tint', value: 3120, unit: undefined, label: 'Steps' } };
