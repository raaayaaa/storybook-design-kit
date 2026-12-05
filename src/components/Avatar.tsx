import './Avatar.css';

export interface AvatarProps {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg';
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

export function Avatar({ name, src, size = 'md' }: AvatarProps) {
  return (
    <span className={`pp-avatar pp-avatar--${size}`}>
      {src ? <img src={src} alt={name} /> : <span aria-label={name}>{initials(name)}</span>}
    </span>
  );
}
