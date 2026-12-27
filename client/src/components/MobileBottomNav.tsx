import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Calculator,
  FileText,
  HardDrive,
  Settings,
  ShieldCheck
} from 'lucide-react';

interface NavTab {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: string;
}

export const MobileBottomNav: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) return null;

  const isAdmin = user?.role === 'admin';

  const tabs: NavTab[] = isAdmin
    ? [
        { to: '/admin', label: 'Rankings', icon: ShieldCheck },
        { to: '/settings', label: 'Settings', icon: Settings }
      ]
    : [
        { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
        { to: '/semesters', label: 'Marks', icon: Calculator, matchPrefix: '/semesters' },
        { to: '/results', label: 'Results', icon: FileText },
        { to: '/drive', label: 'Drive', icon: HardDrive },
        { to: '/settings', label: 'Profile', icon: Settings }
      ];

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      className="mobile-bottom-nav md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-navy-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_20px_-4px_rgba(15,23,42,0.08)] no-print"
    >
      <div
        className={`grid ${
          tabs.length === 2 ? 'grid-cols-2' : 'grid-cols-5'
        } items-stretch max-w-lg mx-auto px-1`}
      >
        {tabs.map((tab) => {
          const active = tab.matchPrefix
            ? location.pathname.startsWith(tab.matchPrefix)
            : location.pathname === tab.to;
          const Icon = tab.icon;

          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[58px] py-1.5 px-1 rounded-xl text-[11px] font-semibold transition-all duration-150 active:scale-95 ${
                active
                  ? 'text-csda-700 dark:text-csda-300 font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {active && (
                <span className="absolute top-1 w-7 h-1 rounded-full bg-csda-600 dark:bg-csda-400 transition-all" />
              )}
              <div
                className={`p-1.5 rounded-xl transition-colors ${
                  active ? 'bg-csda-50 dark:bg-csda-900/50' : ''
                }`}
              >
                <Icon className="w-[19px] h-[19px]" />
              </div>
              <span className="leading-none tracking-tight">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
