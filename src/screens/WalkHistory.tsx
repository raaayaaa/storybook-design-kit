import { EmptyState } from '../components/EmptyState';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { ListRow } from '../components/ListRow';
import { Tag } from '../components/Tag';
import { ScreenLayout } from './ScreenLayout';

export interface PastWalk {
  id: string;
  when: string;
  detail: string;
  goalMet?: boolean;
}

const sampleWalks: PastWalk[] = [
  { id: 'w1', when: 'Today, 8:10 am', detail: '32 min, 2.4 km', goalMet: true },
  { id: 'w2', when: 'Yesterday, 6:45 pm', detail: '28 min, 2.0 km' },
  { id: 'w3', when: 'Sun 15 Nov', detail: '51 min, 3.9 km', goalMet: true },
  { id: 'w4', when: 'Sat 14 Nov', detail: '45 min, 3.3 km', goalMet: true },
  { id: 'w5', when: 'Fri 13 Nov', detail: '19 min, 1.4 km' },
];

export interface WalkHistoryProps {
  walks?: PastWalk[];
}

export function WalkHistory({ walks = sampleWalks }: WalkHistoryProps) {
  return (
    <ScreenLayout header={<Header title="Walk history" subtitle={walks.length ? `${walks.length} recent walks` : undefined} backTo="/walk/summary" />}>
      {walks.length === 0 ? (
        <EmptyState
          icon="walk"
          title="No walks yet"
          body="Your finished walks will show up here."
          action={<Button label="Start a walk" to="/walk" />}
        />
      ) : (
        <div className="pp-list">
          {walks.map((w) => (
            <ListRow
              key={w.id}
              icon="walk"
              iconTone="accent"
              title={w.when}
              subtitle={w.detail}
              trailing={w.goalMet ? <Tag label="Goal met" tone="success" /> : undefined}
            />
          ))}
        </div>
      )}
    </ScreenLayout>
  );
}
