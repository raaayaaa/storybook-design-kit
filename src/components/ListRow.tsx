import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from './Icon';
import './ListRow.css';

export interface ListRowProps {
  icon?: IconName;
  iconTone?: 'brand' | 'accent';
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  /** Shows a chevron and makes the row a link. */
  to?: string;
}

export function ListRow({ icon, iconTone = 'brand', title, subtitle, trailing, to }: ListRowProps) {
  const body = (
    <>
      {icon && (
        <span className={`pp-list-row__icon${iconTone === 'accent' ? ' pp-list-row__icon--accent' : ''}`}>
          <Icon name={icon} size={20} />
        </span>
      )}
      <span className="pp-list-row__text">
        <span className="pp-list-row__title">{title}</span>
        {subtitle && <span className="pp-list-row__subtitle">{subtitle}</span>}
      </span>
      {(trailing || to) && (
        <span className="pp-list-row__trailing">
          {trailing}
          {to && <Icon name="chevron" size={18} />}
        </span>
      )}
    </>
  );
  return to ? (
    <Link to={to} className="pp-list-row">
      {body}
    </Link>
  ) : (
    <div className="pp-list-row">{body}</div>
  );
}
