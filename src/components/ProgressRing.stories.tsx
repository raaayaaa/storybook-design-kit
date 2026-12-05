import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProgressRing } from './ProgressRing';

const meta = {
  title: 'Components/ProgressRing',
  component: ProgressRing,
  args: { value: 60, label: 'of 45 min', centerText: '27 min', tone: 'brand', size: 132, thickness: 12 },
  argTypes: {
    value: { control: { type: 'range', min: 0, max: 100, step: 1 } },
    tone: { control: 'inline-radio', options: ['brand', 'accent'] },
  },
} satisfies Meta<typeof ProgressRing>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Complete: Story = { args: { value: 100, centerText: '45 min', label: 'Goal met', tone: 'accent' } };
export const Empty: Story = { args: { value: 0, centerText: '0 min' } };
