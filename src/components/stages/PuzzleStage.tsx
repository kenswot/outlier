import { motion } from 'framer-motion';
import { Check, Filter, X } from 'lucide-react';
import type { ActiveFeedback } from '../../hooks/useOutlierGame';
import type { Puzzle, PuzzleOption } from '../../types/puzzle';
import { SeeVisual } from '../visuals/SeeVisual';

export type SpecimenState = 'idle' | 'correct' | 'incorrect' | 'reveal-correct' | 'dimmed';

interface PuzzleStageProps {
  puzzle: Puzzle;
  feedback: ActiveFeedback | null;
  reduceMotion: boolean;
  onSelectOption: (optionId: string) => void;
}

function getSpecimenState(
  puzzle: Puzzle,
  optionId: string,
  feedback: ActiveFeedback | null
): SpecimenState {
  if (!feedback) return 'idle';
  const isCorrectOption = puzzle.correctOptionIds.includes(optionId);
  const isSelected = feedback.selectedOptionId === optionId;

  if (isSelected && feedback.isCorrect) return 'correct';
  if (isSelected && !feedback.isCorrect) return 'incorrect';
  if (!feedback.isCorrect && isCorrectOption) return 'reveal-correct';
  return 'dimmed';
}

function getStateStyle(state: SpecimenState, keepOpaque = false): React.CSSProperties {
  if (state === 'correct' || state === 'reveal-correct') {
    return {
      backgroundColor: 'var(--state-correct-soft)',
      borderColor: 'var(--state-correct)',
      boxShadow: '0 2px 0 var(--state-correct-border)',
    };
  }
  if (state === 'incorrect') {
    return {
      backgroundColor: 'var(--state-incorrect-soft)',
      borderColor: 'var(--state-incorrect)',
      boxShadow: '0 2px 0 var(--state-incorrect-border)',
    };
  }
  if (state === 'dimmed') {
    return keepOpaque
      ? { backgroundColor: 'var(--bg-surface-subtle)', color: 'var(--ink-muted)' }
      : { opacity: 0.58 };
  }
  return {};
}

function ProofPill({
  option,
  isOutlier,
  reduceMotion,
}: {
  option: PuzzleOption;
  isOutlier: boolean;
  reduceMotion: boolean;
}) {
  if (!option.proofLabel) return null;
  return (
    <motion.span
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="font-mono-num inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold"
      style={{
        backgroundColor: isOutlier ? 'var(--state-correct)' : 'var(--bg-surface-subtle)',
        color: isOutlier ? 'var(--state-correct-ink)' : 'var(--ink-secondary)',
      }}
    >
      {option.proofLabel}
    </motion.span>
  );
}

