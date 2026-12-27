import { useState } from 'react';
import { ArrowRight, Calendar, Check, Clock, Flame, Share2, Trophy } from 'lucide-react';
import { analyticsEngine } from '../engine/analyticsEngine';
import { getTimeUntilUtcDailyReset } from '../engine/leagueEngine';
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

/**
 * Focused Daily Ritual screen — ONE primary purpose: Today's globally shared
 * UTC 5-puzzle Daily Outlier, streak momentum, and 14-day history.
 */
export function DailyScreen({ progress, dailyKey, onStartDaily }: DailyScreenProps) {
  const [copied, setCopied] = useState(false);
  const dailyNumber = getDailyChallengeNumber(dailyKey);
  const todayRecord = progress.dailyRecords[dailyKey];
  const recentKeys = getRecentDailyKeys(14);
  const resetIn = getTimeUntilUtcDailyReset();
  const totalDailies = Object.keys(progress.dailyRecords).length;

  const handleShareToday = async () => {
    if (!todayRecord) return;
    const text = `OUTLIER Daily #${dailyNumber} (${dailyKey} UTC)\n${todayRecord.correctCount}/${todayRecord.totalCount} solved · ${todayRecord.score} pts · ${formatDuration(todayRecord.timeMs)}\nEveryone sees the obvious. Spot what doesn't belong.`;
    analyticsEngine.track('share_clicked', { kind: 'daily_card', dailyKey });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <main className="mx-auto w-full max-w-lg space-y-5 px-4 pt-3 pb-24">
      {/* Primary Daily Focus */}
      <section className="outlier-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase"
                style={{ color: 'var(--accent-primary)' }}
              >
                Daily Outlier · #{dailyNumber}
              </span>
              <span
                className="font-mono-num inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <Clock className="h-3 w-3" />
                {resetIn} UTC
              </span>
            </div>
            <h1 className="font-display mt-1.5 text-3xl font-semibold tracking-tight sm:text-4xl">
              Today’s Five
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              One globally shared 5-puzzle set for {dailyKey} UTC—spanning Observation, Connections,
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

        {/* Single Unmistakable Primary Action */}
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            id="play-daily-btn"
            type="button"
            onClick={onStartDaily}
            className="btn-primary-tactile inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-semibold"
          >
            <span>{todayRecord ? 'Replay Today’s Daily' : 'Play Today’s Daily'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          {todayRecord && (
            <button
              id="share-daily-card-btn"
              type="button"
              onClick={handleShareToday}
              className="outlier-tile outlier-tile-interactive inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3 text-xs font-semibold"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" style={{ color: 'var(--state-correct)' }} />
                  <span>Daily Card Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4" />
                  <span>Share Today’s Result</span>
                </>
              )}
            </button>
          )}
        </div>
      </section>

      {/* Streak Strip (Editorial, non-card-heavy) */}
      <section
        className="grid grid-cols-3 divide-x rounded-2xl border py-3.5 text-center"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
        aria-label="Daily streak metrics"
      >
        <div className="px-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-center gap-1">
            <Flame className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            <span className="font-mono-num text-xl font-bold">{progress.currentDailyStreak}</span>
          </div>
          <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
            Current Streak
          </div>
        </div>
        <div className="px-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-center gap-1">
            <Trophy className="h-4 w-4" style={{ color: 'var(--star-gold)' }} />
            <span className="font-mono-num text-xl font-bold">{progress.longestDailyStreak}</span>
          </div>
          <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
            Best Streak
          </div>
        </div>
        <div className="px-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="font-mono-num text-xl font-bold">{totalDailies}</div>
          <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
            Days Cleared
          </div>
        </div>
      </section>

      {/* 14-Day UTC Calendar History */}
      <section className="outlier-stage rounded-3xl p-4" aria-label="14-day UTC history">
        <div className="mb-3 flex items-center justify-between px-1">
          <h2
            className="text-[11px] font-bold tracking-[0.12em] uppercase"
            style={{ color: 'var(--ink-muted)' }}
          >
            Last 14 UTC Days
          </h2>
          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            Resets 00:00 UTC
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
                title={`${key} UTC${done ? ' · Completed' : ''}`}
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
