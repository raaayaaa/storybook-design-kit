import type { ReactNode } from 'react';
import { SideNav } from '../components/SideNav';
import { TabBar } from '../components/TabBar';
import './ScreenLayout.css';

export interface ScreenLayoutProps {
  header?: ReactNode;
  children: ReactNode;
  showTabBar?: boolean;
  /** Something that covers the whole screen, like a Sheet. */
  overlay?: ReactNode;
  /** Content area up to 960px wide on desktop (default 640px). */
  wide?: boolean;
  bodyClassName?: string;
}

export function ScreenLayout({ header, children, showTabBar = true, overlay, wide, bodyClassName = '' }: ScreenLayoutProps) {
  return (
    <div className={`pp-screen${wide ? ' pp-screen--wide' : ''}`}>
      {/* Phone: tab bar at the bottom. Desktop (a wide container): side menu on the left. Only one shows. */}
      <SideNav />
      <div className="pp-screen__main">
        {header}
        <main className={`pp-screen__body ${bodyClassName}`}>{children}</main>
        {showTabBar && (
          <div className="pp-screen__footer">
            <TabBar />
          </div>
        )}
      </div>
      {overlay}
    </div>
  );
}
