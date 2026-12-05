import './StatTile.css';

export interface StatTileProps {
  value: string | number;
  unit?: string;
  label: string;
  tone?: 'plain' | 'tint';
}

export function StatTile({ value, unit, label, tone = 'plain' }: StatTileProps) {
  return (
    <div className={`pp-stat-tile${tone === 'tint' ? ' pp-stat-tile--tint' : ''}`}>
      <span className="pp-stat-tile__value">
        {value}
        {unit && <span className="pp-stat-tile__unit">{unit}</span>}
      </span>
      <span className="pp-stat-tile__label">{label}</span>
    </div>
  );
}
