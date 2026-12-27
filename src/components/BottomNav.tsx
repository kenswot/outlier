import { Calendar, Compass, Trophy, User } from 'lucide-react';
import type { NavTab } from '../types/puzzle';

interface BottomNavProps {
  activeTab: NavTab;
  hasPendingDaily: boolean;
  onSelectTab: (tab: NavTab) => void;
}

const TABS: Array<{ id: NavTab; label: string; icon: typeof Compass }> = [
  { id: 'play', label: 'Play', icon: Compass },
  { id: 'daily', label: 'Daily', icon: Calendar },
  { id: 'compete', label: 'Compete', icon: Trophy },
  { id: 'profile', label: 'Profile', icon: User },
];

export function BottomNav({ activeTab, hasPendingDaily, onSelectTab }: BottomNavProps) {
  return (
    <nav
      aria-label="Main navigation"
      className="fixed right-0 bottom-0 left-0 z-30 border-t px-3 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        boxShadow: '0 -4px 20px rgba(0, 0, 0, 0.05)',
      }}
    >
      <div className="mx-auto grid max-w-lg grid-cols-4 gap-1">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              id={`nav-tab-${id}`}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={active ? 'page' : undefined}
              className="relative flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl py-1.5 transition-colors"
              style={{
                backgroundColor: active ? 'var(--bg-surface-subtle)' : 'transparent',
                color: active ? 'var(--accent-primary)' : 'var(--ink-muted)',
              }}
            >
              <span className="relative">
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
                {id === 'daily' && hasPendingDaily && !active && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  />
                )}
              </span>
              <span className="text-[11px] font-semibold tracking-tight">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
