import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, HelpCircle, Pause, Timer } from 'lucide-react';
import type { DifficultyStage } from '../../engine/adaptiveDifficulty';
import { triggerHaptic } from '../../engine/haptics';
import { soundEngine } from '../../engine/sound';
import {
  STROOP_COLORS,
  generateSpeedPrompt,
  scoreSpeedHit,
  type SpeedPrompt,
} from '../../engine/speedEngine';
import { getGameMeta, type CognitiveSessionSummary } from '../../types/platform';

interface SpeedGameViewProps {
  stage: DifficultyStage;
  durationSec?: number;
  paused: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  isWorkoutModule?: boolean;
  onPauseRequest: () => void;
  onComplete: (summary: CognitiveSessionSummary) => void;
}

export function SpeedGameView({
  stage,
  durationSec = 45,
  paused,
  soundEnabled,
  hapticsEnabled,
  isWorkoutModule = false,
  onPauseRequest,
  onComplete,
}: SpeedGameViewProps) {
  const meta = getGameMeta('speed');
  const [secondsLeft, setSecondsLeft] = useState(durationSec);
  const [promptIndex, setPromptIndex] = useState(0);
  const [prompt, setPrompt] = useState<SpeedPrompt>(() => generateSpeedPrompt(stage, 0));
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [lastReactionMs, setLastReactionMs] = useState<number | null>(null);
  const [flashState, setFlashState] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [showRuleHint, setShowRuleHint] = useState(false);

  const promptStartRef = useRef<number>(Date.now());
  const sessionStartRef = useRef<number>(Date.now());
  const reactionSumRef = useRef<number>(0);
  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const totalRef = useRef(0);
  const finishedRef = useRef(false);

  const finalize = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const total = totalRef.current;
    const correct = correctRef.current;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    const avgReactionMs = total > 0 ? Math.round(reactionSumRef.current / total) : undefined;
    const xpEarned = Math.round(35 + correct * 5 + (accuracy >= 85 ? 25 : 0));

    onComplete({
      sessionId: `spd-${Date.now().toString(36)}`,
      pillar: 'speed',
      gameTitle: meta.title,
      score: Math.max(0, scoreRef.current),
      accuracy,
      correctCount: correct,
      totalCount: total,
      durationMs: Math.max(1000, Date.now() - sessionStartRef.current),
      avgReactionMs,
      xpEarned,
      isPersonalBest: false,
      stagePlayed: stage,
      completedAt: new Date().toISOString(),
      isWorkoutModule,
    });
  }, [onComplete, meta.title, stage, isWorkoutModule]);

  // Fair countdown timer (pauses cleanly when Pause overlay is open)
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          finalize();
          return 0;
        }
        if (prev <= 6) soundEngine.playTick(soundEnabled);
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused, finalize, soundEnabled]);

  const handleAnswer = (optionId: string) => {
    if (paused || finishedRef.current) return;
    const reactionMs = Math.max(140, Date.now() - promptStartRef.current);
    const isCorrect = optionId === prompt.correctOptionId;

    const nextCombo = isCorrect ? combo + 1 : 0;
    const delta = scoreSpeedHit(isCorrect, reactionMs, combo, stage);
    const nextScore = Math.max(0, score + delta);

    reactionSumRef.current += reactionMs;
    totalRef.current += 1;
    if (isCorrect) correctRef.current += 1;
    scoreRef.current = nextScore;

    setScore(nextScore);
    setCombo(nextCombo);
    setTotalCount(totalRef.current);
    setCorrectCount(correctRef.current);
    setLastReactionMs(reactionMs);
    setFlashState(isCorrect ? 'correct' : 'wrong');

    if (isCorrect) {
      soundEngine.playCorrect(soundEnabled);
      triggerHaptic('correct', hapticsEnabled);
    } else {
      soundEngine.playIncorrect(soundEnabled);
      triggerHaptic('incorrect', hapticsEnabled);
    }

    const nextIdx = promptIndex + 1;
    setPromptIndex(nextIdx);
    setPrompt(generateSpeedPrompt(stage, nextIdx));
    promptStartRef.current = Date.now();

    window.setTimeout(() => setFlashState('idle'), 180);
  };

  const pctLeft = Math.round((secondsLeft / durationSec) * 100);

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col justify-between px-4 py-4">
      {/* Header */}
      <header className="space-y-2.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onPauseRequest}
            className="flex h-10 w-10 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            aria-label="Pause game"
          >
            <Pause className="h-4 w-4" />
          </button>

          <div
            className="font-mono-num flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold"
            style={{
              backgroundColor: secondsLeft <= 8 ? 'var(--state-incorrect-soft)' : meta.softAccentVar,
              color: secondsLeft <= 8 ? 'var(--state-incorrect)' : meta.accentVar,
            }}
          >
            <Timer className="h-4 w-4" />
            {secondsLeft}s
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
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--bg-surface-subtle)' }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${pctLeft}%`,
              backgroundColor: secondsLeft <= 8 ? 'var(--state-incorrect)' : meta.accentVar,
            }}
          />
        </div>
      </header>

      {/* Main Prompt Stage */}
      <main className="my-auto flex flex-col items-center py-4">
        {showRuleHint && (
          <div
            className="mb-4 w-full rounded-2xl p-3 text-center text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            {meta.howItWorks}
          </div>
        )}

        <div
          className="mb-3 rounded-full px-3.5 py-1 text-xs font-bold tracking-[0.12em] uppercase"
          style={{ backgroundColor: meta.softAccentVar, color: meta.accentVar }}
        >
          {prompt.kind === 'stroop'
            ? prompt.rule === 'ink-color'
              ? 'Tap the INK COLOR'
              : 'Tap the WORD MEANING'
            : 'Are the SHAPES identical?'}
        </div>

        <div
          className="outlier-stage flex min-h-[168px] w-full items-center justify-center rounded-3xl p-6 transition-colors duration-150"
          style={{
            borderColor:
              flashState === 'correct'
                ? 'var(--state-correct)'
                : flashState === 'wrong'
                  ? 'var(--state-incorrect)'
                  : 'var(--border-subtle)',
          }}
        >
          {prompt.kind === 'stroop' ? (
            <span
              className="font-display text-5xl font-bold tracking-tight select-none"
              style={{ color: prompt.inkColor.hex }}
            >
              {prompt.wordLabel}
            </span>
          ) : (
            <div className="flex items-center gap-10 text-6xl select-none">
              <span style={{ color: prompt.leftColor }}>{prompt.leftSymbol}</span>
              <span className="text-xl font-bold" style={{ color: 'var(--ink-muted)' }}>
                vs
              </span>
              <span style={{ color: prompt.rightColor }}>{prompt.rightSymbol}</span>
            </div>
          )}
        </div>

        {/* Tactile Controls */}
        <div className="mt-6 w-full">
          {prompt.kind === 'stroop' ? (
            <div className="grid grid-cols-2 gap-3">
              {STROOP_COLORS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleAnswer(opt.id)}
                  className="outlier-tile outlier-tile-interactive flex min-h-[56px] items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-base font-bold"
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: opt.hex }}
                    aria-hidden="true"
                  />
                  {opt.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleAnswer('same')}
                className="outlier-tile outlier-tile-interactive min-h-[60px] rounded-2xl text-base font-bold"
              >
                Same Shape
              </button>
              <button
                type="button"
                onClick={() => handleAnswer('different')}
                className="outlier-tile outlier-tile-interactive min-h-[60px] rounded-2xl text-base font-bold"
              >
                Different
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Live Metrics Footer */}
      <footer className="flex items-center justify-between text-xs" style={{ color: 'var(--ink-secondary)' }}>
        <span className="font-mono-num font-bold">Score: {score}</span>
        <span className="font-mono-num inline-flex items-center gap-1">
          <Flame className="h-3.5 w-3.5" style={{ color: combo >= 3 ? meta.accentVar : 'var(--ink-muted)' }} />
          {combo}x · {correctCount}/{totalCount}
        </span>
        <span className="font-mono-num">{lastReactionMs ? `${lastReactionMs} ms` : '— ms'}</span>
      </footer>
    </div>
  );
}
