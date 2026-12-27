import { ArrowRight, Calendar, Check, Eye, Flame, Hash, Lightbulb, Play } from 'lucide-react';
import { PUZZLES } from '../data/puzzles';
import { getDailyChallengeNumber } from '../engine/puzzleEngine';
import type { GameMode, PlayerProgress, PuzzleFamily } from '../types/puzzle';

interface HomeScreenProps {
  progress: PlayerProgress;
  dailyKey: string;
  isDailyCompletedToday: boolean;
  onStartMode: (mode: GameMode) => void;
}

const FAMILY_META: Array<{
  family: PuzzleFamily;
  title: string;
  subtitle: string;
  icon: typeof Eye;
  colorVar: string;
  softVar: string;
}> = [
  {
    family: 'SEE',
    title: 'SEE',
    subtitle: 'Shapes, symmetry, depth & motion',
    icon: Eye,
    colorVar: 'var(--family-see)',
    softVar: 'var(--family-see-soft)',
  },
  {
    family: 'THINK',
    title: 'THINK',
    subtitle: 'Words, structure & hidden rules',
    icon: Lightbulb,
    colorVar: 'var(--family-think)',
    softVar: 'var(--family-think-soft)',
  },
  {
    family: 'CRACK',
    title: 'CRACK',
    subtitle: 'Numbers, primes & ratios',
    icon: Hash,
    colorVar: 'var(--family-crack)',
    softVar: 'var(--family-crack-soft)',
  },
];

