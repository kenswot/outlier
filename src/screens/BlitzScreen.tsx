import { Flame, Timer, Trophy, Zap } from 'lucide-react';
import type { PlayerProgress } from '../types/puzzle';

interface BlitzScreenProps {
  progress: PlayerProgress;
  onStartBlitz: () => void;
}

export function BlitzScreen({ progress, onStartBlitz }: BlitzScreenProps) {
  return (
    <main className="mx-auto w-full max-w-lg px-4 pt-3 pb-24">
      <section className="outlier-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase"
              style={{ color: 'var(--world-patterns)' }}
            >
              Timed Arcade · 60 Seconds
            </span>
            <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">
              Blitz Mode
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              Rapid-fire puzzles with progressive difficulty. Every tap flashes instant proof and
              flows straight into the next challenge—how many can you spot in 60 seconds?
            </p>
          </div>

          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--world-patterns-soft)',
              color: 'var(--world-patterns)',
            }}
          >
            <Zap className="h-6 w-6 fill-current" />
          </span>
        </div>

        {/* Blitz Rules Pills */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-2xl p-3 text-center" style={{ backgroundColor: 'var(--bg-stage)' }}>
            <Timer className="mx-auto h-4 w-4" style={{ color: 'var(--ink-secondary)' }} />
            <div className="font-mono-num mt-1 text-xs font-bold">60 sec</div>
            <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              Countdown
            </div>
          </div>
          <div className="rounded-2xl p-3 text-center" style={{ backgroundColor: 'var(--bg-stage)' }}>
            <Flame className="mx-auto h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            <div className="font-mono-num mt-1 text-xs font-bold">Streaks</div>
            <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              Up to +100
            </div>
          </div>
          <div className="rounded-2xl p-3 text-center" style={{ backgroundColor: 'var(--bg-stage)' }}>
            <Trophy className="mx-auto h-4 w-4" style={{ color: 'var(--star-gold)' }} />
            <div className="font-mono-num mt-1 text-xs font-bold">8+ Solved</div>
            <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              Blitz Badge
            </div>
          </div>
        </div>

        <button
          id="start-blitz-btn"
          type="button"
          onClick={onStartBlitz}
          className="btn-primary-tactile mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-semibold"
        >
          <Zap className="h-4 w-4 fill-current" />
          <span>Start 60-Second Blitz</span>
        </button>
      </section>

      {/* Personal Bests */}
      <section className="mt-4 grid grid-cols-3 gap-2.5" aria-label="Blitz personal records">
        <div className="outlier-card rounded-2xl p-4 text-center">
          <div className="font-mono-num text-2xl font-bold">
            {progress.blitzBestScore > 0 ? progress.blitzBestScore : '—'}
          </div>
          <div className="mt-0.5 text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Best Score
          </div>
        </div>

        <div className="outlier-card rounded-2xl p-4 text-center">
          <div className="font-mono-num text-2xl font-bold">
            {progress.blitzBestSolved > 0 ? progress.blitzBestSolved : '—'}
          </div>
          <div className="mt-0.5 text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Most Solved
          </div>
        </div>

        <div className="outlier-card rounded-2xl p-4 text-center">
          <div className="font-mono-num text-2xl font-bold">{progress.blitzRunsPlayed}</div>
          <div className="mt-0.5 text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Runs Played
          </div>
        </div>
      </section>
    </main>
  );
}
