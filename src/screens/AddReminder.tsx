import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { ScreenLayout } from './ScreenLayout';
import './Form.css';

export interface AddReminderProps {
  what?: string;
  when?: string;
  repeat?: string;
  /** Shows these messages when the screen opens (used in stories). */
  errors?: { what?: string; when?: string };
}

export function AddReminder({ what = '', when = '', repeat = 'Never', errors: initialErrors = {} }: AddReminderProps) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ what, when, repeat });
  const [errors, setErrors] = useState(initialErrors);
  const save = () => {
    const next = {
      what: form.what.trim() ? undefined : 'Add what the reminder is for',
      when: form.when ? undefined : 'Pick a date',
    };
    setErrors(next);
    if (!next.what && !next.when) navigate('/reminders');
  };
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));
  return (
    <ScreenLayout header={<Header title="Add reminder" backTo="/reminders" />}>
      <form
        className="pp-form"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label className={`pp-field${errors.what ? ' pp-field--error' : ''}`}>
          What
          <input type="text" value={form.what} onChange={set('what')} placeholder="Vet visit, flea treatment..." aria-invalid={Boolean(errors.what)} />
          {errors.what && <span className="pp-field__error">{errors.what}</span>}
        </label>
        <label className={`pp-field${errors.when ? ' pp-field--error' : ''}`}>
          When
          <input type="date" value={form.when} onChange={set('when')} aria-invalid={Boolean(errors.when)} />
          {errors.when && <span className="pp-field__error">{errors.when}</span>}
        </label>
        <label className="pp-field">
          Repeat
          <select value={form.repeat} onChange={set('repeat')}>
            <option>Never</option>
            <option>Every week</option>
            <option>Every month</option>
            <option>Every 6 weeks</option>
            <option>Every year</option>
          </select>
        </label>
        <div className="pp-form__actions">
          <Button label="Save" size="lg" fullWidth onClick={save} />
          <Button label="Cancel" variant="secondary" size="lg" fullWidth to="/reminders" />
        </div>
      </form>
    </ScreenLayout>
  );
}
