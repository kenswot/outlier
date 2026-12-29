import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Delete, HelpCircle, Pause, RotateCcw, X } from 'lucide-react';
import type { DifficultyStage } from '../../engine/adaptiveDifficulty';
import { triggerHaptic } from '../../engine/haptics';
import {
  buildMemorySession,
  scoreMemoryRound,
  type MemoryChallenge,
} from '../../engine/memoryEngine';
import { soundEngine } from '../../engine/sound';
import {
  getGameMeta,
  type CognitiveSessionSummary,
} from '../../types/platform';

interface MemoryGameViewProps {
  stage: DifficultyStage;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  isWorkoutModule?: boolean;
  rounds?: number;
  onPauseRequest: () => void;
  onComplete: (summary: CognitiveSessionSummary) => void;
}

export function MemoryGameView({
  stage,
  soundEnabled,
  hapticsEnabled,
  isWorkoutModule = false,
  rounds = 5,
  onPauseRequest,
  onComplete,
}: MemoryGameViewProps) {
  const meta = getGameMeta('memory');
  const challenges = useMemo<MemoryChallenge[]>(() => buildMemorySession(stage, rounds), [stage, rounds]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [phase, setPhase] = useState<'memorize' | 'recall' | 'feedback'>('memorize');
  const [selectedCells, setSelectedCells] = useState<number[]>([]);
  const [enteredDigits, setEnteredDigits] = useState<number[]>([]);
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [maxSpan, setMaxSpan] = useState(0);
  const [showRuleHint, setShowRuleHint] = useState(false);

  const startedAtRef = useRef<number>(Date.now());
  const current = challenges[roundIdx];

  // Memorize timer -> transition cleanly to Recall phase
  useEffect(() => {
    if (!current || phase !== 'memorize') return;
    const timer = window.setTimeout(() => {
      setPhase('recall');
    }, current.revealMs);
    return () => window.clearTimeout(timer);
  }, [current, phase]);

  const finishRound = useCallback(
    (isCorrect: boolean) => {
      if (!current) return;
      const pts = scoreMemoryRound(current, isCorrect);
      const span = current.kind === 'spatial-grid' ? current.targetCells.length : current.digits.length;

      if (isCorrect) {
        soundEngine.playCorrect(soundEnabled);
        triggerHaptic('correct', hapticsEnabled);
      } else {
        soundEngine.playIncorrect(soundEnabled);
        triggerHaptic('incorrect', hapticsEnabled);
      }

      const nextScore = score + pts;
      const nextCorrect = correctCount + (isCorrect ? 1 : 0);
      const nextMaxSpan = isCorrect ? Math.max(maxSpan, span) : maxSpan;

      setScore(nextScore);
      setCorrectCount(nextCorrect);
      setMaxSpan(nextMaxSpan);
      setLastCorrect(isCorrect);
      setPhase('feedback');

      window.setTimeout(() => {
        if (roundIdx + 1 < challenges.length) {
          setRoundIdx((i) => i + 1);
          setSelectedCells([]);
          setEnteredDigits([]);
          setLastCorrect(null);
          setPhase('memorize');
        } else {
          const accuracy = Math.round((nextCorrect / challenges.length) * 100);
          const xpEarned = Math.round(40 + nextCorrect * 16 + (accuracy === 100 ? 30 : 0));
          onComplete({
            sessionId: `mem-${Date.now().toString(36)}`,
            pillar: 'memory',
            gameTitle: meta.title,
            score: nextScore,
            accuracy,
            correctCount: nextCorrect,
            totalCount: challenges.length,
            durationMs: Math.max(1000, Date.now() - startedAtRef.current),
            maxSpanReached: nextMaxSpan,
            xpEarned,
            isPersonalBest: false,
            stagePlayed: stage,
            completedAt: new Date().toISOString(),
            isWorkoutModule,
          });
        }
      }, 1100);
    },
    [
      current,
      score,
      correctCount,
      maxSpan,
      roundIdx,
      challenges.length,
      soundEnabled,
      hapticsEnabled,
      onComplete,
      meta.title,
      stage,
      isWorkoutModule,
    ]
  );

  const handleCellTap = (cellIdx: number) => {
    if (!current || current.kind !== 'spatial-grid' || phase !== 'recall') return;
    if (selectedCells.includes(cellIdx)) return;

    soundEngine.playTap(soundEnabled);
    triggerHaptic('tap', hapticsEnabled);

    const next = [...selectedCells, cellIdx];
    setSelectedCells(next);

    // Immediate wrong-cell check for crisp feedback
    if (!current.targetCells.includes(cellIdx)) {
      finishRound(false);
      return;
    }

    if (next.length === current.targetCells.length) {
      finishRound(true);
    }
  };

  const handleDigitTap = (digit: number) => {
    if (!current || current.kind === 'spatial-grid' || phase !== 'recall') return;
    if (enteredDigits.length >= current.expected.length) return;

    soundEngine.playTap(soundEnabled);
    triggerHaptic('tap', hapticsEnabled);

    const next = [...enteredDigits, digit];
    setEnteredDigits(next);

    if (next.length === current.expected.length) {
      const ok = next.every((d, i) => d === current.expected[i]);
      finishRound(ok);
    }
  };

  if (!current) return null;

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col justify-between px-4 py-4">
      {/* Header */}
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onPauseRequest}
          className="flex h-10 w-10 items-center justify-center rounded-xl"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          aria-label="Pause game"
        >
          <Pause className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center">
          <span
            className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase"
            style={{ color: meta.accentVar }}
          >
            {meta.title} · {roundIdx + 1}/{challenges.length}
          </span>
          <div className="mt-1 flex gap-1.5">
            {challenges.map((c, idx) => (
              <span
                key={c.id}
                className="h-1.5 w-6 rounded-full transition-all"
                style={{
                  backgroundColor:
                    idx < roundIdx
                      ? meta.accentVar
                      : idx === roundIdx
                        ? 'var(--ink-primary)'
                        : 'var(--border-subtle)',
                }}
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowRuleHint((v) => !v)}
          className="flex h-10 w-10 items-center justify-center rounded-xl"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          aria-label="Toggle instructions"
        >
          <HelpCircle className="h-4 w-4" />
        </button>
      </header>

      {/* Main Stage */}
      <main className="my-auto flex flex-col items-center py-4">
        <div
          className="mb-3 rounded-full px-3.5 py-1 text-xs font-bold tracking-wide uppercase"
          style={{
            backgroundColor:
              phase === 'memorize'
                ? meta.softAccentVar
                : phase === 'feedback'
                  ? lastCorrect
                    ? 'var(--state-correct-soft)'
                    : 'var(--state-incorrect-soft)'
                  : 'var(--bg-surface-subtle)',
            color:
              phase === 'memorize'
                ? meta.accentVar
                : phase === 'feedback'
                  ? lastCorrect
                    ? 'var(--state-correct)'
                    : 'var(--state-incorrect)'
                  : 'var(--ink-primary)',
          }}
        >
          {phase === 'memorize'
            ? 'Memorize'
            : phase === 'recall'
              ? current.kind === 'digit-span-reverse'
                ? 'Recall in REVERSE'
                : 'Your Turn — Recall'
              : lastCorrect
                ? 'Exact Match!'
                : 'Missed — Next Round'}
        </div>

        <p className="mb-5 max-w-xs text-center text-sm font-medium" style={{ color: 'var(--ink-secondary)' }}>
          {current.instruction}
        </p>

        {showRuleHint && (
          <div
            className="mb-4 w-full rounded-2xl p-3 text-center text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            {meta.howItWorks}
          </div>
        )}

        {current.kind === 'spatial-grid' ? (
          <div
            className="outlier-stage grid w-full max-w-[320px] gap-2.5 rounded-3xl p-4"
            style={{ gridTemplateColumns: `repeat(${current.gridSize}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: current.gridSize * current.gridSize }).map((_, idx) => {
              const isTarget = current.targetCells.includes(idx);
              const isSelected = selectedCells.includes(idx);
              const litMemorize = phase === 'memorize' && isTarget;
              const litCorrect = (phase === 'recall' || phase === 'feedback') && isSelected && isTarget;
              const litWrong = (phase === 'recall' || phase === 'feedback') && isSelected && !isTarget;
              const revealMissed = phase === 'feedback' && !isSelected && isTarget;

              let bg = 'var(--bg-surface)';
              let border = 'var(--border-subtle)';
              if (litMemorize) {
                bg = meta.accentVar;
                border = meta.accentVar;
              } else if (litCorrect) {
                bg = 'var(--state-correct)';
                border = 'var(--state-correct)';
              } else if (litWrong) {
                bg = 'var(--state-incorrect)';
                border = 'var(--state-incorrect)';
              } else if (revealMissed) {
                bg = meta.softAccentVar;
                border = meta.accentVar;
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={phase !== 'recall'}
                  onClick={() => handleCellTap(idx)}
                  aria-label={`Grid tile ${idx + 1}`}
                  className="aspect-square min-h-[48px] rounded-2xl transition-all duration-150 active:scale-95"
                  style={{ backgroundColor: bg, border: `2px solid ${border}` }}
                >
                  {litCorrect && <Check className="mx-auto h-5 w-5 text-white" />}
                  {litWrong && <X className="mx-auto h-5 w-5 text-white" />}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="w-full max-w-xs space-y-5">
            {/* Digit Display */}
            <div className="outlier-stage flex min-h-[96px] items-center justify-center gap-2 rounded-3xl px-4 py-5">
              {phase === 'memorize' ? (
                current.digits.map((d, i) => (
                  <span
                    key={i}
                    className="font-mono-num flex h-12 w-10 items-center justify-center rounded-xl text-2xl font-bold"
                    style={{ backgroundColor: meta.softAccentVar, color: meta.accentVar }}
                  >
                    {d}
                  </span>
                ))
              ) : (
                current.expected.map((exp, i) => {
                  const val = enteredDigits[i];
                  const showResult = phase === 'feedback';
                  const matched = val === exp;
                  return (
                    <span
                      key={i}
                      className="font-mono-num flex h-12 w-10 items-center justify-center rounded-xl text-2xl font-bold"
                      style={{
                        backgroundColor: showResult
                          ? matched
                            ? 'var(--state-correct-soft)'
                            : 'var(--state-incorrect-soft)'
                          : 'var(--bg-surface)',
                        color: showResult
                          ? matched
                            ? 'var(--state-correct)'
                            : 'var(--state-incorrect)'
                          : 'var(--ink-primary)',
                        border: '1.5px solid var(--border-subtle)',
                      }}
                    >
                      {showResult ? exp : val !== undefined ? val : '·'}
                    </span>
                  );
                })
              )}
            </div>

            {/* Tactile Keypad */}
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={phase !== 'recall'}
                  onClick={() => handleDigitTap(d)}
                  className="outlier-tile outlier-tile-interactive font-mono-num flex h-12 items-center justify-center rounded-xl text-lg font-bold disabled:opacity-40"
                >
                  {d}
                </button>
              ))}
            </div>

            {phase === 'recall' && enteredDigits.length > 0 && (
              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setEnteredDigits((prev) => prev.slice(0, -1))}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <Delete className="h-3.5 w-3.5" />
                  Backspace
                </button>
                <button
                  type="button"
                  onClick={() => setEnteredDigits([])}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer Score */}
      <footer className="flex items-center justify-between text-xs" style={{ color: 'var(--ink-secondary)' }}>
        <span className="font-mono-num font-bold">Score: {score}</span>
        <span className="font-mono-num">Best Span: {maxSpan || '—'}</span>
      </footer>
    </div>
  );
}
