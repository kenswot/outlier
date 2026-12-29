import type { User } from 'firebase/auth';
import { useState } from 'react';
import {
  Award,
  Brain,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Crown,
  Eye,
  Flame,
  Hash,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENTS, getPlayerRank } from '../data/achievements';
import { LEVELS } from '../data/worlds';
import {
  DIFFICULTY_STAGES,
  computeAdaptiveSkill,
  computeIntelligenceProfile,
} from '../engine/adaptiveDifficulty';
import { getFirstSevenDaysMilestones } from '../engine/leagueEngine';
import { getTotalStars } from '../engine/progressionEngine';
import type { AchievementDefinition, PlayerProgress } from '../types/puzzle';

interface MasteryScreenProps {
  progress: PlayerProgress;
  authUser: User | null;
  guestId: string;
  onSignInWithGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const ACHIEVEMENT_ICONS: Record<AchievementDefinition['iconName'], typeof Award> = {
  sparkles: Sparkles,
  eye: Eye,
  hash: Hash,
  brain: Brain,
  award: Award,
  flame: Flame,
  zap: Zap,
  compass: Compass,
  crown: Crown,
};

/**
 * Focused Profile & Mastery screen — Rank/XP, Adaptive Stage, optional Google
 * Sign-In for cross-device history sync, 7-dimension Intelligence Profile,
 * collapsible First-7-Days checklist, and 9 Achievements.
 */
export function MasteryScreen({
  progress,
  authUser,
  guestId,
  onSignInWithGoogle,
  onSignOut,
}: MasteryScreenProps) {
  const [milestonesOpen, setMilestonesOpen] = useState(progress.totalPuzzlesSolved < 6);
  const [authBusy, setAuthBusy] = useState(false);

  const handleAuthAction = async (fn: () => Promise<void>) => {
    setAuthBusy(true);
    try {
      await fn();
    } finally {
      setAuthBusy(false);
    }
  };

  const rank = getPlayerRank(progress.xp);
  const totalStars = getTotalStars(progress);
  const maxStars = LEVELS.length * 3;
  const accuracy =
    progress.totalPuzzlesPlayed > 0
      ? Math.round((progress.totalPuzzlesSolved / progress.totalPuzzlesPlayed) * 100)
      : null;

  const skill = computeAdaptiveSkill(progress);
  const intel = computeIntelligenceProfile(progress);
  const sevenDays = getFirstSevenDaysMilestones(progress);
  const completedMilestones = sevenDays.filter((m) => m.completed).length;

  return (
    <main className="mx-auto w-full max-w-lg space-y-5 px-4 pt-3 pb-24">
      {/* Player Rank, XP & Adaptive Skill */}
      <section className="outlier-card rounded-3xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase"
              style={{ color: 'var(--accent-primary)' }}
            >
              Rank Level {rank.level}
            </span>
            <h1 className="font-display mt-0.5 text-3xl font-semibold tracking-tight">
              {rank.title}
            </h1>
          </div>
          <div className="text-right">
            <div className="font-mono-num text-xl font-bold">{progress.xp} XP</div>
            <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {rank.nextLevelXp
                ? `${rank.nextLevelXp - progress.xp} XP to Lv.${rank.level + 1}`
                : 'Max Rank'}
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
          className="mt-3.5 flex items-start gap-2.5 rounded-2xl p-3"
          style={{ backgroundColor: 'var(--bg-stage)' }}
        >
          <TrendingUp className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
          <div className="text-xs">
            <span className="font-bold">
              Adaptive Stage {skill.recommendedStage}: {DIFFICULTY_STAGES[skill.recommendedStage].label}
            </span>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
              {skill.adaptationNote}
            </p>
          </div>
        </div>

        <div
          className="mt-4 grid grid-cols-3 gap-2 pt-3 text-center"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <div>
            <div className="font-mono-num flex items-center justify-center gap-1 text-lg font-bold">
              <Star className="h-4 w-4 fill-current" style={{ color: 'var(--star-gold)' }} />
              {totalStars}
              <span className="text-xs font-normal" style={{ color: 'var(--ink-muted)' }}>
                /{maxStars}
              </span>
            </div>
            <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
              Total Stars
            </div>
          </div>
          <div>
            <div className="font-mono-num text-lg font-bold">
              {accuracy !== null ? `${accuracy}%` : '—'}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
              Accuracy
            </div>
          </div>
          <div>
            <div className="font-mono-num text-lg font-bold">{progress.totalPuzzlesSolved}</div>
            <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
              Solved
            </div>
          </div>
        </div>
      </section>

      {/* Optional Cross-Device Account & Question History Sync */}
      <section className="outlier-card rounded-3xl p-4" aria-label="Account and progress sync">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: authUser ? 'var(--correct-soft)' : 'var(--bg-stage)',
                color: authUser ? 'var(--correct)' : 'var(--accent-primary)',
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
                  ? 'Personalized history synced across devices'
                  : `ID: ${guestId.slice(0, 14)}… · Sign in to keep history across devices`}
              </div>
            </div>
          </div>
          {authUser ? (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => handleAuthAction(onSignOut)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-opacity disabled:opacity-50"
              style={{
                backgroundColor: 'var(--bg-stage)',
                color: 'var(--ink-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => handleAuthAction(onSignInWithGoogle)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-opacity disabled:opacity-50"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--ink-on-accent)',
              }}
            >
              <LogIn className="h-3.5 w-3.5" />
              {authBusy ? 'Signing in…' : 'Sign in with Google'}
            </button>
          )}
        </div>
      </section>

      {/* OUTLIER Intelligence Profile (7 Dimensions + Clean Empty State) */}
      <section aria-label="Outlier Intelligence Profile" className="px-1">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold tracking-tight">
              Intelligence Profile
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              Game-performance indicators across 7 reasoning skills (not a clinical test)
            </p>
          </div>
          <span className="font-mono-num text-lg font-bold" style={{ color: 'var(--accent-primary)' }}>
            {intel.overallIndex > 0 ? intel.overallIndex : '—'}
          </span>
        </div>

        {intel.totalRecordedAttempts === 0 ? (
          <div
            className="rounded-2xl border p-4 text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <p className="font-semibold">Your 7-dimension profile unlocks as you play.</p>
            <p className="mt-1" style={{ color: 'var(--ink-secondary)' }}>
              Complete Level 1 or Today’s Daily Outlier to map your Visual, Spatial, Verbal, Logic,
              Pattern, Numeric, and Lateral strengths.
            </p>
          </div>
        ) : (
          <div
            className="rounded-2xl border p-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            {intel.strengths.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {intel.strengths.map((s) => (
                  <span
                    key={s.id}
                    className="rounded-lg px-2 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--state-correct-soft)',
                      color: 'var(--state-correct)',
                    }}
                  >
                    Strength: {s.label}
                  </span>
                ))}
              </div>
            )}

            <div className="space-y-2.5">
              {intel.dimensions.map((dim) => (
                <div key={dim.id}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold">{dim.label}</span>
                    <span className="font-mono-num text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                      {dim.played > 0 ? `${dim.rating}/100 · ${dim.accuracy}%` : 'Uncharted'}
                    </span>
                  </div>
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${dim.rating}%`, backgroundColor: dim.colorVar }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Collapsible First 7 Days Milestones */}
      <section aria-label="First 7 Days Journey">
        <button
          id="toggle-seven-days-btn"
          type="button"
          onClick={() => setMilestonesOpen((o) => !o)}
          className="flex w-full cursor-pointer items-center justify-between rounded-2xl border px-4 py-3 text-left"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold tracking-tight">First 7 Days Milestones</span>
            <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--accent-primary)' }}>
              {completedMilestones}/7
            </span>
          </div>
          {milestonesOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {milestonesOpen && (
          <div className="mt-2 space-y-1.5">
            {sevenDays.map((m) => (
              <div
                key={m.day}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2"
                style={{ backgroundColor: 'var(--bg-surface)' }}
              >
                <span
                  className="font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold"
                  style={{
                    backgroundColor: m.completed ? 'var(--state-correct)' : 'var(--bg-surface-subtle)',
                    color: m.completed ? 'var(--state-correct-ink)' : 'var(--ink-muted)',
                  }}
                >
                  {m.completed ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : `D${m.day}`}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold">{m.title}</div>
                  <div className="truncate text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                    {m.goal}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Achievements */}
      <section aria-label="Achievements" className="px-1">
        <div className="mb-2.5 flex items-center justify-between">
          <h2
            className="text-[11px] font-bold tracking-[0.12em] uppercase"
            style={{ color: 'var(--ink-muted)' }}
          >
            Achievements
          </h2>
          <span className="font-mono-num text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
            {progress.unlockedAchievements.length}/{ACHIEVEMENTS.length}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = progress.unlockedAchievements.includes(ach.id);
            const Icon = ACHIEVEMENT_ICONS[ach.iconName];

            return (
              <div
                key={ach.id}
                className="flex items-start gap-3 rounded-2xl border p-3.5"
                style={{
                  backgroundColor: unlocked ? 'var(--bg-surface)' : 'var(--bg-stage)',
                  borderColor: unlocked ? 'var(--state-correct-border)' : 'var(--border-subtle)',
                  opacity: unlocked ? 1 : 0.72,
                }}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: unlocked
                      ? 'var(--state-correct-soft)'
                      : 'var(--bg-surface-subtle)',
                    color: unlocked ? 'var(--state-correct)' : 'var(--ink-muted)',
                  }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold">{ach.title}</span>
                    <span
                      className="font-mono-num text-[10px] font-semibold"
                      style={{ color: unlocked ? 'var(--state-correct)' : 'var(--ink-muted)' }}
                    >
                      +{ach.xpBonus} XP
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug" style={{ color: 'var(--ink-secondary)' }}>
                    {ach.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
