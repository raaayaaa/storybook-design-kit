import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Button } from './Button';

const meta = {
  title: 'Components/Button',
  component: Button,
  args: { label: 'Start walk', variant: 'primary', size: 'md', fullWidth: false, onClick: fn() },
  argTypes: {
    variant: { control: 'inline-radio', options: ['primary', 'secondary', 'ghost'] },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    icon: {
      control: 'select',
      options: [undefined, 'walk', 'paw', 'share', 'home', 'plus'],
    },
  },
} satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};
export const Secondary: Story = { args: { variant: 'secondary', label: 'Share' } };
export const Ghost: Story = { args: { variant: 'ghost', label: 'Skip for now' } };
export const WithIcon: Story = { args: { icon: 'walk' } };
export const Small: Story = { args: { size: 'sm', label: 'Edit' } };
export const Large: Story = { args: { size: 'lg', fullWidth: true } };
