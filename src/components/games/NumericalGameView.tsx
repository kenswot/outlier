import { useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, HelpCircle, Pause, X } from 'lucide-react';
import type { DifficultyStage } from '../../engine/adaptiveDifficulty';
import { triggerHaptic } from '../../engine/haptics';
import {
  buildNumericalSession,
  scoreNumericalRound,
  validateTargetBuilderSelection,
  type NumericalChallenge,
} from '../../engine/numericalEngine';
import { soundEngine } from '../../engine/sound';
import { getGameMeta, type CognitiveSessionSummary } from '../../types/platform';

interface NumericalGameViewProps {
  stage: DifficultyStage;
  rounds?: number;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  isWorkoutModule?: boolean;
  onPauseRequest: () => void;
  onComplete: (summary: CognitiveSessionSummary) => void;
}

export function NumericalGameView({
  stage,
  rounds = 6,
  soundEnabled,
  hapticsEnabled,
  isWorkoutModule = false,
  onPauseRequest,
  onComplete,
}: NumericalGameViewProps) {
  const meta = getGameMeta('numerical');
  const challenges = useMemo<NumericalChallenge[]>(() => buildNumericalSession(stage, rounds), [stage, rounds]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{ isCorrect: boolean; explanation: string } | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [showRuleHint, setShowRuleHint] = useState(false);

  const sessionStartRef = useRef<number>(Date.now());
  const roundStartRef = useRef<number>(Date.now());

  const current = challenges[roundIdx];

  const resolveRound = (isCorrect: boolean, explanation: string) => {
    const elapsedMs = Math.max(300, Date.now() - roundStartRef.current);
    const pts = scoreNumericalRound(current.stage, isCorrect, elapsedMs);

    if (isCorrect) {
      soundEngine.playCorrect(soundEnabled);
      triggerHaptic('correct', hapticsEnabled);
    } else {
      soundEngine.playIncorrect(soundEnabled);
      triggerHaptic('incorrect', hapticsEnabled);
    }

    setScore((s) => s + pts);
    if (isCorrect) setCorrectCount((c) => c + 1);
    setFeedback({ isCorrect, explanation });
  };

  const handleDuelPick = (side: 'left' | 'right') => {
    if (!current || current.kind !== 'expression-duel' || feedback) return;
    resolveRound(side === current.correctSide, current.explanation);
  };

  const handleTileToggle = (idx: number) => {
    if (!current || current.kind !== 'target-builder' || feedback) return;
    soundEngine.playTap(soundEnabled);
    triggerHaptic('tap', hapticsEnabled);

    const exists = selectedIndices.includes(idx);
    const next = exists ? selectedIndices.filter((i) => i !== idx) : [...selectedIndices, idx];
    setSelectedIndices(next);

    if (next.length === current.requiredCount) {
      const ok = validateTargetBuilderSelection(current, next);
      resolveRound(ok, current.explanation);
    }
  };

  const handleNext = () => {
    if (!feedback) return;
    soundEngine.playTap(soundEnabled);
    if (roundIdx + 1 < challenges.length) {
      setRoundIdx((i) => i + 1);
      setSelectedIndices([]);
      setFeedback(null);
      roundStartRef.current = Date.now();
    } else {
      const accuracy = Math.round((correctCount / challenges.length) * 100);
      const xpEarned = Math.round(40 + correctCount * 14 + (accuracy === 100 ? 30 : 0));
      onComplete({
        sessionId: `num-${Date.now().toString(36)}`,
        pillar: 'numerical',
        gameTitle: meta.title,
        score,
        accuracy,
        correctCount,
        totalCount: challenges.length,
        durationMs: Math.max(1000, Date.now() - sessionStartRef.current),
        xpEarned,
        isPersonalBest: false,
        stagePlayed: stage,
        completedAt: new Date().toISOString(),
        isWorkoutModule,
      });
    }
  };

  if (!current) return null;

  const runningSum =
    current.kind === 'target-builder'
      ? selectedIndices.reduce((s, idx) => s + current.tiles[idx], 0)
      : 0;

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
                className="h-1.5 w-5 rounded-full"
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

      {/* Main Challenge Stage */}
      <main className="my-auto flex flex-col items-center py-4">
        {showRuleHint && (
          <div
            className="mb-4 w-full rounded-2xl p-3 text-center text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            {meta.howItWorks}
          </div>
        )}

        {current.kind === 'expression-duel' ? (
          <div className="w-full space-y-5">
            <div className="text-center">
              <span
                className="rounded-full px-3 py-1 text-[11px] font-bold tracking-[0.12em] uppercase"
                style={{ backgroundColor: meta.softAccentVar, color: meta.accentVar }}
              >
                Expression Duel
              </span>
              <h2 className="font-display mt-2 text-2xl font-semibold">Which value is larger?</h2>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {(['left', 'right'] as const).map((side) => {
                const expr = side === 'left' ? current.leftExpr : current.rightExpr;
                const val = side === 'left' ? current.leftValue : current.rightValue;
                const isWinner = current.correctSide === side;
                return (
                  <button
                    key={side}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => handleDuelPick(side)}
                    className="outlier-tile outlier-tile-interactive flex min-h-[112px] flex-col items-center justify-center rounded-3xl p-5"
                    style={{
                      borderColor: feedback
                        ? isWinner
                          ? 'var(--state-correct)'
                          : 'var(--border-subtle)'
                        : undefined,
                      backgroundColor: feedback && isWinner ? 'var(--state-correct-soft)' : undefined,
                    }}
                  >
                    <span className="font-mono-num text-2xl font-bold">{expr}</span>
                    {feedback && (
                      <span
                        className="font-mono-num mt-1.5 text-sm font-semibold"
                        style={{ color: isWinner ? 'var(--state-correct)' : 'var(--ink-muted)' }}
                      >
                        = {val}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="w-full space-y-5">
            <div className="text-center">
              <span
                className="rounded-full px-3 py-1 text-[11px] font-bold tracking-[0.12em] uppercase"
                style={{ backgroundColor: meta.softAccentVar, color: meta.accentVar }}
              >
                Target Builder
              </span>
              <h2 className="font-display mt-2 text-2xl font-semibold">
                Pick {current.requiredCount} tiles that sum to{' '}
                <span className="font-mono-num" style={{ color: meta.accentVar }}>
                  {current.target}
                </span>
              </h2>
              <p className="font-mono-num mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                Selected sum: {runningSum} ({selectedIndices.length}/{current.requiredCount})
              </p>
            </div>

            <div className="outlier-stage grid grid-cols-5 gap-2.5 rounded-3xl p-4">
              {current.tiles.map((num, idx) => {
                const active = selectedIndices.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => handleTileToggle(idx)}
                    className="outlier-tile outlier-tile-interactive font-mono-num flex aspect-square min-h-[54px] items-center justify-center rounded-2xl text-xl font-bold"
                    style={{
                      backgroundColor: active ? meta.accentVar : undefined,
                      color: active ? '#FFFFFF' : undefined,
                      borderColor: active ? meta.accentVar : undefined,
                    }}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Discovery Feedback Banner */}
        {feedback && (
          <div
            className="mt-5 w-full rounded-2xl p-4"
            style={{
              backgroundColor: feedback.isCorrect
                ? 'var(--state-correct-soft)'
                : 'var(--state-incorrect-soft)',
              border: `1.5px solid ${
                feedback.isCorrect ? 'var(--state-correct-border)' : 'var(--state-incorrect-border)'
              }`,
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {feedback.isCorrect ? (
                  <Check className="h-4 w-4" style={{ color: 'var(--state-correct)' }} />
                ) : (
                  <X className="h-4 w-4" style={{ color: 'var(--state-incorrect)' }} />
                )}
                <span className="text-sm font-bold">
                  {feedback.isCorrect ? 'Sharp calculation' : 'Close — check the math'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="btn-primary-tactile inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-bold"
              >
                {roundIdx + 1 < challenges.length ? 'Next' : 'Finish'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="font-mono-num mt-1.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
              {feedback.explanation}
            </p>
          </div>
        )}
      </main>

      <footer className="flex items-center justify-between text-xs" style={{ color: 'var(--ink-secondary)' }}>
        <span className="font-mono-num font-bold">Score: {score}</span>
        <span className="font-mono-num">
          Accuracy: {roundIdx + (feedback ? 1 : 0) > 0 ? Math.round((correctCount / (roundIdx + (feedback ? 1 : 0))) * 100) : 100}%
        </span>
      </footer>
    </div>
  );
}
