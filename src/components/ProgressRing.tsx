import './ProgressRing.css';

export interface ProgressRingProps {
  /** 0 to 100 */
  value: number;
  size?: number;
  thickness?: number;
  label?: string;
  centerText?: string;
  tone?: 'brand' | 'accent';
}

export function ProgressRing({
  value,
  size = 132,
  thickness = 12,
  label,
  centerText,
  tone = 'brand',
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div
      className={`pp-ring${tone === 'accent' ? ' pp-ring--accent' : ''}`}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-label={label}
    >
      <svg width={size} height={size}>
        <circle className="pp-ring__track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={thickness} />
        <circle
          className="pp-ring__bar"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped / 100)}
        />
      </svg>
      <div className="pp-ring__center">
        <span className="pp-ring__value">{centerText ?? `${Math.round(clamped)}%`}</span>
        {label && <span className="pp-ring__label">{label}</span>}
      </div>
    </div>
  );
}
