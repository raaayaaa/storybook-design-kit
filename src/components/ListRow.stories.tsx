import type { Meta, StoryObj } from '@storybook/react-vite';
import { ListRow } from './ListRow';
import { Tag } from './Tag';

const meta = {
  title: 'Components/ListRow',
  component: ListRow,
  args: { icon: 'vet', title: 'Vet visit', subtitle: 'Tue 24 Nov, 10:30 am' },
  argTypes: {
    icon: { control: 'select', options: [undefined, 'vet', 'shield', 'scissors', 'bowl', 'walk', 'paw'] },
    iconTone: { control: 'inline-radio', options: ['brand', 'accent'] },
  },
  decorators: [(Story) => <div style={{ maxWidth: 358, borderRadius: 14, overflow: 'hidden' }}><Story /></div>],
} satisfies Meta<typeof ListRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithTrailing: Story = { args: { trailing: <Tag label="In 7 days" tone="warning" /> } };
export const AsLink: Story = { args: { to: '/reminders', icon: 'scissors', title: 'Grooming', subtitle: 'Every 6 weeks' } };
export const TitleOnly: Story = { args: { icon: undefined, subtitle: undefined, title: 'Weight' , trailing: '12.4 kg' } };
