import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Flame, Sparkles } from 'lucide-react';
import type { ActiveFeedback } from '../hooks/useOutlierGame';
import type { Puzzle } from '../types/puzzle';

interface DiscoverySheetProps {
  puzzle: Puzzle;
  feedback: ActiveFeedback;
  isLastPuzzle: boolean;
  reduceMotion: boolean;
  onContinue: () => void;
}

export function DiscoverySheet({
  puzzle,
  feedback,
  isLastPuzzle,
  reduceMotion,
  onContinue,
}: DiscoverySheetProps) {
  const isCorrect = feedback.isCorrect;

  return (
    <motion.section
      role="status"
      aria-live="polite"
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.2, 0.85, 0.3, 1] }}
      className="w-full rounded-3xl border p-4 sm:p-5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: isCorrect ? 'var(--state-correct-border)' : 'var(--border-strong)',
        boxShadow: 'var(--shadow-sheet)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isCorrect ? (
            <CheckCircle2 className="h-5 w-5 shrink-0" style={{ color: 'var(--state-correct)' }} />
          ) : (
            <Sparkles className="h-5 w-5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
          )}
          <span
            className="font-display text-lg font-semibold tracking-tight"
            style={{ color: isCorrect ? 'var(--state-correct)' : 'var(--ink-primary)' }}
          >
            {isCorrect ? (feedback.streakCount >= 3 ? 'On a roll' : 'Sharp eye') : 'Look closer'}
          </span>
          <span
            className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            {puzzle.ruleTag}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {isCorrect && feedback.streakCount >= 2 && (
            <span
              className="font-mono-num inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              <Flame className="h-3 w-3" />
              {feedback.streakCount}
            </span>
          )}
          {isCorrect && (
            <span
              className="font-mono-num text-sm font-semibold"
              style={{ color: 'var(--state-correct)' }}
            >
              +{feedback.pointsEarned}
            </span>
          )}
        </div>
      </div>

      <p
        className="mt-2 text-sm leading-relaxed"
        style={{ color: 'var(--ink-secondary)' }}
      >
        {puzzle.explanation}
      </p>

      <button
        id="continue-puzzle-btn"
        type="button"
        onClick={onContinue}
        className="btn-primary-tactile mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold"
      >
        <span>{isLastPuzzle ? 'View Results' : 'Next Puzzle'}</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    </motion.section>
  );
}