export function HomeScreen({
  progress,
  dailyKey,
  isDailyCompletedToday,
  onStartMode,
}: HomeScreenProps) {
  const dailyNumber = getDailyChallengeNumber(dailyKey);
  const totalCatalog = PUZZLES.length;
  const uniqueSolved = progress.solvedPuzzleIds.length;
  const overallAccuracy =
    progress.totalPuzzlesPlayed > 0
      ? Math.round((progress.totalPuzzlesSolved / progress.totalPuzzlesPlayed) * 100)
      : null;

  return (
    <main className="mx-auto w-full max-w-xl px-5 pt-4 pb-10">
      {/* Editorial Hero */}
      <section className="text-left">
        <h1 className="font-display text-4xl leading-[1.12] font-semibold tracking-tight sm:text-[40px]">
          Everyone sees the obvious.
          <span className="block" style={{ color: 'var(--accent-primary)' }}>
            Spot what doesn&apos;t belong.
          </span>
        </h1>
        <p
          className="mt-2.5 max-w-md text-[15px] leading-relaxed"
          style={{ color: 'var(--ink-secondary)' }}
        >
          Short, sharp puzzles of perception, reasoning, and pattern discovery. Five challenges per
          run—no sign-up required.
        </p>

        {/* Primary Play Action */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <button
            id="play-quick-run-btn"
            type="button"
            onClick={() => onStartMode('quick')}
            className="btn-primary-tactile inline-flex flex-1 cursor-pointer items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-base font-semibold"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Play Quick Run</span>
          </button>
        </div>
      </section>

      {/* Daily Challenge Entry Point */}
      <section className="mt-5" aria-label="Daily Challenge">
        <button
          id="play-daily-btn"
          type="button"
          onClick={() => onStartMode('daily')}
          className="outlier-tile outlier-tile-interactive flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl p-4 text-left sm:p-4.5"
        >
          <div className="flex items-start gap-3.5">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: isDailyCompletedToday
                  ? 'var(--state-correct-soft)'
                  : 'var(--accent-primary-soft)',
                color: isDailyCompletedToday ? 'var(--state-correct)' : 'var(--accent-primary)',
              }}
            >
              {isDailyCompletedToday ? (
                <Check className="h-5 w-5 stroke-[2.5]" />
              ) : (
                <Calendar className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight">
                  Daily Challenge #{dailyNumber}
                </span>
                {isDailyCompletedToday && (
                  <span
                    className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--state-correct-soft)',
                      color: 'var(--state-correct)',
                    }}
                  >
                    Completed
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--ink-secondary)' }}>
                {isDailyCompletedToday
                  ? 'Replay today’s curated 5-puzzle set anytime'
                  : 'Today’s curated 5-puzzle set across SEE, THINK & CRACK'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {progress.currentDailyStreak > 0 && (
              <span
                className="font-mono-num inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  color: 'var(--ink-primary)',
                }}
                title="Current daily streak"
              >
                <Flame className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
                {progress.currentDailyStreak}
              </span>
            )}
            <ArrowRight className="h-4 w-4" style={{ color: 'var(--ink-muted)' }} />
          </div>
        </button>
      </section>

      {/* Challenge Families */}
      <section className="mt-5" aria-label="Practice by Challenge Family">
        <div className="mb-2.5 flex items-baseline justify-between">
          <h2
            className="text-xs font-bold tracking-[0.12em] uppercase"
            style={{ color: 'var(--ink-muted)' }}
          >
            Focus by Family
          </h2>
          <span className="font-mono-num text-xs" style={{ color: 'var(--ink-muted)' }}>
            {uniqueSolved}/{totalCatalog} mastered
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {FAMILY_META.map(({ family, title, subtitle, icon: Icon, colorVar, softVar }) => {
            const familyPuzzles = PUZZLES.filter((p) => p.family === family);
            const solvedInFamily = familyPuzzles.filter((p) =>
              progress.solvedPuzzleIds.includes(p.id)
            ).length;

            return (
              <button
                key={family}
                id={`play-family-${family.toLowerCase()}`}
                type="button"
                onClick={() => onStartMode(family)}
                className="outlier-tile outlier-tile-interactive flex cursor-pointer items-center justify-between gap-3 rounded-2xl p-4 text-left sm:flex-col sm:items-start sm:justify-start"
              >
                <div className="flex items-center gap-3 sm:w-full sm:justify-between">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: softVar, color: colorVar }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="sm:hidden">
                    <div className="text-sm font-bold tracking-[0.06em]" style={{ color: colorVar }}>
                      {title}
                    </div>
                    <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {subtitle}
                    </p>
                  </div>
                  <span
                    className="font-mono-num hidden text-xs font-semibold sm:inline"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {solvedInFamily}/{familyPuzzles.length}
                  </span>
                </div>

                <div className="hidden sm:block">
                  <div className="text-sm font-bold tracking-[0.06em]" style={{ color: colorVar }}>
                    {title}
                  </div>
                  <p className="mt-1 text-xs leading-snug" style={{ color: 'var(--ink-secondary)' }}>
                    {subtitle}
                  </p>
                </div>

                <span
                  className="font-mono-num text-xs font-semibold sm:hidden"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {solvedInFamily}/{familyPuzzles.length}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Compact Progress Strip */}
      <section
        className="outlier-card mt-7 grid grid-cols-3 divide-x rounded-2xl py-3.5"
        style={{ borderColor: 'var(--border-subtle)' }}
        aria-label="Your progress"
      >
        <div className="px-3 text-center" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="font-mono-num text-lg font-semibold">
            {uniqueSolved}
            <span className="text-xs font-normal" style={{ color: 'var(--ink-muted)' }}>
              /{totalCatalog}
            </span>
          </div>
          <div className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Solved
          </div>
        </div>

        <div className="px-3 text-center" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="font-mono-num text-lg font-semibold">
            {overallAccuracy !== null ? `${overallAccuracy}%` : '—'}
          </div>
          <div className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Accuracy
          </div>
        </div>

        <div className="px-3 text-center" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="font-mono-num text-lg font-semibold">
            {progress.bestSessionScore > 0 ? progress.bestSessionScore : '—'}
          </div>
          <div className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Best Run
          </div>
        </div>
      </section>
    </main>
  );
}
