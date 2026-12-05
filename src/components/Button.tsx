import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from './Icon';
import './Button.css';

export interface ButtonProps {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  icon?: IconName;
  /** When set, the button is a router link to this path. */
  to?: string;
  onClick?: () => void;
  children?: ReactNode;
}

export function Button({
  label,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  icon,
  to,
  onClick,
}: ButtonProps) {
  const className = [
    'pp-button',
    `pp-button--${variant}`,
    `pp-button--${size}`,
    fullWidth ? 'pp-button--full' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const content = (
    <>
      {icon && <Icon name={icon} size={size === 'sm' ? 16 : 20} />}
      <span>{label}</span>
    </>
  );

  if (to) {
    return (
      <Link to={to} className={className} onClick={onClick}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" className={className} onClick={onClick}>
      {content}
    </button>
  );
}
