import type { Meta, StoryObj } from '@storybook/react-vite';
import { DesignKit as DesignKitPage } from './DesignKit';

const meta = {
  title: 'Design kit',
  component: DesignKitPage,
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
  // a page, not a phone screen: full width
  globals: { screenSize: 'off' },
} satisfies Meta<typeof DesignKitPage>;
export default meta;
type Story = StoryObj<typeof meta>;

// the same name as the page, so the side menu shows one entry, not a folder
export const DesignKit: Story = { name: 'Design kit' };
