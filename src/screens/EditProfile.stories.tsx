import type { Meta, StoryObj } from '@storybook/react-vite';
import { EditProfile } from './EditProfile';

const meta = {
  title: 'Journeys/Profile/Edit profile',
  // a screen has no Docs page: its stories are the states
  tags: ['!autodocs'],
  component: EditProfile,
  parameters: { layout: 'fullscreen', route: '/profile/edit' },
} satisfies Meta<typeof EditProfile>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const UnsavedChanges: Story = { args: { name: 'Buddy the Brave', confirmDiscard: true } };
