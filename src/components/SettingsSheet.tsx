import { useEffect, useState } from 'react';
import { Database, Moon, RotateCcw, Smartphone, Sparkles, Sun, Volume2, VolumeX, X } from 'lucide-react';
import type { PlayerPreferences } from '../types/puzzle';

interface SettingsSheetProps {
  open: boolean;
  preferences: PlayerPreferences;
  onUpdatePreferences: (patch: Partial<PlayerPreferences>) => void;
  onResetProgress: () => void;
  onOpenAdmin?: () => void;
  onClose: () => void;
}

export function SettingsSheet({
  open,
  preferences,
  onUpdatePreferences,
  onResetProgress,
  onOpenAdmin,
  onClose,
}: SettingsSheetProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmReset(false);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="outlier-card w-full max-w-md rounded-t-3xl p-6 sm:rounded-3xl"
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="flex items-center justify-between">
          <h2 id="settings-title" className="font-display text-2xl font-semibold tracking-tight">
            Preferences
          </h2>
          <button
            id="close-settings-btn"
            type="button"
            onClick={onClose}
            aria-label="Close preferences"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {/* Theme */}
          <div
            className="flex items-center justify-between rounded-2xl border p-3.5"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
          >
            <div className="flex items-center gap-3">
              {preferences.theme === 'dark' ? (
                <Moon className="h-4 w-4" style={{ color: 'var(--ink-secondary)' }} />
              ) : (
                <Sun className="h-4 w-4" style={{ color: 'var(--ink-secondary)' }} />
              )}
              <div>
                <p className="text-sm font-semibold">Appearance</p>
                <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  {preferences.theme === 'dark' ? 'Obsidian dark' : 'Warm paper light'}
                </p>
              </div>
            </div>
            <div
              className="flex rounded-xl p-1"
              style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
            >
              {(['light', 'dark'] as const).map((t) => {
                const active = preferences.theme === t;
                return (
                  <button
                    key={t}
                    id={`theme-${t}-btn`}
                    type="button"
                    onClick={() => onUpdatePreferences({ theme: t })}
                    className="cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                      color: active ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                      boxShadow: active ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                    }}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sound */}
          <ToggleRow
            id="toggle-sound"
            icon={
              preferences.soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )
            }
            label="Sound effects"
            description="Subtle chimes and clicks"
            checked={preferences.soundEnabled}
            onToggle={() => onUpdatePreferences({ soundEnabled: !preferences.soundEnabled })}
          />

          {/* Haptics */}
          <ToggleRow
            id="toggle-haptics"
            icon={<Smartphone className="h-4 w-4" />}
            label="Haptic feedback"
            description="Gentle vibration on mobile"
            checked={preferences.hapticsEnabled}
            onToggle={() => onUpdatePreferences({ hapticsEnabled: !preferences.hapticsEnabled })}
          />

          {/* Reduce Motion */}
          <ToggleRow
            id="toggle-motion"
            icon={<Sparkles className="h-4 w-4" />}
            label="Reduce motion"
            description="Minimize movement and pause orbits"
            checked={preferences.reduceMotion}
            onToggle={() => onUpdatePreferences({ reduceMotion: !preferences.reduceMotion })}
          />
        </div>

        {/* Internal Content Admin & Progress Reset */}
        <div
          className="mt-6 flex flex-col gap-3 border-t pt-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {onOpenAdmin && (
            <button
              id="open-admin-btn"
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold transition-opacity hover:opacity-80"
              style={{ color: 'var(--ink-secondary)' }}
            >
              <Database className="h-3.5 w-3.5" />
              <span>Content Admin &amp; Validation Library</span>
            </button>
          )}
          {!confirmReset ? (
            <button
              id="reset-progress-btn"
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold transition-opacity hover:opacity-80"
              style={{ color: 'var(--ink-muted)' }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset local progress</span>
            </button>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium" style={{ color: 'var(--state-incorrect)' }}>
                Clear all saved scores and streaks?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Cancel
                </button>
                <button
                  id="confirm-reset-btn"
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--state-incorrect)' }}
                >
                  Reset
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface ToggleRowProps {
  id: string;
  icon: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}

function ToggleRow({ id, icon, label, description, checked, onToggle }: ToggleRowProps) {
  return (
    <div
      className="flex items-center justify-between rounded-2xl border p-3.5"
      style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
    >
      <div className="flex items-center gap-3">
        <span style={{ color: 'var(--ink-secondary)' }}>{icon}</span>
        <div>
          <p className="text-sm font-semibold">{label}</p>
          <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
            {description}
          </p>
        </div>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className="relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors"
        style={{
          backgroundColor: checked ? 'var(--accent-primary)' : 'var(--border-strong)',
        }}
      >
        <span
          className="block h-5 w-5 rounded-full bg-white shadow-sm transition-transform"
          style={{
            transform: checked ? 'translateX(22px)' : 'translateX(2px)',
          }}
        />
      </button>
    </div>
  );
}
