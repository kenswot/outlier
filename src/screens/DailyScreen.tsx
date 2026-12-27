import { ArrowRight, Calendar, Check, Flame, Trophy } from 'lucide-react';
import {
  formatDuration,
  getDailyChallengeNumber,
  getRecentDailyKeys,
} from '../engine/puzzleEngine';
import type { PlayerProgress } from '../types/puzzle';

interface DailyScreenProps {
  progress: PlayerProgress;
  dailyKey: string;
  onStartDaily: () => void;
}

export function DailyScreen({ progress, dailyKey, onStartDaily }: DailyScreenProps) {
  const dailyNumber = getDailyChallengeNumber(dailyKey);
  const todayRecord = progress.dailyRecords[dailyKey];
  const recentKeys = getRecentDailyKeys(14);
  const totalDailies = Object.keys(progress.dailyRecords).length;

  return (
    <main className="mx-auto w-full max-w-lg px-4 pt-3 pb-24">
      {/* Daily Hero Card */}
      <section className="outlier-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase"
              style={{ color: 'var(--accent-primary)' }}
            >
              Daily Outlier · {dailyKey}
            </span>
            <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">
              Edition #{dailyNumber}
            </h1>
            <p className="mt-1.5 text-sm" style={{ color: 'var(--ink-secondary)' }}>
              One reproducible 5-puzzle set for everyone today—spanning Observation, Connections,
              Logic, Patterns, and Deception.
            </p>
          </div>
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: todayRecord
                ? 'var(--state-correct-soft)'
                : 'var(--accent-primary-soft)',
              color: todayRecord ? 'var(--state-correct)' : 'var(--accent-primary)',
            }}
          >
            {todayRecord ? <Check className="h-6 w-6 stroke-[2.5]" /> : <Calendar className="h-6 w-6" />}
          </span>
        </div>

        {/* Today's Completed Result */}
        {todayRecord && (
          <div
            className="mt-4 grid grid-cols-3 gap-2 rounded-2xl p-3.5 text-center"
            style={{ backgroundColor: 'var(--bg-stage)' }}
          >
            <div>
              <div className="font-mono-num text-lg font-bold">{todayRecord.score}</div>
              <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                Best Score
              </div>
            </div>
            <div>
              <div className="font-mono-num text-lg font-bold">
                {todayRecord.correctCount}/{todayRecord.totalCount}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                Solved
              </div>
            </div>
            <div>
              <div className="font-mono-num text-lg font-bold">
                {formatDuration(todayRecord.timeMs)}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                Best Pace
              </div>
            </div>
          </div>
        )}

        <button
          id="play-daily-btn"
          type="button"
          onClick={onStartDaily}
          className="btn-primary-tactile mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-semibold"
        >
          <span>{todayRecord ? 'Replay Today’s Daily' : 'Play Today’s Daily'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>

      {/* Streak & Personal Records */}
      <section className="mt-4 grid grid-cols-3 gap-2.5" aria-label="Daily records">
        <div className="outlier-card rounded-2xl p-3.5 text-center">
          <div className="flex items-center justify-center gap-1">
            <Flame className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            <span className="font-mono-num text-xl font-bold">{progress.currentDailyStreak}</span>
          </div>
          <div className="mt-0.5 text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Current Streak
          </div>
        </div>

        <div className="outlier-card rounded-2xl p-3.5 text-center">
          <div className="flex items-center justify-center gap-1">
            <Trophy className="h-4 w-4" style={{ color: 'var(--star-gold)' }} />
            <span className="font-mono-num text-xl font-bold">{progress.longestDailyStreak}</span>
          </div>
          <div className="mt-0.5 text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Best Streak
          </div>
        </div>

        <div className="outlier-card rounded-2xl p-3.5 text-center">
          <div className="font-mono-num text-xl font-bold">{totalDailies}</div>
          <div className="mt-0.5 text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Days Cleared
          </div>
        </div>
      </section>

      {/* 14-Day Calendar History */}
      <section className="outlier-stage mt-4 rounded-3xl p-4" aria-label="14-day history">
        <div className="mb-3 flex items-center justify-between px-1">
          <h2
            className="text-[11px] font-bold tracking-[0.12em] uppercase"
            style={{ color: 'var(--ink-muted)' }}
          >
            Last 14 Days
          </h2>
          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            Consistent daily seed
          </span>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {recentKeys.map((key) => {
            const done = Boolean(progress.dailyRecords[key]);
            const isToday = key === dailyKey;
            const dayNum = Number(key.slice(-2));

            return (
              <div
                key={key}
                title={`${key}${done ? ' · Completed' : ''}`}
                className="font-mono-num flex aspect-square flex-col items-center justify-center rounded-xl text-xs font-bold"
                style={{
                  backgroundColor: done ? 'var(--state-correct)' : 'var(--bg-surface)',
                  color: done ? 'var(--state-correct-ink)' : 'var(--ink-secondary)',
                  border: isToday
                    ? '2px solid var(--accent-primary)'
                    : '1px solid var(--border-subtle)',
                }}
              >
                {dayNum}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
