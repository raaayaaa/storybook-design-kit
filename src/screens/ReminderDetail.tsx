import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { Header } from '../components/Header';
import { Tag } from '../components/Tag';
import { sampleDone, sampleReminders } from './Reminders';
import { ScreenLayout } from './ScreenLayout';
import './Form.css';

const notes: Record<string, string> = {
  vet: 'Yearly check-up and booster. Bring the vaccination card.',
  flea: 'Monthly spot-on treatment. Keep Buddy dry for 24 hours after.',
  groom: 'Bath, trim and nails. Drop off at 9 am.',
  worm: 'Ate it in her food, no fuss.',
  nails: 'Quick trim at the groomer.',
};

export interface ReminderDetailProps {
  /** Overrides the id from the route (used in stories). */
  id?: string;
  done?: boolean;
}

export function ReminderDetail({ id, done = false }: ReminderDetailProps) {
  const params = useParams();
  const reminderId = id ?? params.id;
  const earlier = sampleDone.find((r) => r.id === reminderId);
  const reminder = sampleReminders.find((r) => r.id === reminderId) ?? earlier;
  const [marked, setMarked] = useState(done || Boolean(earlier));

  if (!reminder) {
    return (
      <ScreenLayout header={<Header title="Reminder" backTo="/reminders" />}>
        <EmptyState
          icon="bell"
          title="Reminder not found"
          body="It may have been removed."
          action={<Button label="Back to Reminders" to="/reminders" />}
        />
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout header={<Header title={reminder.title} backTo="/reminders" />}>
      <Card
        eyebrow="When"
        title={reminder.when}
        trailing={
          marked ? <Tag label="Done" tone="success" /> : reminder.badge ? <Tag label={reminder.badge} tone={reminder.badgeTone} /> : undefined
        }
      />
      <Card eyebrow="Notes" tone="tint">
        <p>{notes[reminder.id] ?? 'No notes yet.'}</p>
      </Card>
      <div className="pp-form__actions">
        {!marked && <Button label="Mark as done" icon="shield" size="lg" fullWidth onClick={() => setMarked(true)} />}
        <Button label="Back to Reminders" variant="secondary" size="lg" fullWidth to="/reminders" />
      </div>
    </ScreenLayout>
  );
}
