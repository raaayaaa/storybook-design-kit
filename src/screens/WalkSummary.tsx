import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Header } from '../components/Header';
import { ProgressRing } from '../components/ProgressRing';
import { StatTile } from '../components/StatTile';
import { ScreenLayout } from './ScreenLayout';
import './WalkSummary.css';

export interface WalkSummaryProps {
  minutes?: number;
  distanceKm?: number;
  steps?: number;
  goalMinutes?: number;
  onShare?: () => void;
}

export function WalkSummary({
  minutes = 32,
  distanceKm = 2.4,
  steps = 3120,
  goalMinutes = 45,
  onShare,
}: WalkSummaryProps) {
  const pace = distanceKm > 0 ? Math.round(minutes / distanceKm) : 0;
  return (
    <ScreenLayout header={<Header title="Walk summary" backTo="/walk" />}>
      <div className="summary-hero">
        <ProgressRing value={100} tone="accent" size={112} thickness={10} centerText="Done" />
        <h2 className="summary-hero__title">Nice walk, Buddy!</h2>
        <p className="pp-muted">Today's {goalMinutes} min goal is done.</p>
      </div>

      <div className="pp-grid-2">
        <StatTile value={minutes} unit="min" label="Time" />
        <StatTile value={distanceKm.toFixed(1)} unit="km" label="Distance" />
        <StatTile value={steps.toLocaleString('en-US')} label="Steps" />
        <StatTile value={pace} unit="min/km" label="Pace" />
      </div>

      <Card tone="accent" eyebrow="Best bit" title="Three new sniff spots">
        <p className="pp-muted">Buddy stopped by the big oak twice.</p>
      </Card>

      <Button label="See all walks" variant="ghost" fullWidth to="/walk/history" />

      <div className="summary-actions">
        <Button label="Share" icon="share" variant="secondary" size="lg" fullWidth onClick={onShare} />
        <Button label="Back home" size="lg" fullWidth to="/" />
      </div>
    </ScreenLayout>
  );
}
