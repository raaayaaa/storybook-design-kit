import type { ReactNode } from 'react';
import './Card.css';

export interface CardProps {
  eyebrow?: string;
  title?: string;
  tone?: 'plain' | 'tint' | 'accent';
  trailing?: ReactNode;
  children?: ReactNode;
}

export function Card({ eyebrow, title, tone = 'plain', trailing, children }: CardProps) {
  return (
    <section className={`pp-card${tone === 'plain' ? '' : ` pp-card--${tone}`}`}>
      {(eyebrow || title || trailing) && (
        <div className="pp-card__head">
          <div>
            {eyebrow && <div className="pp-card__eyebrow">{eyebrow}</div>}
            {title && <h3 className="pp-card__title">{title}</h3>}
          </div>
          {trailing}
        </div>
      )}
      {children}
    </section>
  );
}
