import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import type { ActiveFeedback } from '../hooks/useOutlierGame';
import type { Puzzle } from '../types/puzzle';

interface FeedbackBannerProps {
  puzzle: Puzzle;
  feedback: ActiveFeedback;
  isLastPuzzle: boolean;
  reduceMotion: boolean;
  onContinue: () => void;
}

export function FeedbackBanner({
  puzzle,
  feedback,
  isLastPuzzle,
  reduceMotion,
  onContinue,
}: FeedbackBannerProps) {
  const isCorrect = feedback.isCorrect;

  return (
    <motion.section
      role="status"
      aria-live="polite"
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="mt-5 rounded-2xl border p-4 sm:p-5"
      style={{
        backgroundColor: isCorrect ? 'var(--state-correct-soft)' : 'var(--state-incorrect-soft)',
        borderColor: isCorrect ? 'var(--state-correct-border)' : 'var(--state-incorrect-border)',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          {isCorrect ? (
            <CheckCircle2 className="h-5 w-5 shrink-0" style={{ color: 'var(--state-correct)' }} />
          ) : (
            <XCircle className="h-5 w-5 shrink-0" style={{ color: 'var(--state-incorrect)' }} />
          )}
          <span
            className="text-base font-bold tracking-tight"
            style={{ color: isCorrect ? 'var(--state-correct)' : 'var(--state-incorrect)' }}
          >
            {isCorrect ? 'Sharp eye' : 'Not quite'}
          </span>
          <span
            className="rounded-md px-2 py-0.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--ink-secondary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            {puzzle.ruleTag}
          </span>
        </div>

        {isCorrect && (
          <span
            className="font-mono-num shrink-0 text-sm font-semibold"
            style={{ color: 'var(--state-correct)' }}
          >
            +{feedback.pointsEarned} pts
          </span>
        )}
      </div>

      <p
        className="mt-2.5 text-sm leading-relaxed sm:text-[15px]"
        style={{ color: 'var(--ink-primary)' }}
      >
        {puzzle.explanation}
      </p>

      <div className="mt-4 flex justify-end">
        <button
          id="continue-puzzle-btn"
          type="button"
          onClick={onContinue}
          className="btn-primary-tactile inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold sm:w-auto"
        >
          <span>{isLastPuzzle ? 'See Results' : 'Next Puzzle'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </motion.section>
  );
}
