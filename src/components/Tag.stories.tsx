import type { Meta, StoryObj } from '@storybook/react-vite';
import { Tag } from './Tag';

const meta = {
  title: 'Components/Tag',
  component: Tag,
  args: { label: 'Loves fetch', tone: 'brand' },
  argTypes: { tone: { control: 'inline-radio', options: ['neutral', 'brand', 'accent', 'success', 'warning'] } },
} satisfies Meta<typeof Tag>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Brand: Story = {};
export const Neutral: Story = { args: { tone: 'neutral', label: 'Shy with cats' } };
export const Accent: Story = { args: { tone: 'accent', label: 'Good swimmer' } };
export const Success: Story = { args: { tone: 'success', label: 'Vaccinated' } };
export const Warning: Story = { args: { tone: 'warning', label: 'Due soon' } };
