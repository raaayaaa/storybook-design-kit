import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { Header } from '../components/Header';
import type { IconName } from '../components/Icon';
import { Notice } from '../components/Notice';
import { ListRow } from '../components/ListRow';
import { Tag, type TagProps } from '../components/Tag';
import { ScreenLayout } from './ScreenLayout';

export interface Reminder {
  id: string;
  icon: IconName;
  title: string;
  when: string;
  badge?: string;
  badgeTone?: TagProps['tone'];
}

export const sampleReminders: Reminder[] = [
  { id: 'vet', icon: 'vet', title: 'Vet visit', when: 'Tue 24 Nov, 10:30 am', badge: 'In 7 days', badgeTone: 'brand' },
  { id: 'flea', icon: 'shield', title: 'Flea treatment', when: 'Fri 20 Nov', badge: 'In 3 days', badgeTone: 'warning' },
  { id: 'groom', icon: 'scissors', title: 'Grooming', when: 'Sat 5 Dec, every 6 weeks', badge: 'Booked', badgeTone: 'success' },
];

export const sampleDone: Reminder[] = [
  { id: 'worm', icon: 'shield', title: 'Worming tablet', when: 'Done Mon 2 Nov' },
  { id: 'nails', icon: 'paw', title: 'Nail trim', when: 'Done Sat 24 Oct' },
];

export interface RemindersProps {
  reminders?: Reminder[];
  done?: Reminder[];
  /** Shows the saved message at the top. */
  saved?: boolean;
}

export function Reminders({ reminders = sampleReminders, done = sampleDone, saved = false }: RemindersProps) {
  return (
    <ScreenLayout
      header={
        <Header
          title="Reminders"
          subtitle={reminders.length ? `${reminders.length} coming up` : undefined}
          trailing={<Button label="Add" icon="plus" variant="secondary" size="sm" to="/reminders/new" />}
        />
      }
    >
      {saved && <Notice title="Reminder saved" body="Flea treatment is on your list." />}
      {reminders.length === 0 ? (
        <EmptyState
          icon="bell"
          title="No reminders yet"
          body="Add a vet visit, a treatment or a grooming day and we will nudge you."
          action={<Button label="Add reminder" icon="plus" to="/reminders/new" />}
        />
      ) : (
        <div className="pp-list">
          {reminders.map((r) => (
            <ListRow
              key={r.id}
              icon={r.icon}
              title={r.title}
              subtitle={r.when}
              to={`/reminders/${r.id}`}
              trailing={r.badge ? <Tag label={r.badge} tone={r.badgeTone} /> : undefined}
            />
          ))}
        </div>
      )}
      {reminders.length > 0 && done.length > 0 && (
        <>
          <h2 className="pp-section-title">Earlier</h2>
          <div className="pp-list">
            {done.map((r) => (
              <ListRow key={r.id} icon={r.icon} iconTone="accent" title={r.title} subtitle={r.when} to={`/reminders/${r.id}`} />
            ))}
          </div>
        </>
      )}
    </ScreenLayout>
  );
}
