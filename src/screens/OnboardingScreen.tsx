import { useState } from 'react';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { PILLAR_ICONS } from '../components/games/GameIntroAndSummary';
import { COGNITIVE_GAMES, type CognitivePillarId } from '../types/platform';

interface OnboardingScreenProps {
  onComplete: (interests: CognitivePillarId[], calibrationScore: number) => void;
}

export function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const [step, setStep] = useState<'welcome' | 'interests' | 'calibrate' | 'result'>('welcome');
  const [selected, setSelected] = useState<CognitivePillarId[]>(['visual', 'memory', 'speed']);
  const [calIndex, setCalIndex] = useState(0);
  const [calCorrect, setCalCorrect] = useState(0);

  const toggleInterest = (id: CognitivePillarId) => {
    setSelected((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  };

  const handleCalAnswer = (isCorrect: boolean) => {
    const nextCorrect = calCorrect + (isCorrect ? 1 : 0);
    setCalCorrect(nextCorrect);
    if (calIndex === 0) {
      setCalIndex(1);
    } else {
      setStep('result');
    }
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col justify-between px-5 py-8">
      {step === 'welcome' && (
        <>
          <div className="flex items-center justify-between">
            <span className="font-mono-num text-xs font-bold tracking-[0.22em] uppercase">
              OUTLIER
            </span>
            <button
              type="button"
              onClick={() => onComplete(selected, 0)}
              className="text-xs font-semibold"
              style={{ color: 'var(--ink-muted)' }}
            >
              Skip
            </button>
          </div>

          <div className="my-auto space-y-6 py-6">
            <div
              className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent-primary-soft)', color: 'var(--accent-primary)' }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              5-Pillar Cognitive Training
            </div>

            <h1 className="font-display text-4xl leading-[1.1] font-semibold tracking-tight sm:text-5xl">
              Train your mind.
              <br />
              Discover your edge.
            </h1>

            <p className="max-w-sm text-base leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              Five distinct brain games across Visual, Logic, Memory, Mental Speed, and Numerical
              reasoning—personalized to your pace with zero sign-up required.
            </p>

            <div className="grid grid-cols-5 gap-2 pt-2">
              {COGNITIVE_GAMES.map((g) => {
                const Icon = PILLAR_ICONS[g.id];
                return (
                  <div
                    key={g.id}
                    className="flex flex-col items-center gap-1.5 rounded-2xl p-2.5 text-center"
                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                  >
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-xl"
                      style={{ backgroundColor: g.softAccentVar, color: g.accentVar }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="text-[10px] font-semibold leading-tight" style={{ color: 'var(--ink-secondary)' }}>
                      {g.pillarLabel.split(' ')[0]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep('interests')}
            className="btn-primary-tactile flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-base font-bold"
          >
            Get Started
            <ArrowRight className="h-4 w-4" />
          </button>
        </>
      )}

      {step === 'interests' && (
        <>
          <div className="flex items-center justify-between">
            <span className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--ink-muted)' }}>
              Step 1 of 2
            </span>
            <button
              type="button"
              onClick={() => onComplete(selected, 0)}
              className="text-xs font-semibold"
              style={{ color: 'var(--ink-muted)' }}
            >
              Skip
            </button>
          </div>

          <div className="my-auto space-y-5 py-4">
            <div>
              <h1 className="font-display text-3xl font-semibold tracking-tight">
                What do you want to sharpen?
              </h1>
              <p className="mt-1.5 text-sm" style={{ color: 'var(--ink-secondary)' }}>
                Pick your focus areas. We will tailor your first Daily Brain Training workout.
              </p>
            </div>

            <div className="space-y-2.5">
              {COGNITIVE_GAMES.map((g) => {
                const Icon = PILLAR_ICONS[g.id];
                const isSelected = selected.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleInterest(g.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl p-3.5 text-left transition-all"
                    style={{
                      backgroundColor: isSelected ? g.softAccentVar : 'var(--bg-surface)',
                      border: `1.5px solid ${isSelected ? g.accentVar : 'var(--border-subtle)'}`,
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style={{ backgroundColor: g.softAccentVar, color: g.accentVar }}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold">{g.pillarLabel}</div>
                        <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                          {g.subtitle}
                        </div>
                      </div>
                    </div>
                    <div
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: isSelected ? g.accentVar : 'transparent',
                        border: `1.5px solid ${isSelected ? g.accentVar : 'var(--border-strong)'}`,
                        color: '#FFFFFF',
                      }}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep('calibrate')}
            className="btn-primary-tactile flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-base font-bold"
          >
            Try 2-Step Warm-Up
            <ArrowRight className="h-4 w-4" />
          </button>
        </>
      )}

      {step === 'calibrate' && (
        <>
          <div className="flex items-center justify-between">
            <span className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--accent-primary)' }}>
              Quick Warm-Up · {calIndex + 1}/2
            </span>
          </div>

          <div className="my-auto space-y-6 py-4">
            {calIndex === 0 ? (
              <>
                <div className="text-center">
                  <span
                    className="rounded-full px-3 py-1 text-[11px] font-bold tracking-wider uppercase"
                    style={{ backgroundColor: 'var(--pillar-numerical-soft)', color: 'var(--pillar-numerical)' }}
                  >
                    Numerical Check
                  </span>
                  <h2 className="font-display mt-3 text-3xl font-semibold">Which value is larger?</h2>
                </div>
                <div className="grid grid-cols-2 gap-3.5">
                  <button
                    type="button"
                    onClick={() => handleCalAnswer(false)}
                    className="outlier-tile outlier-tile-interactive font-mono-num flex min-h-[110px] items-center justify-center rounded-3xl text-2xl font-bold"
                  >
                    14 × 5
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCalAnswer(true)}
                    className="outlier-tile outlier-tile-interactive font-mono-num flex min-h-[110px] items-center justify-center rounded-3xl text-2xl font-bold"
                  >
                    24 × 3
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="text-center">
                  <span
                    className="rounded-full px-3 py-1 text-[11px] font-bold tracking-wider uppercase"
                    style={{ backgroundColor: 'var(--pillar-speed-soft)', color: 'var(--pillar-speed)' }}
                  >
                    Mental Speed · Stroop
                  </span>
                  <h2 className="font-display mt-3 text-2xl font-semibold">
                    Tap the INK COLOR (not the word)
                  </h2>
                </div>
                <div className="outlier-stage flex min-h-[130px] items-center justify-center rounded-3xl">
                  <span className="font-display text-5xl font-bold" style={{ color: '#2563EB' }}>
                    RED
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleCalAnswer(false)}
                    className="outlier-tile outlier-tile-interactive min-h-[56px] rounded-2xl text-base font-bold"
                  >
                    RED
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCalAnswer(true)}
                    className="outlier-tile outlier-tile-interactive min-h-[56px] rounded-2xl text-base font-bold"
                  >
                    BLUE
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
            Instant result · No sign-up or paywall
          </div>
        </>
      )}

      {step === 'result' && (
        <>
          <div />
          <div className="my-auto space-y-5 text-center">
            <div
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl"
              style={{ backgroundColor: 'var(--state-correct-soft)', color: 'var(--state-correct)' }}
            >
              <Sparkles className="h-8 w-8" />
            </div>
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              {calCorrect === 2 ? 'Sharp instincts!' : 'Calibration complete'}
            </h1>
            <p className="mx-auto max-w-xs text-sm" style={{ color: 'var(--ink-secondary)' }}>
              You got {calCorrect}/2 on the warm-up. Your personalized 5-pillar Daily Brain Training
              workout is ready.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onComplete(selected, calCorrect * 50)}
            className="btn-primary-tactile flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-base font-bold"
          >
            Enter OUTLIER
            <ArrowRight className="h-4 w-4" />
          </button>
        </>
      )}
    </div>
  );
}
