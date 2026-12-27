import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Crown,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
} from 'lucide-react';
import { ACHIEVEMENTS, getPlayerRank } from '../data/achievements';
import { LEVELS, getLevelById } from '../data/worlds';
import { isLevelUnlocked } from '../engine/progressionEngine';
import {
  buildShareSummary,
  formatDuration,
  getDailyChallengeNumber,
} from '../engine/puzzleEngine';
import type { PlayerProgress, SessionResult } from '../types/puzzle';

interface CompletionScreenProps {
  result: SessionResult;
  progress: PlayerProgress;
  reduceMotion: boolean;
  onNextLevel: (levelId: string) => void;
  onReplay: () => void;
  onBackToMap: () => void;
}

export function CompletionScreen({
  result,
  progress,
  reduceMotion,
  onNextLevel,
  onReplay,
  onBackToMap,
}: CompletionScreenProps) {
  const [copied, setCopied] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const currentLevel = result.levelId ? getLevelById(result.levelId) : undefined;
  const nextLevel = currentLevel
    ? LEVELS.find((l) => l.number === currentLevel.number + 1)
    : undefined;
  const canContinueNext = Boolean(nextLevel && isLevelUnlocked(nextLevel.id, progress));

  const prevRank = getPlayerRank(result.previousXp);
  const newRank = getPlayerRank(result.newXp);
  const leveledUpRank = newRank.level > prevRank.level;

  const isJourney = result.mode === 'journey';
  const passedJourney = isJourney && result.starsEarned >= 1;

  const modeBadge =
    isJourney && currentLevel
      ? `Level ${currentLevel.number} · ${currentLevel.title}`
      : result.mode === 'daily' && result.dailyKey
        ? `Daily Outlier #${getDailyChallengeNumber(result.dailyKey)}`
        : result.mode === 'blitz'
          ? '60-Second Blitz Complete'
          : result.friendSeed
            ? `Friend Challenge · ${result.friendSeed}`
            : 'Run Complete';

  const headline =
    result.worldClearedName
      ? `${result.worldClearedName} Mastered!`
      : result.chapterClearedTitle
        ? `Chapter Cleared!`
        : isJourney
          ? result.starsEarned === 3
            ? 'Flawless Discovery.'
            : result.starsEarned === 2
              ? 'Sharp Progression.'
              : result.starsEarned === 1
                ? 'Level Cleared.'
                : 'Almost There.'
          : result.accuracy === 100
            ? 'Unmistakable Eye.'
            : result.accuracy >= 70
              ? 'Strong Instincts.'
              : 'Good Warmup.';

  const handleShare = async () => {
    const summary = buildShareSummary(result);
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <motion.main
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, ease: 'easeOut' }}
      className="mx-auto w-full max-w-lg px-4 pt-4 pb-10"
    >
      {/* Header + Animated Star Reveal */}
      <section className="text-center">
        <span
          className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase"
          style={{ color: 'var(--accent-primary)' }}
        >
          {modeBadge}
        </span>

        {isJourney && (
          <div className="mt-3 flex items-center justify-center gap-2.5" aria-label={`${result.starsEarned} of 3 stars earned`}>
            {[1, 2, 3].map((starIndex) => {
              const earned = starIndex <= result.starsEarned;
              return (
                <motion.div
                  key={starIndex}
                  initial={reduceMotion ? false : { scale: 0.4, opacity: 0, rotate: -18 }}
                  animate={{ scale: 1, opacity: 1, rotate: 0 }}
                  transition={{ delay: 0.12 * starIndex, type: 'spring', stiffness: 320, damping: 18 }}
                >
                  <Star
                    className={`h-10 w-10 ${earned ? 'fill-current' : ''}`}
                    style={{
                      color: earned ? 'var(--star-gold)' : 'var(--border-strong)',
                    }}
                  />
                </motion.div>
              );
            })}
          </div>
        )}

        <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          {headline}
        </h1>
      </section>

      {/* Milestone Celebrations (World / Chapter / Next Level Unlock) */}
      {(result.worldClearedName || result.chapterClearedTitle || result.levelUnlockedId) && (
        <section className="mt-4 space-y-2">
          {result.worldClearedName && (
            <div
              className="flex items-center gap-3 rounded-2xl border p-3.5"
              style={{
                backgroundColor: 'var(--world-mastery-soft)',
                borderColor: 'var(--world-mastery)',
              }}
            >
              <Crown className="h-5 w-5 shrink-0" style={{ color: 'var(--world-mastery)' }} />
              <div className="text-xs font-semibold">
                World Completed: <strong>{result.worldClearedName}</strong> (+150 XP bonus)
              </div>
            </div>
          )}

          {result.chapterClearedTitle && (
            <div
              className="flex items-center gap-3 rounded-2xl border p-3.5"
              style={{
                backgroundColor: 'var(--state-correct-soft)',
                borderColor: 'var(--state-correct-border)',
              }}
            >
              <Sparkles className="h-5 w-5 shrink-0" style={{ color: 'var(--state-correct)' }} />
              <div className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Chapter Cleared: <strong>{result.chapterClearedTitle}</strong>
              </div>
            </div>
          )}

          {result.levelUnlockedId && nextLevel && (
            <div
              className="flex items-center justify-between gap-2 rounded-2xl border px-4 py-2.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                Unlocked next:
              </span>
              <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--accent-primary)' }}>
                Level {nextLevel.number} · {nextLevel.title}
              </span>
            </div>
          )}
        </section>
      )}

      {/* Primary Metrics & XP Progress Card */}
      <section className="outlier-card mt-4 rounded-3xl p-5" aria-label="Performance summary">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="font-mono-num text-2xl font-bold sm:text-3xl" id="results-score">
              {result.totalScore}
            </div>
            <div className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Score
            </div>
          </div>
          <div>
            <div className="font-mono-num text-2xl font-bold sm:text-3xl" id="results-accuracy">
              {result.accuracy}%
            </div>
            <div className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              {result.correctCount}/{result.totalCount} Correct
            </div>
          </div>
          <div>
            <div className="font-mono-num text-2xl font-bold sm:text-3xl" id="results-time">
              {formatDuration(result.totalTimeMs)}
            </div>
            <div className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Time
            </div>
          </div>
        </div>

        {/* XP Gain & Player Rank Bar */}
        <div className="mt-4 pt-4" style={{ borderTop: '1px solid var(--border-subtle)' }}>
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold">
              Lv.{newRank.level} · {newRank.title}
              {leveledUpRank && (
                <span
                  className="ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase text-white"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  Rank Up!
                </span>
              )}
            </span>
            <div className="flex items-center gap-2">
              {result.leaguePointsEarned > 0 && (
                <span className="font-mono-num font-bold" style={{ color: 'var(--star-gold)' }}>
                  +{result.leaguePointsEarned} League
                </span>
              )}
              <span className="font-mono-num font-bold" style={{ color: 'var(--state-correct)' }}>
                +{result.xpEarned} XP
              </span>
            </div>
          </div>
          <div
            className="mt-2 h-2 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
          >
            <motion.div
              initial={reduceMotion ? false : { width: `${prevRank.progressPct}%` }}
              animate={{ width: `${newRank.progressPct}%` }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
              className="h-full rounded-full"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            />
          </div>
        </div>
      </section>

      {/* Newly Unlocked Achievements */}
      {result.newlyUnlockedAchievements.length > 0 && (
        <section className="mt-4 space-y-2" aria-label="Achievements unlocked">
          {result.newlyUnlockedAchievements.map((id) => {
            const def = ACHIEVEMENTS.find((a) => a.id === id);
            if (!def) return null;
            return (
              <div
                key={id}
                className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3"
                style={{
                  backgroundColor: 'var(--state-correct-soft)',
                  borderColor: 'var(--state-correct-border)',
                }}
              >
                <div className="flex items-center gap-2.5">
                  <Award className="h-5 w-5 shrink-0" style={{ color: 'var(--state-correct)' }} />
                  <div>
                    <div className="text-xs font-bold">Achievement: {def.title}</div>
                    <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                      {def.description}
                    </div>
                  </div>
                </div>
                <span className="font-mono-num shrink-0 text-xs font-bold" style={{ color: 'var(--state-correct)' }}>
                  +{def.xpBonus} XP
                </span>
              </div>
            );
          })}
        </section>
      )}

      {/* Review Answers Accordion */}
      {result.attempts.length > 0 && (
        <section className="mt-4">
          <button
            id="review-answers-toggle"
            type="button"
            onClick={() => setReviewOpen((o) => !o)}
            className="outlier-card flex w-full cursor-pointer items-center justify-between rounded-2xl px-4 py-3 text-left text-sm font-semibold"
          >
            <span className="inline-flex items-center gap-2">
              <BookOpen className="h-4 w-4" style={{ color: 'var(--ink-secondary)' }} />
              <span>Review Answers ({result.attempts.length})</span>
            </span>
            {reviewOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {reviewOpen && (
            <div className="mt-2 space-y-2">
              {result.attempts.map((attempt, idx) => {
                const puzzle = result.puzzles[idx];
                if (!puzzle) return null;
                const selectedOpt = puzzle.options.find((o) => o.id === attempt.selectedOptionId);
                const correctOpt = puzzle.options.find((o) =>
                  puzzle.correctOptionIds.includes(o.id)
                );
                return (
                  <div
                    key={`${attempt.puzzleId}-${idx}`}
                    className="rounded-2xl border p-3.5 text-left"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: attempt.isCorrect
                        ? 'var(--state-correct-border)'
                        : 'var(--state-incorrect-border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[11px] font-bold" style={{ color: 'var(--ink-muted)' }}>
                        #{idx + 1} · {puzzle.ruleTag}
                      </span>
                      <span
                        className="font-mono-num text-xs font-bold"
                        style={{
                          color: attempt.isCorrect ? 'var(--state-correct)' : 'var(--state-incorrect)',
                        }}
                      >
                        {attempt.isCorrect ? `+${attempt.pointsEarned}` : 'Missed'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold">{puzzle.prompt}</p>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold">
                      {selectedOpt && (
                        <span
                          style={{
                            color: attempt.isCorrect ? 'var(--state-correct)' : 'var(--state-incorrect)',
                          }}
                        >
                          Your answer: {selectedOpt.label}
                        </span>
                      )}
                      {correctOpt && !attempt.isCorrect && (
                        <span style={{ color: 'var(--state-correct)' }}>
                          Correct: {correctOpt.label}{' '}
                          {correctOpt.proofLabel ? `(${correctOpt.proofLabel})` : ''}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {puzzle.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Primary & Secondary Actions */}
      <div className="mt-6 flex flex-col gap-2.5">
        {isJourney && canContinueNext && nextLevel ? (
          <button
            id="completion-next-level-btn"
            type="button"
            onClick={() => onNextLevel(nextLevel.id)}
            className="btn-primary-tactile inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-semibold"
          >
            <span>Continue to Level {nextLevel.number}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            id="completion-replay-primary-btn"
            type="button"
            onClick={onReplay}
            className="btn-primary-tactile inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-semibold"
          >
            <RotateCcw className="h-4 w-4" />
            <span>
              {isJourney && !passedJourney ? 'Try Level Again' : 'Play Again'}
            </span>
          </button>
        )}

        <div className="grid grid-cols-3 gap-2">
          <button
            id="completion-replay-btn"
            type="button"
            onClick={onReplay}
            className="outlier-tile outlier-tile-interactive inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-3 py-3 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Replay</span>
          </button>

          <button
            id="results-share-btn"
            type="button"
            onClick={handleShare}
            className="outlier-tile outlier-tile-interactive inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-3 py-3 text-xs font-semibold"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" style={{ color: 'var(--state-correct)' }} />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </>
            )}
          </button>

          <button
            id="results-home-btn"
            type="button"
            onClick={onBackToMap}
            className="outlier-tile outlier-tile-interactive inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-3 py-3 text-xs font-semibold"
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Map</span>
          </button>
        </div>
      </div>
    </motion.main>
  );
}
