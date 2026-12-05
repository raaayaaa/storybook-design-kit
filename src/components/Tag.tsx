import './Tag.css';

export interface TagProps {
  label: string;
  tone?: 'neutral' | 'brand' | 'accent' | 'success' | 'warning';
}

export function Tag({ label, tone = 'neutral' }: TagProps) {
  return <span className={`pp-tag pp-tag--${tone}`}>{label}</span>;
}
