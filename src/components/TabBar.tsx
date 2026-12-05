import { NavLink } from 'react-router-dom';
import { Icon, type IconName } from './Icon';
import './TabBar.css';

export interface TabItem {
  to: string;
  label: string;
  icon: IconName;
}

export const defaultTabs: TabItem[] = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/walk', label: 'Walk', icon: 'walk' },
  { to: '/profile', label: 'Profile', icon: 'paw' },
  { to: '/reminders', label: 'Reminders', icon: 'bell' },
];

export interface TabBarProps {
  tabs?: TabItem[];
}

export function TabBar({ tabs = defaultTabs }: TabBarProps) {
  return (
    <nav className="pp-tabbar" aria-label="Main">
      {tabs.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end={tab.to === '/'} className="pp-tabbar__item">
          <Icon name={tab.icon} size={24} />
          <span>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