export function PuzzleStage({
  puzzle,
  feedback,
  reduceMotion,
  onSelectOption,
}: PuzzleStageProps) {
  const revealed = Boolean(feedback);

  // =========================================================================
  // 1. OPTICAL 3x3 FIELD (OBSERVATION)
  // =========================================================================
  if (puzzle.layout === 'optical-3x3') {
    return (
      <div
        className="outlier-stage mx-auto w-full max-w-[360px] rounded-3xl p-3 sm:p-4"
        role="group"
        aria-label="Optical field puzzle"
      >
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          {puzzle.options.map((option, idx) => {
            const state = getSpecimenState(puzzle, option.id, feedback);
            const isOutlier = puzzle.correctOptionIds.includes(option.id);
            return (
              <motion.button
                key={option.id}
                id={`puzzle-tile-${option.id}`}
                type="button"
                disabled={revealed}
                onClick={() => onSelectOption(option.id)}
                aria-label={`Cell ${idx + 1}: ${option.label}`}
                style={getStateStyle(state)}
                animate={
                  !reduceMotion && state === 'incorrect'
                    ? { x: [0, -5, 5, -3, 3, 0] }
                    : !reduceMotion && (state === 'correct' || state === 'reveal-correct')
                      ? { scale: [1, 1.04, 1] }
                      : { x: 0, scale: 1 }
                }
                transition={{ duration: 0.24 }}
                className={[
                  'outlier-tile relative flex aspect-square items-center justify-center rounded-2xl p-2',
                  !revealed ? 'outlier-tile-interactive cursor-pointer' : 'cursor-default',
                ].join(' ')}
              >
                {option.visual && (
                  <SeeVisual visual={option.visual} revealed={revealed && isOutlier} compact />
                )}
                {(state === 'correct' || state === 'reveal-correct') && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full"
                    style={{ backgroundColor: 'var(--state-correct)', color: 'var(--state-correct-ink)' }}
                  >
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                )}
                {state === 'incorrect' && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full"
                    style={{ backgroundColor: 'var(--state-incorrect)', color: '#FFFFFF' }}
                  >
                    <X className="h-3 w-3 stroke-[3]" />
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. INTERACTIVE SEQUENCE RAIL (PATTERNS)
  // =========================================================================
  if (puzzle.layout === 'sequence-rail') {
    return (
      <div
        className="outlier-stage w-full rounded-3xl px-3 py-6 sm:px-5 sm:py-8"
        role="group"
        aria-label="Number sequence rail"
      >
        <div className="relative flex items-start justify-between gap-1.5 sm:gap-2.5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-8 right-6 left-6 h-[2.5px] rounded-full sm:top-9"
            style={{ backgroundColor: 'var(--border-strong)', opacity: 0.55 }}
          />

          {puzzle.options.map((option, idx) => {
            const state = getSpecimenState(puzzle, option.id, feedback);
            const isOutlier = puzzle.correctOptionIds.includes(option.id);
            return (
              <div key={option.id} className="relative z-10 flex flex-1 flex-col items-center gap-2">
                <motion.button
                  id={`puzzle-tile-${option.id}`}
                  type="button"
                  disabled={revealed}
                  onClick={() => onSelectOption(option.id)}
                  aria-label={`Sequence term ${idx + 1}: ${option.label}`}
                  style={getStateStyle(state, true)}
                  animate={
                    !reduceMotion && state === 'incorrect'
                      ? { x: [0, -5, 5, -3, 3, 0] }
                      : !reduceMotion && (state === 'correct' || state === 'reveal-correct')
                        ? { y: [0, -5, 0] }
                        : { x: 0, y: 0 }
                  }
                  transition={{ duration: 0.24 }}
                  className={[
                    'outlier-tile font-mono-num relative flex h-16 w-full max-w-[68px] items-center justify-center rounded-2xl text-xl font-bold sm:h-[72px] sm:max-w-[78px] sm:text-2xl',
                    !revealed ? 'outlier-tile-interactive cursor-pointer' : 'cursor-default',
                  ].join(' ')}
                >
                  <span>{option.label}</span>
                  {(state === 'correct' || state === 'reveal-correct') && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full"
                      style={{ backgroundColor: 'var(--state-correct)', color: 'var(--state-correct-ink)' }}
                    >
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                  {state === 'incorrect' && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full"
                      style={{ backgroundColor: 'var(--state-incorrect)', color: '#FFFFFF' }}
                    >
                      <X className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                </motion.button>

                {revealed && (
                  <ProofPill option={option} isOutlier={isOutlier} reduceMotion={reduceMotion} />
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. CLUE ELIMINATION DEDUCTION BOARD (LOGIC / DECEPTION)
  // =========================================================================
  if (puzzle.layout === 'clue-elimination') {
    return (
      <div className="space-y-3" role="group" aria-label="Deduction choices">
        {puzzle.premise && (
          <div
            className="flex items-start gap-2.5 rounded-2xl border px-4 py-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <Filter
              className="mt-0.5 h-4 w-4 shrink-0"
              style={{ color: 'var(--world-logic)' }}
            />
            <p className="text-xs leading-relaxed font-medium sm:text-sm" style={{ color: 'var(--ink-primary)' }}>
              {puzzle.premise}
            </p>
          </div>
        )}

        <div className="outlier-stage w-full rounded-3xl p-3 sm:p-3.5">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {puzzle.options.map((option, idx) => {
              const state = getSpecimenState(puzzle, option.id, feedback);
              const isOutlier = puzzle.correctOptionIds.includes(option.id);
              return (
                <motion.button
                  key={option.id}
                  id={`puzzle-tile-${option.id}`}
                  type="button"
                  disabled={revealed}
                  onClick={() => onSelectOption(option.id)}
                  aria-label={`Candidate ${idx + 1}: ${option.label}`}
                  style={getStateStyle(state)}
                  animate={
                    !reduceMotion && state === 'incorrect'
                      ? { x: [0, -5, 5, -3, 3, 0] }
                      : !reduceMotion && (state === 'correct' || state === 'reveal-correct')
                        ? { scale: [1, 1.025, 1] }
                        : { x: 0, scale: 1 }
                  }
                  transition={{ duration: 0.24 }}
                  className={[
                    'outlier-tile relative flex min-h-[100px] flex-col items-center justify-center gap-1.5 rounded-2xl px-3 py-4 text-center sm:min-h-[112px]',
                    !revealed ? 'outlier-tile-interactive cursor-pointer' : 'cursor-default',
                  ].join(' ')}
                >
                  <span className="font-mono-num text-lg font-bold tracking-tight sm:text-xl">
                    {option.label}
                  </span>
                  {revealed && (
                    <ProofPill option={option} isOutlier={isOutlier} reduceMotion={reduceMotion} />
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4. EDITORIAL WORD STACK (CONNECTIONS / DECEPTION)
  // =========================================================================
  if (puzzle.layout === 'word-stack') {
    return (
      <div
        className="outlier-stage w-full rounded-3xl p-3 sm:p-4"
        role="group"
        aria-label="Word choices"
      >
        <div className="flex flex-col gap-2.5">
          {puzzle.options.map((option, idx) => {
            const state = getSpecimenState(puzzle, option.id, feedback);
            const isOutlier = puzzle.correctOptionIds.includes(option.id);
            return (
              <motion.button
                key={option.id}
                id={`puzzle-tile-${option.id}`}
                type="button"
                disabled={revealed}
                onClick={() => onSelectOption(option.id)}
                aria-label={`Word ${idx + 1}: ${option.label}`}
                style={getStateStyle(state)}
                animate={
                  !reduceMotion && state === 'incorrect'
                    ? { x: [0, -6, 6, -4, 4, 0] }
                    : !reduceMotion && (state === 'correct' || state === 'reveal-correct')
                      ? { scale: [1, 1.015, 1] }
                      : { x: 0, scale: 1 }
                }
                transition={{ duration: 0.24 }}
                className={[
                  'outlier-tile flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-5 py-3 text-left sm:min-h-[64px]',
                  !revealed ? 'outlier-tile-interactive cursor-pointer' : 'cursor-default',
                ].join(' ')}
              >
                <span className="text-lg font-bold tracking-[0.12em] sm:text-xl">
                  {option.label}
                </span>

                <div className="flex items-center gap-2">
                  {revealed && (
                    <ProofPill option={option} isOutlier={isOutlier} reduceMotion={reduceMotion} />
                  )}
                  {(state === 'correct' || state === 'reveal-correct') && (
                    <span
                      aria-hidden="true"
                      className="flex h-6 w-6 items-center justify-center rounded-full"
                      style={{ backgroundColor: 'var(--state-correct)', color: 'var(--state-correct-ink)' }}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                    </span>
                  )}
                  {state === 'incorrect' && (
                    <span
                      aria-hidden="true"
                      className="flex h-6 w-6 items-center justify-center rounded-full"
                      style={{ backgroundColor: 'var(--state-incorrect)', color: '#FFFFFF' }}
                    >
                      <X className="h-3.5 w-3.5 stroke-[2.75]" />
                    </span>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 5. SPECIMEN 2x2 STAGE (SEE / THINK / CRACK / TWIST)
  // =========================================================================
  const isSee = puzzle.family === 'SEE';
  const isNumeric = puzzle.family === 'CRACK' || puzzle.family === 'TWIST';

  return (
    <div
      className="outlier-stage w-full rounded-3xl p-3 sm:p-4"
      role="group"
      aria-label="Puzzle specimens"
    >
      <div className="grid grid-cols-2 gap-3 sm:gap-3.5">
        {puzzle.options.map((option, idx) => {
          const state = getSpecimenState(puzzle, option.id, feedback);
          const isOutlier = puzzle.correctOptionIds.includes(option.id);

          return (
            <motion.button
              key={option.id}
              id={`puzzle-tile-${option.id}`}
              type="button"
              disabled={revealed}
              onClick={() => onSelectOption(option.id)}
              aria-label={`Option ${idx + 1}: ${option.label}`}
              style={getStateStyle(state)}
              animate={
                !reduceMotion && state === 'incorrect'
                  ? { x: [0, -6, 6, -4, 4, 0] }
                  : !reduceMotion && (state === 'correct' || state === 'reveal-correct')
                    ? { scale: [1, 1.025, 1] }
                    : { x: 0, scale: 1 }
              }
              transition={{ duration: 0.25 }}
              className={[
                'outlier-tile relative flex flex-col items-center justify-center gap-2 rounded-2xl p-4 text-center',
                isSee ? 'min-h-[156px] sm:min-h-[176px]' : 'min-h-[118px] sm:min-h-[136px]',
                !revealed ? 'outlier-tile-interactive cursor-pointer' : 'cursor-default',
              ].join(' ')}
            >
              {(state === 'correct' || state === 'reveal-correct') && (
                <span
                  aria-hidden="true"
                  className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full"
                  style={{ backgroundColor: 'var(--state-correct)', color: 'var(--state-correct-ink)' }}
                >
                  <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                </span>
              )}
              {state === 'incorrect' && (
                <span
                  aria-hidden="true"
                  className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full"
                  style={{ backgroundColor: 'var(--state-incorrect)', color: '#FFFFFF' }}
                >
                  <X className="h-3.5 w-3.5 stroke-[2.75]" />
                </span>
              )}

              {isSee && option.visual ? (
                <SeeVisual visual={option.visual} revealed={revealed} />
              ) : (
                <span
                  className={
                    isNumeric
                      ? 'font-mono-num text-xl font-bold tracking-tight sm:text-2xl'
                      : 'text-lg font-bold tracking-[0.08em] sm:text-xl'
                  }
                >
                  {option.label}
                </span>
              )}

              {revealed && (
                <ProofPill option={option} isOutlier={isOutlier} reduceMotion={reduceMotion} />
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
