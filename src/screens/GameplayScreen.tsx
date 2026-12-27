import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, Flame, Share2, SlidersHorizontal, Timer } from 'lucide-react';
import { DiscoverySheet } from '../components/DiscoverySheet';
import { PuzzleStage } from '../components/stages/PuzzleStage';
import { getLevelById } from '../data/worlds';
import { DIFFICULTY_STAGES, computePuzzleStage } from '../engine/adaptiveDifficulty';
import { analyticsEngine } from '../engine/analyticsEngine';
import type { ActiveFeedback } from '../hooks/useOutlierGame';
import type { GameMode, Puzzle, PuzzleAttempt, PuzzleFamily } from '../types/puzzle';

interface GameplayScreenProps {
  mode: GameMode;
  levelId?: string;
  friendSeed?: string;
  referralCode?: string;
  recycledCount?: number;
  puzzles: Puzzle[];
  currentPuzzle: Puzzle;
  currentIndex: number;
  attempts: PuzzleAttempt[];
  sessionScore: number;
  currentStreak: number;
  blitzSecondsLeft: number;
  feedback: ActiveFeedback | null;
  reduceMotion: boolean;
  onSelectOption: (optionId: string) => void;
  onAdvance: () => void;
  onExit: () => void;
  onOpenSettings: () => void;
}

const FAMILY_STYLE: Record<PuzzleFamily, { color: string; bg: string; label: string }> = {
  SEE: { color: 'var(--family-see)', bg: 'var(--family-see-soft)', label: 'OBSERVATION' },
  THINK: { color: 'var(--family-think)', bg: 'var(--family-think-soft)', label: 'CONNECTIONS' },
  LOGIC: { color: 'var(--family-logic)', bg: 'var(--family-logic-soft)', label: 'LOGIC' },
  CRACK: { color: 'var(--family-crack)', bg: 'var(--family-crack-soft)', label: 'PATTERNS' },
  TWIST: { color: 'var(--family-twist)', bg: 'var(--family-twist-soft)', label: 'DECEPTION' },
};

