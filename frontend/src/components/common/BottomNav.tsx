import {
  BarChart3,
  Bird,
  CalendarDays,
  Home,
  Package,
  Settings,
  Syringe,
  type LucideIcon
} from 'lucide-react';
import { NavLink } from 'react-router-dom';

const links: Array<{ to: string; label: string; icon: LucideIcon }> = [
  { to: '/', label: 'Tableau', icon: Home },
  { to: '/entry', label: 'Saisie', icon: BarChart3 },
  { to: '/population', label: 'Cheptel', icon: Bird },
  { to: '/calendar', label: 'Calendrier', icon: CalendarDays },
  { to: '/stock', label: 'Stock', icon: Package },
  { to: '/vaccines', label: 'Entretien', icon: Syringe },
  { to: '/settings', label: 'Réglages', icon: Settings }
];

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Navigation principale">
      {links.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) => (isActive ? 'active' : '')}
        >
          {({ isActive }) => (
            <>
              <span>
                <Icon size={21} strokeWidth={isActive ? 2.5 : 2} />
              </span>
              <small>{label}</small>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
