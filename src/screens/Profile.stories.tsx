import type { Meta, StoryObj } from '@storybook/react-vite';
import { Profile } from './Profile';
import { DOG_PHOTO } from '../dogPhoto';

const meta = {
  title: 'Journeys/Profile/Profile',
  // a screen has no Docs page: its stories are the states
  tags: ['!autodocs'],
  component: Profile,
  args: {
    name: 'Buddy',
    breed: 'Labrador',
    age: '4',
    weight: '30',
    photo: DOG_PHOTO,
    tags: ['Loves fetch', 'Good swimmer', 'Vaccinated', 'Shy with cats'],
  },
  parameters: { layout: 'fullscreen', route: '/profile' },
} satisfies Meta<typeof Profile>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Updated: Story = { args: { updated: true, weight: '30.5' } };