export function GameplayScreen({
  mode,
  levelId,
  friendSeed,
  referralCode,
  recycledCount = 0,
  puzzles,
  currentPuzzle,
  currentIndex,
  attempts,
  sessionScore,
  currentStreak,
  blitzSecondsLeft,
  feedback,
  reduceMotion,
  onSelectOption,
  onAdvance,
  onExit,
  onOpenSettings,
}: GameplayScreenProps) {
  const [sharedCopied, setSharedCopied] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (feedback && mode !== 'blitz') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onAdvance();
        }
        return;
      }

      if (!feedback) {
        const num = Number(e.key);
        if (num >= 1 && num <= currentPuzzle.options.length) {
          const opt = currentPuzzle.options[num - 1];
          if (opt) {
            e.preventDefault();
            onSelectOption(opt.id);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [feedback, mode, currentPuzzle, onSelectOption, onAdvance]);

  const familyStyle = FAMILY_STYLE[currentPuzzle.family];
  const stageNum = computePuzzleStage(currentPuzzle);
  const stageMeta = DIFFICULTY_STAGES[stageNum];
  const levelDef = levelId ? getLevelById(levelId) : undefined;
  const isBlitz = mode === 'blitz';

  const handleSharePuzzle = async () => {
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    const refParam = referralCode ? `&ref=${referralCode}` : '';
    const url = `${base}/?puzzle=${currentPuzzle.id}${refParam}`;
    analyticsEngine.track('share_clicked', { kind: 'single_puzzle', puzzleId: currentPuzzle.id });
    try {
      await navigator.clipboard.writeText(url);
      setSharedCopied(true);
      window.setTimeout(() => setSharedCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const modeCounterLabel = isBlitz
    ? `${attempts.filter((a) => a.isCorrect).length} solved`
    : mode === 'journey' && levelDef
      ? `Lv.${levelDef.number} · ${currentIndex + 1}/${puzzles.length}`
      : mode === 'daily'
        ? `Daily · ${currentIndex + 1}/${puzzles.length}`
        : mode === 'tournament'
          ? `League · ${currentIndex + 1}/${puzzles.length}`
          : mode === 'seasonal'
            ? `Season · ${currentIndex + 1}/${puzzles.length}`
            : friendSeed
              ? `${friendSeed} · ${currentIndex + 1}/${puzzles.length}`
              : `${currentIndex + 1}/${puzzles.length}`;

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col justify-between px-5 pt-4 pb-6">
      {/* Compact Top HUD */}
      <header className="flex items-center justify-between gap-3">
        <button
          id="exit-gameplay-btn"
          type="button"
          onClick={onExit}
          aria-label="Exit puzzle"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--ink-secondary)',
          }}
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        {/* Center HUD: Blitz Countdown Bar OR Progress Track */}
        {isBlitz ? (
          <div className="flex flex-1 items-center gap-2.5">
            <div
              className="h-2 flex-1 overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-1000 ease-linear"
                style={{
                  width: `${Math.round((blitzSecondsLeft / 60) * 100)}%`,
                  backgroundColor:
                    blitzSecondsLeft <= 10 ? 'var(--state-incorrect)' : 'var(--accent-primary)',
                }}
              />
            </div>
            <span
              id="blitz-timer-badge"
              className="font-mono-num inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold"
              style={{
                backgroundColor:
                  blitzSecondsLeft <= 10 ? 'var(--state-incorrect-soft)' : 'var(--bg-surface)',
                color: blitzSecondsLeft <= 10 ? 'var(--state-incorrect)' : 'var(--ink-primary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <Timer className="h-3.5 w-3.5" />
              {blitzSecondsLeft}s
            </span>
          </div>
        ) : (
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
                  key={`${p.id}-${idx}`}
                  className="h-1.5 flex-1 max-w-10 rounded-full transition-colors duration-200"
                  style={{ backgroundColor: bg }}
                />
              );
            })}
          </div>
        )}

        <div className="flex shrink-0 items-center gap-1.5">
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
            transition={{ duration: 0.16 }}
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
          {!isBlitz && (
            <button
              id="share-single-puzzle-btn"
              type="button"
              onClick={handleSharePuzzle}
              aria-label="Share this puzzle link"
              title="Copy direct link to this puzzle"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: sharedCopied ? 'var(--state-correct)' : 'var(--ink-secondary)',
              }}
            >
              {sharedCopied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
            </button>
          )}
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

      {/* Center Stage */}
      <main className="my-auto flex flex-col py-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${currentPuzzle.id}-${currentIndex}`}
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -10 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="flex flex-col"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="rounded-lg px-2.5 py-1 text-[10px] font-bold tracking-[0.1em]"
                  style={{ backgroundColor: familyStyle.bg, color: familyStyle.color }}
                >
                  {familyStyle.label}
                </span>
                <span
                  className="font-mono-num inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle)',
                    color: 'var(--ink-secondary)',
                  }}
                  aria-label={`Difficulty Stage ${stageMeta.stage}: ${stageMeta.label}`}
                >
                  {stageMeta.shortLabel} · {stageMeta.label}
                </span>
              </div>

              <span className="font-mono-num text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                {modeCounterLabel}
              </span>
            </div>

            <h1 className="font-display mt-3 mb-4 text-[22px] leading-[1.2] font-semibold tracking-tight sm:text-[26px]">
              {currentPuzzle.prompt}
            </h1>

            <PuzzleStage
              puzzle={currentPuzzle}
              feedback={feedback}
              reduceMotion={reduceMotion}
              onSelectOption={onSelectOption}
            />
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Dock */}
      <footer className="flex min-h-[56px] items-end">
        {feedback && !isBlitz ? (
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
              {isBlitz
                ? feedback
                  ? feedback.isCorrect
                    ? `+${feedback.pointsEarned} pts · Next!`
                    : 'Keep moving!'
                  : 'Fast read · Tap the outlier'
                : recycledCount > 0
                  ? 'World pool refreshed · Replaying least-recent puzzles'
                  : "Tap what doesn't belong"}
            </span>
            <span className="hidden text-xs sm:inline" style={{ color: 'var(--ink-muted)' }}>
              Keys <span className="font-mono-num">1–{currentPuzzle.options.length}</span>
            </span>
          </div>
        )}
      </footer>
    </div>
  );
}
