import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';
import { Sheet } from './Sheet';

const meta = {
  title: 'Components/Sheet',
  component: Sheet,
  args: { title: 'Leave without saving?', body: 'Your changes will be lost.' },
  decorators: [
    (Story) => (
      <div style={{ position: 'relative', width: 390, height: 360, overflow: 'hidden' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Sheet>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: (
      <>
        <Button label="Keep editing" size="lg" fullWidth />
        <Button label="Discard changes" variant="secondary" size="lg" fullWidth />
      </>
    ),
  },
};
