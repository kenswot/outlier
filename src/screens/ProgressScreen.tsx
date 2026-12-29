import type { User } from 'firebase/auth';
import { useState } from 'react';
import {
  Award,
  Flame,
  LogIn,
  LogOut,
  Shield,
  ShieldCheck,
  Trash2,
  Trophy,
} from 'lucide-react';
import { PILLAR_ICONS } from '../components/games/GameIntroAndSummary';
import { ACHIEVEMENTS } from '../data/achievements';
import { DIFFICULTY_STAGES } from '../engine/adaptiveDifficulty';
import { getEdgeInsights, getPlatformRank } from '../engine/workoutEngine';
import { COGNITIVE_GAMES, type PlatformProfile } from '../types/platform';
import type { PlayerProgress } from '../types/puzzle';

interface ProgressScreenProps {
  progress: PlayerProgress;
  platformProfile: PlatformProfile;
  authUser: User | null;
  guestId: string;
  onSignInWithGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onDeleteAccountData: () => Promise<void>;
}

export function ProgressScreen({
  progress,
  platformProfile,
  authUser,
  guestId,
  onSignInWithGoogle,
  onSignOut,
  onDeleteAccountData,
}: ProgressScreenProps) {
  const [authBusy, setAuthBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const rank = getPlatformRank(progress.xp);
  const insights = getEdgeInsights(platformProfile);
  const totalSessions = Object.values(platformProfile.pillarSkills).reduce(
    (s, p) => s + p.sessionsCompleted,
    0
  );

  const runAuth = async (fn: () => Promise<void>) => {
    setAuthBusy(true);
    try {
      await fn();
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-lg space-y-5 px-4 pt-3 pb-24">
      {/* Overall Rank & Edge Index */}
      <section
        className="rounded-3xl p-5"
        style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase"
              style={{ color: 'var(--accent-primary)' }}
            >
              Level {rank.level} · {rank.tierName}
            </span>
            <h1 className="font-display mt-0.5 text-3xl font-semibold tracking-tight">
              {rank.title}
            </h1>
          </div>
          <div className="text-right">
            <div className="font-mono-num text-xl font-bold">{progress.xp} XP</div>
            <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {rank.nextLevelXp ? `${rank.nextLevelXp - progress.xp} XP to next` : 'Max Tier'}
            </div>
          </div>
        </div>

        <div
          className="mt-3 h-2 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${rank.progressPct}%`, backgroundColor: 'var(--accent-primary)' }}
          />
        </div>

        <div
          className="mt-4 grid grid-cols-3 gap-2 pt-3 text-center"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <div>
            <div className="font-mono-num text-lg font-bold">{insights.overallEdgeIndex}</div>
            <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
              Edge Index
            </div>
          </div>
          <div>
            <div className="font-mono-num inline-flex items-center gap-1 text-lg font-bold">
              <Flame className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              {progress.currentDailyStreak}d
            </div>
            <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
              Streak ({platformProfile.streakShields} <Shield className="inline h-3 w-3" />)
            </div>
          </div>
          <div>
            <div className="font-mono-num text-lg font-bold">{totalSessions}</div>
            <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
              Sessions
            </div>
          </div>
        </div>
      </section>

      {/* 5-Pillar Cognitive Edge Profile */}
      <section className="space-y-3">
        <div className="px-1">
          <h2 className="font-display text-xl font-semibold tracking-tight">
            Cognitive Edge Profile
          </h2>
          <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Game-performance indicators across 5 thinking pillars (for personal training—not a
            clinical IQ assessment).
          </p>
        </div>

        <div
          className="space-y-3 rounded-3xl p-4"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
        >
          {COGNITIVE_GAMES.map((game) => {
            const Icon = PILLAR_ICONS[game.id];
            const rec = platformProfile.pillarSkills[game.id];
            const pct = Math.min(100, Math.round((rec.skillScore / 1000) * 100));
            return (
              <div key={game.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-lg"
                      style={{ backgroundColor: game.softAccentVar, color: game.accentVar }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-bold">{game.pillarLabel}</span>
                    <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      {DIFFICULTY_STAGES[rec.stage].label}
                    </span>
                  </div>
                  <div className="font-mono-num text-xs font-bold">
                    {rec.sessionsCompleted > 0 ? `${rec.skillScore}` : '—'}
                    {rec.bestReactionMs ? ` · ${rec.bestReactionMs}ms` : ''}
                    {rec.bestMemorySpan ? ` · span ${rec.bestMemorySpan}` : ''}
                  </div>
                </div>
                <div
                  className="h-2 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: rec.sessionsCompleted > 0 ? `${Math.max(12, pct)}%` : '4%',
                      backgroundColor: game.accentVar,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Account Sync & Data Privacy */}
      <section
        className="space-y-3 rounded-3xl p-4"
        style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: authUser ? 'var(--state-correct-soft)' : 'var(--bg-stage)',
                color: authUser ? 'var(--state-correct)' : 'var(--accent-primary)',
              }}
            >
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">
                {authUser ? authUser.email ?? authUser.displayName ?? 'Signed in' : 'Guest Profile'}
              </div>
              <div className="truncate text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {authUser
                  ? 'Progress & history synced across devices'
                  : `ID: ${guestId.slice(0, 14)}… · Optional sync`}
              </div>
            </div>
          </div>

          {authUser ? (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => runAuth(onSignOut)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
              style={{ backgroundColor: 'var(--bg-stage)', border: '1px solid var(--border-subtle)' }}
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => runAuth(onSignInWithGoogle)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent-primary)', color: '#FFFFFF' }}
            >
              <LogIn className="h-3.5 w-3.5" />
              {authBusy ? 'Signing in…' : 'Sign in with Google'}
            </button>
          )}
        </div>

        <div className="pt-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
              style={{ color: 'var(--ink-muted)' }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete my data & reset profile
            </button>
          ) : (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span style={{ color: 'var(--state-incorrect)' }}>Erase local & cloud history?</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg px-2.5 py-1 font-semibold"
                  style={{ backgroundColor: 'var(--bg-stage)' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setConfirmDelete(false);
                    await onDeleteAccountData();
                  }}
                  className="rounded-lg px-2.5 py-1 font-bold text-white"
                  style={{ backgroundColor: 'var(--state-incorrect)' }}
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Achievements */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-xl font-semibold tracking-tight">Achievements</h2>
          <span className="font-mono-num text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
            {progress.unlockedAchievements.length}/{ACHIEVEMENTS.length}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {ACHIEVEMENTS.slice(0, 6).map((ach) => {
            const unlocked = progress.unlockedAchievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className="rounded-2xl p-3"
                style={{
                  backgroundColor: unlocked ? 'var(--bg-surface)' : 'var(--bg-stage)',
                  border: `1px solid ${unlocked ? 'var(--border-strong)' : 'var(--border-subtle)'}`,
                  opacity: unlocked ? 1 : 0.6,
                }}
              >
                <div className="flex items-center gap-2">
                  {unlocked ? (
                    <Trophy className="h-4 w-4 shrink-0" style={{ color: 'var(--star-gold)' }} />
                  ) : (
                    <Award className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
                  )}
                  <span className="truncate text-xs font-bold">{ach.title}</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug" style={{ color: 'var(--ink-muted)' }}>
                  {ach.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
