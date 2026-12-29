import {
  ArrowRight,
  Calendar,
  Check,
  Flame,
  Play,
  Shield,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { PILLAR_ICONS } from '../components/games/GameIntroAndSummary';
import {
  buildDailyWorkoutPlan,
  getEdgeInsights,
  getPlatformRank,
} from '../engine/workoutEngine';
import {
  getGameMeta,
  type CognitivePillarId,
  type PlatformProfile,
} from '../types/platform';
import type { PlayerProgress } from '../types/puzzle';

interface HomeScreenProps {
  progress: PlayerProgress;
  platformProfile: PlatformProfile;
  isDailyChallengeDone: boolean;
  onStartDailyWorkout: () => void;
  onOpenGame: (pillar: CognitivePillarId) => void;
  onStartDailyGlobal: () => void;
  onOpenGamesTab: () => void;
}

export function HomeScreen({
  progress,
  platformProfile,
  isDailyChallengeDone,
  onStartDailyWorkout,
  onOpenGame,
  onStartDailyGlobal,
  onOpenGamesTab,
}: HomeScreenProps) {
  const rank = getPlatformRank(progress.xp);
  const workout = buildDailyWorkoutPlan(platformProfile);
  const completedModules = workout.modules.filter((m) => m.completed).length;
  const totalModules = workout.modules.length;
  const workoutDone = completedModules === totalModules;
  const nextModule = workout.modules.find((m) => !m.completed) ?? workout.modules[0];

  const insights = getEdgeInsights(platformProfile);
  const recommendedPillar: CognitivePillarId =
    insights.focusNext?.pillar ??
    platformProfile.selectedInterests[0] ??
    'memory';
  const recommendedGame = getGameMeta(recommendedPillar);
  const RecIcon = PILLAR_ICONS[recommendedPillar];

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <main className="mx-auto w-full max-w-lg space-y-5 px-4 pt-3 pb-24">
      {/* Compact Greeting + Streak & Rank Header */}
      <section className="flex items-end justify-between gap-3 px-1">
        <div>
          <p className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            {greeting} · {rank.title}
          </p>
          <h1 className="font-display mt-0.5 text-3xl font-semibold tracking-tight">
            Ready to train?
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <div
            className="font-mono-num inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold"
            style={{ backgroundColor: 'var(--accent-primary-soft)', color: 'var(--accent-primary)' }}
            title="Daily training streak"
          >
            <Flame className="h-3.5 w-3.5" />
            {progress.currentDailyStreak}d
          </div>
          {platformProfile.streakShields > 0 && (
            <div
              className="font-mono-num inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-bold"
              style={{ backgroundColor: 'var(--pillar-memory-soft)', color: 'var(--pillar-memory)' }}
              title="Streak Shields protect your streak on a missed day"
            >
              <Shield className="h-3.5 w-3.5" />
              {platformProfile.streakShields}
            </div>
          )}
        </div>
      </section>

      {/* PRIMARY FOCUS: Daily Brain Training Workout */}
      <section
        className="rounded-3xl p-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1.5px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase"
            style={{ color: 'var(--accent-primary)' }}
          >
            Daily Brain Training
          </span>
          <span className="font-mono-num text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
            {completedModules}/{totalModules} modules · ~6 min
          </span>
        </div>

        <h2 className="font-display mt-1.5 text-2xl font-semibold tracking-tight">
          {workoutDone
            ? 'Today’s workout is complete'
            : completedModules === 0
              ? 'Your 5-pillar daily session'
              : `Up next: ${nextModule.title}`}
        </h2>

        <p className="mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
          {workoutDone
            ? 'All 5 cognitive pillars trained today. Replay any pillar below to push your personal best.'
            : 'Visual, Memory, Logic, Mental Speed, and Numerical—adapted to your current skill.'}
        </p>

        {/* 5-Module Progress Strip */}
        <div className="mt-4 grid grid-cols-5 gap-2">
          {workout.modules.map((mod) => {
            const meta = getGameMeta(mod.pillar);
            const Icon = PILLAR_ICONS[mod.pillar];
            const isNext = !workoutDone && mod.moduleIndex === nextModule.moduleIndex;
            return (
              <button
                key={mod.pillar}
                type="button"
                onClick={() => onOpenGame(mod.pillar)}
                className="flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition-all"
                style={{
                  backgroundColor: mod.completed
                    ? 'var(--state-correct-soft)'
                    : isNext
                      ? meta.softAccentVar
                      : 'var(--bg-stage)',
                  border: `1.5px solid ${
                    mod.completed
                      ? 'var(--state-correct-border)'
                      : isNext
                        ? meta.accentVar
                        : 'transparent'
                  }`,
                }}
              >
                <div
                  className="flex h-7 w-7 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: mod.completed ? 'var(--state-correct)' : meta.softAccentVar,
                    color: mod.completed ? '#FFFFFF' : meta.accentVar,
                  }}
                >
                  {mod.completed ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                </div>
                <span className="text-[10px] font-bold leading-tight">
                  {meta.pillarLabel.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={workoutDone ? onOpenGamesTab : onStartDailyWorkout}
          className="btn-primary-tactile mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold"
        >
          <Play className="h-4 w-4 fill-current" />
          {workoutDone
            ? 'Explore All 5 Games'
            : completedModules === 0
              ? 'Start Daily Training'
              : `Continue · ${nextModule.title}`}
        </button>
      </section>

      {/* Compact Cognitive Edge Insight + XP Bar */}
      <section
        className="rounded-3xl p-4"
        style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <TrendingUp className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            {insights.strongest
              ? `Strongest: ${getGameMeta(insights.strongest.pillar).pillarLabel}`
              : 'Build Your Cognitive Edge'}
          </span>
          <span className="font-mono-num font-bold" style={{ color: 'var(--ink-secondary)' }}>
            {progress.xp} XP
          </span>
        </div>
        <div
          className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${rank.progressPct}%`, backgroundColor: 'var(--accent-primary)' }}
          />
        </div>
        <p className="mt-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
          {insights.focusNext
            ? `Recommended focus: ${getGameMeta(insights.focusNext.pillar).title} (${getGameMeta(insights.focusNext.pillar).pillarLabel})`
            : 'Complete your first workout to unlock your 5-pillar Edge Profile.'}
        </p>
      </section>

      {/* Recommended Game & Daily Global Challenge */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onOpenGame(recommendedGame.id)}
          className="flex items-center justify-between gap-3 rounded-3xl p-4 text-left transition-transform active:scale-[0.99]"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
              style={{ backgroundColor: recommendedGame.softAccentVar, color: recommendedGame.accentVar }}
            >
              <RecIcon className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold tracking-wider uppercase" style={{ color: recommendedGame.accentVar }}>
                Recommended
              </div>
              <div className="text-sm font-bold">{recommendedGame.title}</div>
              <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {recommendedGame.typicalDurationLabel}
              </div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
        </button>

        <button
          type="button"
          onClick={onStartDailyGlobal}
          className="flex items-center justify-between gap-3 rounded-3xl p-4 text-left transition-transform active:scale-[0.99]"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
              style={{
                backgroundColor: isDailyChallengeDone ? 'var(--state-correct-soft)' : 'var(--accent-primary-soft)',
                color: isDailyChallengeDone ? 'var(--state-correct)' : 'var(--accent-primary)',
              }}
            >
              {isDailyChallengeDone ? <Sparkles className="h-5 w-5" /> : <Calendar className="h-5 w-5" />}
            </div>
            <div>
              <div className="text-[10px] font-bold tracking-wider uppercase" style={{ color: 'var(--accent-primary)' }}>
                Global Shared
              </div>
              <div className="text-sm font-bold">Daily Outlier</div>
              <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {isDailyChallengeDone ? 'Completed today' : '5 curated puzzles'}
              </div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
        </button>
      </section>
    </main>
  );
}
