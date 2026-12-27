import { Flame, Moon, SlidersHorizontal, Sun } from 'lucide-react';
import type { PlayerPreferences } from '../types/puzzle';

interface TopBarProps {
  preferences: PlayerPreferences;
  dailyStreak?: number;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onLogoClick?: () => void;
}

export function BrandMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="2" y="2" width="10" height="10" rx="2.5" fill="var(--ink-primary)" />
      <rect x="16" y="2" width="10" height="10" rx="2.5" fill="var(--ink-primary)" />
      <rect x="2" y="16" width="10" height="10" rx="2.5" fill="var(--ink-primary)" />
      <circle cx="21" cy="21" r="5.3" fill="var(--accent-primary)" />
    </svg>
  );
}

export function TopBar({
  preferences,
  dailyStreak = 0,
  onToggleTheme,
  onOpenSettings,
  onLogoClick,
}: TopBarProps) {
  return (
    <header className="mx-auto flex w-full max-w-lg items-center justify-between px-5 pt-4 pb-1">
      <button
        type="button"
        onClick={onLogoClick}
        className="flex cursor-pointer items-center gap-2.5 text-left"
        aria-label="OUTLIER Home"
      >
        <BrandMark size={24} />
        <span className="font-display text-lg font-bold tracking-[0.06em]">OUTLIER</span>
      </button>

      <div className="flex items-center gap-2">
        {dailyStreak > 0 && (
          <span
            className="font-mono-num inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--ink-primary)',
            }}
            title="Current daily streak"
          >
            <Flame className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
            {dailyStreak}
          </span>
        )}

        <button
          id="quick-theme-toggle"
          type="button"
          onClick={onToggleTheme}
          aria-label={preferences.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--ink-secondary)',
          }}
        >
          {preferences.theme === 'dark' ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        <button
          id="open-settings-btn"
          type="button"
          onClick={onOpenSettings}
          aria-label="Open preferences"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--ink-secondary)',
          }}
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
