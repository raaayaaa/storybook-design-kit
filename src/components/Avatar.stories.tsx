import type { Meta, StoryObj } from '@storybook/react-vite';
import { Avatar } from './Avatar';
import { DOG_PHOTO } from '../dogPhoto';

const meta = {
  title: 'Components/Avatar',
  component: Avatar,
  args: { name: 'Buddy', size: 'md' },
  argTypes: { size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] } },
} satisfies Meta<typeof Avatar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Image: Story = { args: { src: DOG_PHOTO, size: 'lg' } };
export const Initials: Story = { args: { name: 'Buddy Bean' } };
export const Small: Story = { args: { src: DOG_PHOTO, size: 'sm' } };
