import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import './Header.css';

export interface HeaderProps {
  title: string;
  subtitle?: string;
  /** Shows a back arrow linking to this path. */
  backTo?: string;
  trailing?: ReactNode;
}

export function Header({ title, subtitle, backTo, trailing }: HeaderProps) {
  return (
    <header className="pp-header">
      {backTo && (
        <Link to={backTo} className="pp-header__back" aria-label="Back">
          <Icon name="back" />
        </Link>
      )}
      <div className="pp-header__text">
        {subtitle && <p className="pp-header__subtitle">{subtitle}</p>}
        <h1 className="pp-header__title">{title}</h1>
      </div>
      {trailing}
    </header>
  );
}
