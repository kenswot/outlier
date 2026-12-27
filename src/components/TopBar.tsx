import { Moon, SlidersHorizontal, Star, Sun, WifiOff } from 'lucide-react';
import { getPlayerRank } from '../data/achievements';
import { getTotalStars } from '../engine/progressionEngine';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { PlayerPreferences, PlayerProgress } from '../types/puzzle';

interface TopBarProps {
  preferences: PlayerPreferences;
  progress: PlayerProgress;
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
  progress,
  onToggleTheme,
  onOpenSettings,
  onLogoClick,
}: TopBarProps) {
  const rank = getPlayerRank(progress.xp);
  const totalStars = getTotalStars(progress);
  const isOnline = useOnlineStatus();

  return (
    <header className="mx-auto flex w-full max-w-lg items-center justify-between px-4 pt-3.5 pb-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onLogoClick}
          className="flex cursor-pointer items-center gap-2 text-left"
          aria-label="OUTLIER Home"
        >
          <BrandMark size={22} />
          <span className="font-display text-base font-bold tracking-[0.06em] sm:text-lg">
            OUTLIER
          </span>
        </button>

        {!isOnline && (
          <span
            id="offline-status-pill"
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              color: 'var(--ink-secondary)',
            }}
            title="Playing offline — all progress saves locally"
          >
            <WifiOff className="h-3 w-3" />
            Offline
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <span
          className="font-mono-num inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--ink-primary)',
          }}
          title="Total Stars Earned"
        >
          <Star className="h-3.5 w-3.5 fill-current" style={{ color: 'var(--star-gold)' }} />
          {totalStars}
        </span>

        <span
          className="font-mono-num inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--ink-secondary)',
          }}
          title={`${rank.title} · ${progress.xp} XP`}
        >
          Lv.{rank.level}
        </span>

        <button
          id="quick-theme-toggle"
          type="button"
          onClick={onToggleTheme}
          aria-label={preferences.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition-colors"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--ink-secondary)',
          }}
        >
          {preferences.theme === 'dark' ? (
            <Sun className="h-3.5 w-3.5" />
          ) : (
            <Moon className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          id="open-settings-btn"
          type="button"
          onClick={onOpenSettings}
          aria-label="Open preferences"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition-colors"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--ink-secondary)',
          }}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
