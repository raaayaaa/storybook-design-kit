import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card } from './Card';

const meta = {
  title: 'Components/Card',
  component: Card,
  args: { eyebrow: 'Next meal', title: 'Dinner at 6:00 pm', tone: 'plain' },
  argTypes: { tone: { control: 'inline-radio', options: ['plain', 'tint', 'accent'] } },
  decorators: [(Story) => <div style={{ maxWidth: 358 }}><Story /></div>],
} satisfies Meta<typeof Card>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Plain: Story = { args: { children: <p>1 cup of kibble, half a carrot.</p> } };
export const Tint: Story = {
  args: { tone: 'tint', eyebrow: 'Reminder', title: 'Flea treatment due Friday', children: <p>Last one was 4 weeks ago.</p> },
};
export const Accent: Story = { args: { tone: 'accent', eyebrow: 'Tip', title: 'Hot day ahead', children: <p>Walk before 10 am and bring water.</p> } };
