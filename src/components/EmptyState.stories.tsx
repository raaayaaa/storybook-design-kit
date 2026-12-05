import type { Meta, StoryObj } from '@storybook/react-vite';
import { EmptyState } from './EmptyState';
import { Button } from './Button';

const meta = {
  title: 'Components/EmptyState',
  component: EmptyState,
  args: {
    icon: 'bell',
    title: 'No reminders yet',
    body: 'Add a vet visit, a treatment or a grooming day and we will nudge you.',
  },
  argTypes: { icon: { control: 'select', options: ['bell', 'paw', 'walk', 'bowl'] } },
  decorators: [(Story) => <div style={{ maxWidth: 390 }}><Story /></div>],
} satisfies Meta<typeof EmptyState>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithAction: Story = { args: { action: <Button label="Add reminder" icon="plus" /> } };
