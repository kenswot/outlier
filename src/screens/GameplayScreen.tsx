import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Flame, SlidersHorizontal } from 'lucide-react';
import { DiscoverySheet } from '../components/DiscoverySheet';
import { PuzzleStage } from '../components/stages/PuzzleStage';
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
  // Keyboard controls for desktop players (1-9 for options, Enter/Space to advance)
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

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col justify-between px-5 pt-4 pb-6">
      {/* Compact Top HUD */}
      <header className="flex items-center justify-between gap-3">
        <button
          id="exit-gameplay-btn"
          type="button"
          onClick={onExit}
          aria-label="Back to home"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--ink-secondary)',
          }}
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        {/* Session Progress Track */}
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
                className="h-1.5 flex-1 max-w-9 rounded-full transition-colors duration-200"
                style={{ backgroundColor: bg }}
              />
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {currentStreak >= 2 && (
            <span
              className="font-mono-num inline-flex items-center gap-0.5 rounded-full px-2 py-1 text-xs font-semibold"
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
          <motion.span
            key={sessionScore}
            initial={reduceMotion ? false : { scale: 1.12 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.18 }}
            id="session-score-badge"
            className="font-mono-num rounded-full border px-2.5 py-1 text-xs font-semibold"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--ink-primary)',
            }}
          >
            {sessionScore}
          </motion.span>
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

      {/* Center Stage: Prompt + Purpose-Built Puzzle Board */}
      <main className="my-auto flex flex-col py-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPuzzle.id}
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -10 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="flex flex-col"
          >
            {/* Family & Difficulty Context */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="rounded-lg px-2.5 py-1 text-[11px] font-bold tracking-[0.1em]"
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

            {/* Sharp Editorial Prompt */}
            <h1 className="font-display mt-3 mb-5 text-[24px] leading-[1.2] font-semibold tracking-tight sm:text-[28px]">
              {currentPuzzle.prompt}
            </h1>

            {/* Adaptive Family Stage */}
            <PuzzleStage
              puzzle={currentPuzzle}
              feedback={feedback}
              reduceMotion={reduceMotion}
              onSelectOption={onSelectOption}
            />
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Thumb-Zone Dock: Discovery Sheet on reveal, calm prompt before selection */}
      <footer className="min-h-[56px] flex items-end">
        {feedback ? (
          <DiscoverySheet
            puzzle={currentPuzzle}
            feedback={feedback}
            isLastPuzzle={currentIndex === puzzles.length - 1}
            reduceMotion={reduceMotion}
            onContinue={onAdvance}
          />
        ) : (
          <div className="flex w-full items-center justify-center px-1 pb-1 sm:justify-between">
            <span className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
              Tap what doesn&apos;t belong
            </span>
            <span
              className="hidden text-xs sm:inline"
              style={{ color: 'var(--ink-muted)' }}
            >
              Keys <span className="font-mono-num">1–{currentPuzzle.options.length}</span>
            </span>
          </div>
        )}
      </footer>
    </div>
  );
}
