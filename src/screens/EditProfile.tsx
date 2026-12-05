import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Sheet } from '../components/Sheet';
import { Header } from '../components/Header';
import { ScreenLayout } from './ScreenLayout';
import './Form.css';

export interface EditProfileProps {
  name?: string;
  breed?: string;
  weight?: string;
  /** Opens with the unsaved-changes question showing (used in stories). */
  confirmDiscard?: boolean;
}

export function EditProfile({ name = 'Buddy', breed = 'Labrador', weight = '30', confirmDiscard = false }: EditProfileProps) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name, breed, weight });
  const [asking, setAsking] = useState(confirmDiscard);
  const dirty = form.name !== name || form.breed !== breed || form.weight !== weight;
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));
  return (
    <ScreenLayout
      header={<Header title="Edit profile" backTo="/profile" />}
      overlay={
        asking && (
          <Sheet title="Leave without saving?" body="Your changes to the profile will be lost.">
            <Button label="Keep editing" size="lg" fullWidth onClick={() => setAsking(false)} />
            <Button label="Discard changes" variant="secondary" size="lg" fullWidth to="/profile" />
          </Sheet>
        )
      }
    >
      <form
        className="pp-form"
        onSubmit={(e) => {
          e.preventDefault();
          navigate('/profile');
        }}
      >
        <label className="pp-field">
          Name
          <input type="text" value={form.name} onChange={set('name')} />
        </label>
        <label className="pp-field">
          Breed
          <input type="text" value={form.breed} onChange={set('breed')} />
        </label>
        <label className="pp-field">
          Weight (kg)
          <input type="text" inputMode="decimal" value={form.weight} onChange={set('weight')} />
        </label>
        <div className="pp-form__actions">
          <Button label="Save" size="lg" fullWidth onClick={() => navigate('/profile')} />
          <Button
            label="Cancel"
            variant="secondary"
            size="lg"
            fullWidth
            {...(dirty ? { onClick: () => setAsking(true) } : { to: '/profile' })}
          />
        </div>
      </form>
    </ScreenLayout>
  );
}
