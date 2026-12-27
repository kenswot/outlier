import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Home, RotateCcw, Share2 } from 'lucide-react';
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
      subtitle: 'Every single outlier spotted cleanly.',
    };
  }
  if (accuracy >= 80) {
    return {
      title: 'Sharp instincts.',
      subtitle: 'Strong pattern recognition across the run.',
    };
  }
  if (accuracy >= 60) {
    return {
      title: 'Solid read.',
      subtitle: 'You caught most of the hidden rules.',
    };
  }
  return {
    title: 'Good warmup.',
    subtitle: 'Every revealed pattern sharpens what you notice next.',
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
      ? `Daily #${getDailyChallengeNumber(result.dailyKey)}`
      : result.mode === 'quick'
        ? 'Quick Run'
        : `${result.mode} Focus`;

  const handleShare = async () => {
    const summary = buildShareSummary(result);
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  return (
    <motion.main
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      className="mx-auto flex min-h-[calc(100dvh-60px)] w-full max-w-lg flex-col justify-between px-5 pt-4 pb-8"
    >
      <div className="space-y-5">
        <div>
          <span
            className="text-[11px] font-bold tracking-[0.14em] uppercase"
            style={{ color: 'var(--accent-primary)' }}
          >
            {modeLabel} Complete
          </span>
          <h1 className="font-display mt-1 text-4xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            {subtitle}
          </p>
        </div>

        {/* Shareable Visual Result Artifact Card */}
        <section className="outlier-card rounded-3xl p-5" aria-label="Run summary">
          {/* Visual Pattern Mosaic */}
          <div className="flex items-center justify-between gap-2 pb-4" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
            <div className="flex items-center gap-2">
              {result.attempts.map((a, i) => (
                <span
                  key={`${a.puzzleId}-${i}`}
                  title={`${a.family}: ${a.isCorrect ? 'Correct' : 'Missed'}`}
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-[10px] font-bold tracking-wider"
                  style={{
                    backgroundColor: a.isCorrect
                      ? 'var(--state-correct)'
                      : 'var(--state-incorrect-soft)',
                    color: a.isCorrect ? 'var(--state-correct-ink)' : 'var(--state-incorrect)',
                    border: a.isCorrect ? 'none' : '1.5px solid var(--state-incorrect-border)',
                  }}
                >
                  {a.family[0]}
                </span>
              ))}
            </div>
            <span className="font-mono-num text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
              {result.correctCount}/{result.totalCount}
            </span>
          </div>

          {/* 3-Metric Strip */}
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="font-mono-num text-2xl font-semibold sm:text-3xl" id="results-score">
                {result.totalScore}
              </div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                Points
              </div>
            </div>
            <div>
              <div className="font-mono-num text-2xl font-semibold sm:text-3xl" id="results-accuracy">
                {result.accuracy}%
              </div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                Accuracy
              </div>
            </div>
            <div>
              <div className="font-mono-num text-2xl font-semibold sm:text-3xl" id="results-time">
                {formatDuration(result.totalTimeMs)}
              </div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                Pace
              </div>
            </div>
          </div>
        </section>

        {/* Compact Rule Recap */}
        <section aria-label="Puzzle breakdown">
          <div className="space-y-1.5">
            {result.attempts.map((attempt, idx) => {
              const puzzle = PUZZLES.find((p) => p.id === attempt.puzzleId);
              return (
                <div
                  key={`${attempt.puzzleId}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-xl px-3 py-2"
                  style={{ backgroundColor: 'var(--bg-surface)' }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor: attempt.isCorrect
                          ? 'var(--state-correct)'
                          : 'var(--state-incorrect)',
                      }}
                    />
                    <span
                      className="font-mono-num shrink-0 text-[10px] font-bold tracking-wider"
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
                    {attempt.isCorrect ? `+${attempt.pointsEarned}` : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Thumb-Zone Actions */}
      <div className="mt-6 flex flex-col gap-2.5">
        <button
          id="results-play-again-btn"
          type="button"
          onClick={() => onReplay(result.mode === 'daily' ? 'quick' : result.mode)}
          className="btn-primary-tactile inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-semibold"
        >
          <RotateCcw className="h-4 w-4" />
          <span>{result.mode === 'daily' ? 'Play a Quick Run' : 'Play Again'}</span>
        </button>

        <div className="grid grid-cols-2 gap-2.5">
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
                <span>Share Pattern</span>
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
