import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Flame, SlidersHorizontal } from 'lucide-react';
import { FeedbackBanner } from '../components/FeedbackBanner';
import { PuzzleTile, type TileVisualState } from '../components/PuzzleTile';
import type { ActiveFeedback } from '../hooks/useOutlierGame';
import type { Difficulty, GameMode, Puzzle, PuzzleAttempt, PuzzleFamily } from '../types/puzzle';

interface GameplayScreenProps {
  mode: GameMode;
  puzzles: Puzzle[];
  currentPuzzle: Puzzle;
  currentIndex: number;
  attempts: PuzzleAttempt[];
  sessionScore: number;
  currentStreak: number;
  feedback: ActiveFeedback | null;
  reduceMotion: boolean;
  onSelectOption: (optionId: string) => void;
  onAdvance: () => void;
  onExit: () => void;
  onOpenSettings: () => void;
}

const FAMILY_STYLE: Record<PuzzleFamily, { color: string; bg: string }> = {
  SEE: { color: 'var(--family-see)', bg: 'var(--family-see-soft)' },
  THINK: { color: 'var(--family-think)', bg: 'var(--family-think-soft)' },
  CRACK: { color: 'var(--family-crack)', bg: 'var(--family-crack-soft)' },
};

const DIFFICULTY_META: Record<Difficulty, { label: string; dots: number }> = {
  easy: { label: 'Warmup', dots: 1 },
  medium: { label: 'Standard', dots: 2 },
  hard: { label: 'Sharp', dots: 3 },
};

export function GameplayScreen({
  mode,
  puzzles,
  currentPuzzle,
  currentIndex,
  attempts,
  sessionScore,
  currentStreak,
  feedback,
  reduceMotion,
  onSelectOption,
  onAdvance,
  onExit,
  onOpenSettings,
}: GameplayScreenProps) {
  // Keyboard controls: 1-4 to pick an option, Enter/Space to advance once revealed
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (feedback) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onAdvance();
        }
        return;
      }

      const num = Number(e.key);
      if (num >= 1 && num <= currentPuzzle.options.length) {
        const opt = currentPuzzle.options[num - 1];
        if (opt) {
          e.preventDefault();
          onSelectOption(opt.id);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [feedback, currentPuzzle, onSelectOption, onAdvance]);

  const familyStyle = FAMILY_STYLE[currentPuzzle.family];
  const diffMeta = DIFFICULTY_META[currentPuzzle.difficulty];

  const getTileState = (optionId: string): TileVisualState => {
    if (!feedback) return 'idle';
    const isCorrectOption = currentPuzzle.correctOptionIds.includes(optionId);
    const isSelected = feedback.selectedOptionId === optionId;

    if (isSelected && feedback.isCorrect) return 'correct';
    if (isSelected && !feedback.isCorrect) return 'incorrect';
    if (!feedback.isCorrect && isCorrectOption) return 'reveal-correct';
    return 'dimmed';
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col px-5 pt-4 pb-10">
      {/* Compact Gameplay Header */}
      <header className="flex items-center justify-between gap-3">
        <button
          id="exit-gameplay-btn"
          type="button"
          onClick={onExit}
          aria-label="Back to home"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--ink-secondary)',
          }}
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        {/* Session Progress Segments */}
        <div
          className="flex flex-1 items-center justify-center gap-1.5"
          aria-label={`Puzzle ${currentIndex + 1} of ${puzzles.length}`}
        >
          {puzzles.map((p, idx) => {
            const pastAttempt = attempts[idx];
            let bg = 'var(--border-subtle)';
            if (pastAttempt) {
              bg = pastAttempt.isCorrect ? 'var(--state-correct)' : 'var(--state-incorrect)';
            } else if (idx === currentIndex) {
              bg = 'var(--ink-primary)';
            }

            return (
              <span
                key={p.id}
                className="h-1.5 flex-1 max-w-10 rounded-full transition-colors duration-200"
                style={{ backgroundColor: bg }}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {currentStreak >= 2 && (
            <span
              className="font-mono-num inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
              }}
              aria-label={`Streak of ${currentStreak}`}
            >
              <Flame className="h-3 w-3" />
              {currentStreak}
            </span>
          )}
          <span
            id="session-score-badge"
            className="font-mono-num rounded-full border px-2.5 py-1 text-xs font-semibold"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--ink-primary)',
            }}
          >
            {sessionScore} pts
          </span>
          <button
            id="gameplay-settings-btn"
            type="button"
            onClick={onOpenSettings}
            aria-label="Open preferences"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--ink-secondary)',
            }}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Active Puzzle Board */}
      <main className="mt-6 flex flex-1 flex-col">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPuzzle.id}
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="flex flex-1 flex-col"
          >
            {/* Meta Row: Family + Difficulty + Counter */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="rounded-lg px-2.5 py-1 text-xs font-bold tracking-[0.08em]"
                  style={{ backgroundColor: familyStyle.bg, color: familyStyle.color }}
                >
                  {currentPuzzle.family}
                </span>
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-medium"
                  style={{ color: 'var(--ink-secondary)' }}
                  aria-label={`Difficulty: ${diffMeta.label}`}
                >
                  <span className="inline-flex gap-0.5" aria-hidden="true">
                    {[1, 2, 3].map((dot) => (
                      <span
                        key={dot}
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor:
                            dot <= diffMeta.dots ? 'var(--ink-primary)' : 'var(--border-strong)',
                        }}
                      />
                    ))}
                  </span>
                  {diffMeta.label}
                </span>
              </div>

              <span className="font-mono-num text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                {mode === 'daily' ? 'Daily · ' : ''}
                {currentIndex + 1}/{puzzles.length}
              </span>
            </div>

            {/* Puzzle Prompt */}
            <h1 className="font-display mt-3.5 text-2xl leading-snug font-semibold tracking-tight sm:text-[28px]">
              {currentPuzzle.prompt}
            </h1>

            {/* 2x2 Tactile Tile Grid */}
            <div
              className="mt-6 grid grid-cols-2 gap-3.5 sm:gap-4"
              role="group"
              aria-label="Puzzle choices"
            >
              {currentPuzzle.options.map((option, idx) => (
                <PuzzleTile
                  key={option.id}
                  option={option}
                  family={currentPuzzle.family}
                  index={idx}
                  state={getTileState(option.id)}
                  disabled={Boolean(feedback)}
                  reduceMotion={reduceMotion}
                  onSelect={onSelectOption}
                />
              ))}
            </div>

            {/* Subtle helper hint before selection */}
            {!feedback && (
              <p
                className="mt-5 text-center text-xs"
                style={{ color: 'var(--ink-muted)' }}
              >
                Tap the outlier—or press <span className="font-mono-num">1–4</span> on your keyboard.
              </p>
            )}

            {/* Answer Feedback & Explanation */}
            {feedback && (
              <FeedbackBanner
                puzzle={currentPuzzle}
                feedback={feedback}
                isLastPuzzle={currentIndex === puzzles.length - 1}
                reduceMotion={reduceMotion}
                onContinue={onAdvance}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
