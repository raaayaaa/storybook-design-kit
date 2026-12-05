import { NavLink } from 'react-router-dom';
import { Icon } from './Icon';
import { defaultTabs, type TabItem } from './TabBar';
import './SideNav.css';

export interface SideNavProps {
  tabs?: TabItem[];
  appName?: string;
}

/* The desktop version of the tab bar: same items, down the left side, with the app name on top. */
export function SideNav({ tabs = defaultTabs, appName = 'Pawprint' }: SideNavProps) {
  return (
    <nav className="pp-sidenav" aria-label="Main">
      <div className="pp-sidenav__brand">
        <span className="pp-sidenav__logo" aria-hidden="true">
          <Icon name="paw" size={20} />
        </span>
        <span>{appName}</span>
      </div>
      {tabs.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end={tab.to === '/'} className="pp-sidenav__item">
          <Icon name={tab.icon} size={22} />
          <span>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
