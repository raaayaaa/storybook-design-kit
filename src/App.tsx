import { Navigate, Route, Routes } from 'react-router-dom';
import { Home } from './screens/Home';
import { Profile } from './screens/Profile';
import { Reminders } from './screens/Reminders';
import { AddReminder } from './screens/AddReminder';
import { EditProfile } from './screens/EditProfile';
import { ReminderDetail } from './screens/ReminderDetail';
import { WalkHistory } from './screens/WalkHistory';
import { Walk } from './screens/Walk';
import { WalkSummary } from './screens/WalkSummary';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/walk" element={<Walk />} />
      <Route path="/walk/summary" element={<WalkSummary />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/reminders" element={<Reminders />} />
      <Route path="/walk/history" element={<WalkHistory />} />
      <Route path="/profile/edit" element={<EditProfile />} />
      <Route path="/reminders/new" element={<AddReminder />} />
      <Route path="/reminders/:id" element={<ReminderDetail />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
