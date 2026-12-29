import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Calculator,
  Check,
  Clock,
  Eye,
  Grid2x2,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { DIFFICULTY_STAGES } from '../../engine/adaptiveDifficulty';
import {
  buildSpoilerFreeShareText,
  shareSpoilerFreeText,
} from '../../engine/shareCard';
import {
  getGameMeta,
  type CognitivePillarId,
  type CognitiveSessionSummary,
  type DailyWorkoutPlan,
  type PillarSkillRecord,
} from '../../types/platform';

export const PILLAR_ICONS: Record<CognitivePillarId, typeof Eye> = {
  visual: Eye,
  logic: Brain,
  memory: Grid2x2,
  speed: Zap,
  numerical: Calculator,
};

interface GameIntroProps {
  pillar: CognitivePillarId;
  skill: PillarSkillRecord;
  workoutProgressLabel?: string;
  onStart: () => void;
  onBack: () => void;
}

export function GameIntroScreen({
  pillar,
  skill,
  workoutProgressLabel,
  onStart,
  onBack,
}: GameIntroProps) {
  const meta = getGameMeta(pillar);
  const Icon = PILLAR_ICONS[pillar];

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col justify-between px-4 py-6">
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
        {workoutProgressLabel && (
          <span
            className="font-mono-num rounded-full px-3 py-1 text-[11px] font-bold"
            style={{ backgroundColor: 'var(--accent-primary-soft)', color: 'var(--accent-primary)' }}
          >
            {workoutProgressLabel}
          </span>
        )}
      </header>

      <main className="my-auto space-y-6 py-6">
        <div className="flex flex-col items-center text-center">
          <div
            className="flex h-16 w-16 items-center justify-center rounded-3xl"
            style={{ backgroundColor: meta.softAccentVar, color: meta.accentVar }}
          >
            <Icon className="h-8 w-8" />
          </div>
          <span
            className="font-mono-num mt-4 text-[11px] font-bold tracking-[0.16em] uppercase"
            style={{ color: meta.accentVar }}
          >
            {meta.pillarLabel}
          </span>
          <h1 className="font-display mt-1 text-4xl font-semibold tracking-tight">{meta.title}</h1>
          <p className="mt-2 max-w-sm text-sm" style={{ color: 'var(--ink-secondary)' }}>
            {meta.subtitle}
          </p>
        </div>

        <section
          className="rounded-3xl p-5 space-y-3"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
        >
          <div>
            <div className="text-[11px] font-bold tracking-wider uppercase" style={{ color: 'var(--ink-muted)' }}>
              How It Works
            </div>
            <p className="mt-1 text-sm">{meta.howItWorks}</p>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {meta.mechanics.map((m) => (
              <span
                key={m}
                className="rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                style={{ backgroundColor: meta.softAccentVar, color: meta.accentVar }}
              >
                {m}
              </span>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-3 gap-2.5 text-center">
          <div
            className="rounded-2xl p-3"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <div className="font-mono-num text-base font-bold">
              Stage {skill.stage}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {DIFFICULTY_STAGES[skill.stage].label}
            </div>
          </div>
          <div
            className="rounded-2xl p-3"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <div className="font-mono-num flex items-center justify-center gap-1 text-base font-bold">
              <Clock className="h-3.5 w-3.5" style={{ color: meta.accentVar }} />
              {meta.typicalDurationLabel}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              Duration
            </div>
          </div>
          <div
            className="rounded-2xl p-3"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <div className="font-mono-num text-base font-bold">
              {skill.bestScore > 0 ? skill.bestScore : '—'}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              Personal Best
            </div>
          </div>
        </section>
      </main>

      <button
        type="button"
        onClick={onStart}
        className="btn-primary-tactile flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-base font-bold"
      >
        <Play className="h-4 w-4 fill-current" />
        Start {meta.title}
      </button>
    </div>
  );
}

interface PauseModalProps {
  open: boolean;
  pillar: CognitivePillarId;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onResume: () => void;
  onQuit: () => void;
}

export function GamePauseModal({
  open,
  pillar,
  soundEnabled,
  onToggleSound,
  onResume,
  onQuit,
}: PauseModalProps) {
  if (!open) return null;
  const meta = getGameMeta(pillar);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Game paused"
    >
      <div
        className="w-full max-w-sm rounded-3xl p-6 space-y-5"
        style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
      >
        <div className="text-center">
          <span
            className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase"
            style={{ color: meta.accentVar }}
          >
            Paused
          </span>
          <h2 className="font-display mt-1 text-2xl font-semibold">{meta.title}</h2>
          <p className="mt-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
            {meta.howItWorks}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleSound}
          className="flex w-full items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold"
          style={{ backgroundColor: 'var(--bg-stage)' }}
        >
          <span>Sound Effects</span>
          {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </button>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="btn-primary-tactile w-full rounded-2xl py-3.5 text-sm font-bold"
          >
            Resume Game
          </button>
          <button
            type="button"
            onClick={onQuit}
            className="w-full rounded-2xl py-3 text-sm font-semibold"
            style={{ backgroundColor: 'var(--bg-stage)', color: 'var(--ink-secondary)' }}
          >
            Exit to Hub
          </button>
        </div>
      </div>
    </div>
  );
}

interface CognitiveSummaryProps {
  summary: CognitiveSessionSummary;
  workout?: DailyWorkoutPlan | null;
  streakDays?: number;
  nextWorkoutModuleTitle?: string;
  workoutCompleted?: boolean;
  onContinueNext?: () => void;
  onReplay: () => void;
  onDone: () => void;
}

export function CognitiveSummaryScreen({
  summary,
  workout,
  streakDays = 0,
  nextWorkoutModuleTitle,
  workoutCompleted,
  onContinueNext,
  onReplay,
  onDone,
}: CognitiveSummaryProps) {
  const meta = getGameMeta(summary.pillar);
  const Icon = PILLAR_ICONS[summary.pillar];
  const [shareState, setShareState] = useState<'idle' | 'shared' | 'copied'>('idle');

  const handleShare = async () => {
    const text = buildSpoilerFreeShareText({
      summary,
      workout: workoutCompleted ? workout : null,
      streakDays,
    });
    const res = await shareSpoilerFreeText(text);
    if (res === 'shared' || res === 'copied') {
      setShareState(res);
      window.setTimeout(() => setShareState('idle'), 2200);
    }
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col justify-between px-4 py-6">
      <div className="my-auto space-y-6">
        <div className="flex flex-col items-center text-center">
          <div
            className="flex h-16 w-16 items-center justify-center rounded-3xl"
            style={{ backgroundColor: meta.softAccentVar, color: meta.accentVar }}
          >
            {workoutCompleted ? <Trophy className="h-8 w-8" /> : <Icon className="h-8 w-8" />}
          </div>
          <span
            className="font-mono-num mt-4 text-[11px] font-bold tracking-[0.16em] uppercase"
            style={{ color: meta.accentVar }}
          >
            {workoutCompleted
              ? 'Daily Brain Training Complete'
              : summary.isPersonalBest
                ? 'New Personal Best'
                : `${meta.pillarLabel} Complete`}
          </span>
          <h1 className="font-display mt-1 text-4xl font-semibold tracking-tight">
            {summary.score} pts
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            {summary.correctCount}/{summary.totalCount} accurate · +{summary.xpEarned} XP earned
          </p>
        </div>

        <section
          className="grid grid-cols-3 gap-2.5 rounded-3xl p-4 text-center"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
        >
          <div>
            <div className="font-mono-num text-xl font-bold">{summary.accuracy}%</div>
            <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              Accuracy
            </div>
          </div>
          <div>
            <div className="font-mono-num text-xl font-bold">
              {summary.avgReactionMs
                ? `${summary.avgReactionMs}ms`
                : summary.maxSpanReached
                  ? `${summary.maxSpanReached}`
                  : `${Math.round(summary.durationMs / 1000)}s`}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {summary.avgReactionMs ? 'Avg Reflex' : summary.maxSpanReached ? 'Max Span' : 'Time'}
            </div>
          </div>
          <div>
            <div className="font-mono-num text-xl font-bold" style={{ color: 'var(--accent-primary)' }}>
              +{summary.xpEarned}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              XP
            </div>
          </div>
        </section>

        {workoutCompleted && (
          <div
            className="flex items-center gap-3 rounded-2xl p-4"
            style={{ backgroundColor: 'var(--state-correct-soft)', border: '1px solid var(--state-correct-border)' }}
          >
            <Sparkles className="h-5 w-5 shrink-0" style={{ color: 'var(--state-correct)' }} />
            <div className="text-xs">
              <div className="font-bold">Daily Workout Bonus (+150 XP)</div>
              <p className="mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                You trained all 5 cognitive pillars today. Your streak and Edge Profile are updated.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        {nextWorkoutModuleTitle && onContinueNext ? (
          <button
            type="button"
            onClick={onContinueNext}
            className="btn-primary-tactile flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-sm font-bold"
          >
            Next Module: {nextWorkoutModuleTitle}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onDone}
            className="btn-primary-tactile flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-sm font-bold"
          >
            Continue to Home
            <ArrowRight className="h-4 w-4" />
          </button>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl py-3 text-xs font-bold"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            {shareState === 'idle' ? (
              <>
                <Share2 className="h-3.5 w-3.5" />
                Share Edge Card
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" style={{ color: 'var(--state-correct)' }} />
                {shareState === 'shared' ? 'Shared!' : 'Copied!'}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl py-3 text-xs font-bold"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Play Fresh Round
          </button>
        </div>
      </div>
    </div>
  );
}
