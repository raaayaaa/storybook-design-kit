import { Icon, type IconName } from './Icon';
import './Notice.css';

export interface NoticeProps {
  title: string;
  body?: string;
  tone?: 'success' | 'warning';
  icon?: IconName;
}

/** A short message inside a screen: something saved, or something to know about. */
export function Notice({ title, body, tone = 'success', icon }: NoticeProps) {
  return (
    <div className={`pp-notice pp-notice--${tone}`} role="status">
      <span className="pp-notice__icon">
        <Icon name={icon ?? (tone === 'success' ? 'shield' : 'pin')} size={22} />
      </span>
      <div>
        <div className="pp-notice__title">{title}</div>
        {body && <p className="pp-notice__body">{body}</p>}
      </div>
    </div>
  );
}
