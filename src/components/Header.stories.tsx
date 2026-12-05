import type { Meta, StoryObj } from '@storybook/react-vite';
import { Header } from './Header';
import { Avatar } from './Avatar';
import { DOG_PHOTO } from '../dogPhoto';

const meta = {
  title: 'Components/Header',
  component: Header,
  args: { title: 'Good morning, Buddy', subtitle: 'Tuesday 17 November' },
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <div style={{ maxWidth: 390 }}><Story /></div>],
} satisfies Meta<typeof Header>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithAvatar: Story = { args: { trailing: <Avatar name="Buddy" src={DOG_PHOTO} /> } };
export const WithBack: Story = { args: { title: 'Walk summary', subtitle: undefined, backTo: '/' } };
