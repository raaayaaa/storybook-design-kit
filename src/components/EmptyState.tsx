import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import './EmptyState.css';

export interface EmptyStateProps {
  icon?: IconName;
  title: string;
  body?: string;
  action?: ReactNode;
}

export function EmptyState({ icon = 'paw', title, body, action }: EmptyStateProps) {
  return (
    <div className="pp-empty">
      <span className="pp-empty__icon">
        <Icon name={icon} size={36} />
      </span>
      <h2 className="pp-empty__title">{title}</h2>
      {body && <p className="pp-empty__body">{body}</p>}
      {action && <div className="pp-empty__action">{action}</div>}
    </div>
  );
}
