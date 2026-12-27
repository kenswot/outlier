import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, CheckCircle2, Home, RotateCcw, Share2, XCircle } from 'lucide-react';
import { PUZZLES } from '../data/puzzles';
import {
  buildShareSummary,
  formatDuration,
  getDailyChallengeNumber,
} from '../engine/puzzleEngine';
import type { GameMode, SessionResult } from '../types/puzzle';

interface ResultsScreenProps {
  result: SessionResult;
  reduceMotion: boolean;
  onReplay: (mode: GameMode) => void;
  onGoHome: () => void;
}

function getPerformanceHeadline(accuracy: number): { title: string; subtitle: string } {
  if (accuracy === 100) {
    return {
      title: 'Unmistakable eye.',
      subtitle: 'You spotted every single outlier without a misstep.',
    };
  }
  if (accuracy >= 80) {
    return {
      title: 'Sharp instincts.',
      subtitle: 'Strong pattern recognition across the board.',
    };
  }
  if (accuracy >= 60) {
    return {
      title: 'Solid read.',
      subtitle: 'You caught most of the hidden rules—a few clever traps slipped by.',
    };
  }
  return {
    title: 'Good warmup.',
    subtitle: 'Every missed rule sharpens what you notice next time.',
  };
}

export function ResultsScreen({
  result,
  reduceMotion,
  onReplay,
  onGoHome,
}: ResultsScreenProps) {
  const [copied, setCopied] = useState(false);
  const { title, subtitle } = getPerformanceHeadline(result.accuracy);

  const modeLabel =
    result.mode === 'daily' && result.dailyKey
      ? `Daily Challenge #${getDailyChallengeNumber(result.dailyKey)}`
      : result.mode === 'quick'
        ? 'Quick Run'
        : `${result.mode} Practice`;

  const handleShare = async () => {
    const summary = buildShareSummary(result);
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard fallback not available
    }
  };

  return (
    <motion.main
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      className="mx-auto w-full max-w-xl px-5 pt-6 pb-12"
    >
      <div className="text-left">
        <span
          className="text-xs font-bold tracking-[0.12em] uppercase"
          style={{ color: 'var(--accent-primary)' }}
        >
          {modeLabel} Complete
        </span>
        <h1 className="font-display mt-1.5 text-4xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1.5 text-[15px]" style={{ color: 'var(--ink-secondary)' }}>
          {subtitle}
        </p>
      </div>

      {/* Primary Metrics */}
      <section
        className="outlier-card mt-6 grid grid-cols-3 divide-x rounded-2xl py-5"
        style={{ borderColor: 'var(--border-subtle)' }}
        aria-label="Run summary"
      >
        <div className="px-3 text-center" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="font-mono-num text-2xl font-semibold sm:text-3xl" id="results-score">
            {result.totalScore}
          </div>
          <div className="mt-0.5 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Points
          </div>
        </div>

        <div className="px-3 text-center" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="font-mono-num text-2xl font-semibold sm:text-3xl" id="results-accuracy">
            {result.accuracy}%
          </div>
          <div className="mt-0.5 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
            {result.correctCount}/{result.totalCount} Correct
          </div>
        </div>

        <div className="px-3 text-center" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="font-mono-num text-2xl font-semibold sm:text-3xl" id="results-time">
            {formatDuration(result.totalTimeMs)}
          </div>
          <div className="mt-0.5 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Time
          </div>
        </div>
      </section>

      {/* Puzzle-by-Puzzle Breakdown */}
      <section className="mt-6" aria-label="Puzzle breakdown">
        <h2
          className="mb-3 text-xs font-bold tracking-[0.12em] uppercase"
          style={{ color: 'var(--ink-muted)' }}
        >
          Round Breakdown
        </h2>
        <div className="space-y-2">
          {result.attempts.map((attempt, idx) => {
            const puzzle = PUZZLES.find((p) => p.id === attempt.puzzleId);
            return (
              <div
                key={`${attempt.puzzleId}-${idx}`}
                className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {attempt.isCorrect ? (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0"
                      style={{ color: 'var(--state-correct)' }}
                    />
                  ) : (
                    <XCircle
                      className="h-4 w-4 shrink-0"
                      style={{ color: 'var(--state-incorrect)' }}
                    />
                  )}
                  <span
                    className="font-mono-num shrink-0 text-[11px] font-semibold"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {attempt.family}
                  </span>
                  <span className="truncate text-sm font-medium">
                    {puzzle?.ruleTag ?? attempt.puzzleId}
                  </span>
                </div>

                <span
                  className="font-mono-num shrink-0 text-xs font-semibold"
                  style={{
                    color: attempt.isCorrect ? 'var(--state-correct)' : 'var(--ink-muted)',
                  }}
                >
                  {attempt.isCorrect ? `+${attempt.pointsEarned}` : '0'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Actions */}
      <div className="mt-7 flex flex-col gap-3">
        <button
          id="results-play-again-btn"
          type="button"
          onClick={() => onReplay(result.mode === 'daily' ? 'quick' : result.mode)}
          className="btn-primary-tactile inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-semibold"
        >
          <RotateCcw className="h-4 w-4" />
          <span>{result.mode === 'daily' ? 'Play a Quick Run' : 'Play Again'}</span>
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            id="results-share-btn"
            type="button"
            onClick={handleShare}
            className="outlier-tile outlier-tile-interactive inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-semibold"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" style={{ color: 'var(--state-correct)' }} />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" />
                <span>Share Result</span>
              </>
            )}
          </button>

          <button
            id="results-home-btn"
            type="button"
            onClick={onGoHome}
            className="outlier-tile outlier-tile-interactive inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-semibold"
          >
            <Home className="h-4 w-4" />
            <span>Home</span>
          </button>
        </div>
      </div>
    </motion.main>
  );
}
