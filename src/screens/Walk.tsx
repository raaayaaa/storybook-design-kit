import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { StatTile } from '../components/StatTile';
import { ScreenLayout } from './ScreenLayout';
import './Walk.css';

export interface WalkProps {
  /** Seconds already on the clock when the screen opens. */
  initialSeconds?: number;
  running?: boolean;
  distanceKm?: number;
  steps?: number;
  /** 'lost' shows the no-signal notice. */
  signal?: 'ok' | 'lost';
}

function formatTime(total: number) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function Walk({ initialSeconds = 0, running = true, distanceKm = 1.2, steps = 1640, signal = 'ok' }: WalkProps) {
  const navigate = useNavigate();
  const [seconds, setSeconds] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(running);

  useEffect(() => setSeconds(initialSeconds), [initialSeconds]);
  useEffect(() => setIsRunning(running), [running]);
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRunning]);

  return (
    <ScreenLayout header={<Header subtitle="Out with Buddy" title="Walk" backTo="/" />}>
      <div className="walk-map" role="img" aria-label="Map of the walk so far">
        <svg viewBox="0 0 350 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <path d="M0 200 C80 180 120 230 200 210 S320 150 350 170" stroke="var(--pp-color-map-road)" strokeWidth="18" fill="none" />
          <path d="M120 0 C130 80 100 160 140 280" stroke="var(--pp-color-map-road)" strokeWidth="14" fill="none" />
          <ellipse cx="270" cy="70" rx="60" ry="38" fill="var(--pp-color-map-park)" />
          <path
            d="M60 230 C90 200 110 160 140 150 S200 120 230 96 S270 80 280 72"
            stroke="var(--pp-color-brand)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="2 10"
            fill="none"
          />
          <circle cx="60" cy="230" r="7" fill="var(--pp-color-surface)" stroke="var(--pp-color-accent)" strokeWidth="4" />
          <circle cx="280" cy="72" r="11" fill="var(--pp-color-brand)" stroke="var(--pp-color-map-road)" strokeWidth="4" />
        </svg>
        <span className="walk-map__label">
          <Icon name="pin" size={16} /> Maple Park loop
        </span>
      </div>

      {signal === 'lost' && (
        <Notice tone="warning" title="No GPS signal" body="The timer keeps going. The route fills in when the signal is back." />
      )}

      <div className="walk-timer">
        <span className="walk-timer__time" aria-live="off">{formatTime(seconds)}</span>
        <span className={`walk-timer__status${isRunning ? '' : ' walk-timer__status--paused'}`}>
          <span className="walk-timer__dot" />
          {isRunning ? 'Walking' : 'Paused'}
        </span>
      </div>

      <div className="pp-grid-2">
        <StatTile value={distanceKm.toFixed(1)} unit="km" label="Distance" />
        <StatTile value={steps.toLocaleString('en-US')} label="Steps" />
      </div>

      <div className="walk-actions">
        <Button
          label={isRunning ? 'Pause' : 'Resume'}
          variant="secondary"
          size="lg"
          fullWidth
          onClick={() => setIsRunning((r) => !r)}
        />
        <Button label="End walk" size="lg" fullWidth onClick={() => navigate('/walk/summary')} />
      </div>
    </ScreenLayout>
  );
}
