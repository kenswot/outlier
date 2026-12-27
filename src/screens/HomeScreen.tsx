import { ArrowRight, Calendar, Check, Eye, Hash, Lightbulb, Play } from 'lucide-react';
import { HeroSpecimen } from '../components/HeroSpecimen';
import { PUZZLES } from '../data/puzzles';
import { getDailyChallengeNumber } from '../engine/puzzleEngine';
import type { GameMode, PlayerPreferences, PlayerProgress, PuzzleFamily } from '../types/puzzle';

interface HomeScreenProps {
  progress: PlayerProgress;
  preferences: PlayerPreferences;
  dailyKey: string;
  isDailyCompletedToday: boolean;
  onStartMode: (mode: GameMode) => void;
}

const FAMILY_META: Array<{
  family: PuzzleFamily;
  label: string;
  icon: typeof Eye;
  colorVar: string;
  softVar: string;
}> = [
  {
    family: 'SEE',
    label: 'SEE',
    icon: Eye,
    colorVar: 'var(--family-see)',
    softVar: 'var(--family-see-soft)',
  },
  {
    family: 'THINK',
    label: 'THINK',
    icon: Lightbulb,
    colorVar: 'var(--family-think)',
    softVar: 'var(--family-think-soft)',
  },
  {
    family: 'CRACK',
    label: 'CRACK',
    icon: Hash,
    colorVar: 'var(--family-crack)',
    softVar: 'var(--family-crack-soft)',
  },
];

export function HomeScreen({
  progress,
  preferences,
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
    <main className="mx-auto flex min-h-[calc(100dvh-60px)] w-full max-w-lg flex-col justify-center gap-6 px-5 pt-3 pb-7">
      {/* Upper Composition: Editorial Identity + Live Playable Specimen */}
      <div className="space-y-5">
        <section>
          <h1 className="font-display text-[34px] leading-[1.08] font-semibold tracking-tight sm:text-[40px]">
            Everyone sees the obvious.
            <span className="block" style={{ color: 'var(--accent-primary)' }}>
              Spot what doesn&apos;t belong.
            </span>
          </h1>
        </section>

        <HeroSpecimen
          soundEnabled={preferences.soundEnabled}
          hapticsEnabled={preferences.hapticsEnabled}
          reduceMotion={preferences.reduceMotion}
          onStartDaily={() => onStartMode('daily')}
        />
      </div>

      {/* Lower Composition: Thumb-Zone Play Dock + Compact Family Strip */}
      <div className="mt-6 space-y-3.5">
        {/* Primary Action: Daily Challenge */}
        <button
          id="play-daily-btn"
          type="button"
          onClick={() => onStartMode('daily')}
          className="btn-primary-tactile flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl px-5 py-4 text-left"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
              {isDailyCompletedToday ? (
                <Check className="h-5 w-5 stroke-[2.5]" />
              ) : (
                <Calendar className="h-5 w-5" />
              )}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight">
                  Daily Challenge #{dailyNumber}
                </span>
                {isDailyCompletedToday && (
                  <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase">
                    Done
                  </span>
                )}
              </div>
              <p className="text-xs text-white/85">
                {isDailyCompletedToday
                  ? 'Replay today’s 5 curated puzzles'
                  : '5 curated puzzles · SEE, THINK & CRACK'}
              </p>
            </div>
          </div>
          <ArrowRight className="h-5 w-5 shrink-0 opacity-90" />
        </button>

        {/* Secondary Action: Quick Run */}
        <button
          id="play-quick-run-btn"
          type="button"
          onClick={() => onStartMode('quick')}
          className="outlier-tile outlier-tile-interactive flex w-full cursor-pointer items-center justify-between rounded-2xl px-5 py-3.5 text-left"
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              <Play className="h-4 w-4 fill-current" />
            </span>
            <div>
              <span className="text-sm font-bold tracking-tight">Quick Run</span>
              <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                5 fresh mixed puzzles · Progressive arc
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4" style={{ color: 'var(--ink-muted)' }} />
        </button>

        {/* Compact Family Selector Strip with Mastery Bars */}
        <section aria-label="Practice by Challenge Family" className="pt-1">
          <div className="mb-2 flex items-center justify-between px-0.5">
            <span
              className="text-[11px] font-bold tracking-[0.12em] uppercase"
              style={{ color: 'var(--ink-muted)' }}
            >
              Focus by Family
            </span>
            <span className="font-mono-num text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
              {uniqueSolved}/{totalCatalog} solved
              {overallAccuracy !== null ? ` · ${overallAccuracy}%` : ''}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {FAMILY_META.map(({ family, label, icon: Icon, colorVar, softVar }) => {
              const familyPuzzles = PUZZLES.filter((p) => p.family === family);
              const solvedCount = familyPuzzles.filter((p) =>
                progress.solvedPuzzleIds.includes(p.id)
              ).length;
              const pct = Math.round((solvedCount / familyPuzzles.length) * 100);

              return (
                <button
                  key={family}
                  id={`play-family-${family.toLowerCase()}`}
                  type="button"
                  onClick={() => onStartMode(family)}
                  className="outlier-tile outlier-tile-interactive flex cursor-pointer flex-col gap-2.5 rounded-2xl p-3 text-left"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-lg"
                      style={{ backgroundColor: softVar, color: colorVar }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span
                      className="font-mono-num text-[11px] font-semibold"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {solvedCount}/{familyPuzzles.length}
                    </span>
                  </div>

                  <div>
                    <div
                      className="text-xs font-bold tracking-[0.08em]"
                      style={{ color: colorVar }}
                    >
                      {label}
                    </div>
                    <div
                      className="mt-1.5 h-1 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: colorVar }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
