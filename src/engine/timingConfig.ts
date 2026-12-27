import type { Difficulty, GameMode } from '../types/puzzle';

export interface ModeTimingConfig {
  mode: GameMode;
  hasCountdown: boolean;
  durationSec: number | null;
  autoFailOnTimeout: boolean;
  trackElapsedMs: boolean;
  speedBonusEnabled: boolean;
  progressiveDifficulty: boolean;
  autoAdvanceOnAnswerMs: number | null;
}

export const MODE_TIMING_CONFIG: Record<GameMode, ModeTimingConfig> = {
  journey: {
    mode: 'journey',
    hasCountdown: false,
    durationSec: null,
    autoFailOnTimeout: false,
    trackElapsedMs: true,
    speedBonusEnabled: true,
    progressiveDifficulty: false,
    autoAdvanceOnAnswerMs: null,
  },
  daily: {
    mode: 'daily',
    hasCountdown: false,
    durationSec: null,
    autoFailOnTimeout: false,
    trackElapsedMs: true,
    speedBonusEnabled: true,
    progressiveDifficulty: true,
    autoAdvanceOnAnswerMs: null,
  },
  blitz: {
    mode: 'blitz',
    hasCountdown: true,
    durationSec: 60,
    autoFailOnTimeout: true,
    trackElapsedMs: true,
    speedBonusEnabled: true,
    progressiveDifficulty: true,
    autoAdvanceOnAnswerMs: 460,
  },
  friend: {
    mode: 'friend',
    hasCountdown: false,
    durationSec: null,
    autoFailOnTimeout: false,
    trackElapsedMs: true,
    speedBonusEnabled: true,
    progressiveDifficulty: true,
    autoAdvanceOnAnswerMs: null,
  },
  tournament: {
    mode: 'tournament',
    hasCountdown: false,
    durationSec: null,
    autoFailOnTimeout: false,
    trackElapsedMs: true,
    speedBonusEnabled: true,
    progressiveDifficulty: true,
    autoAdvanceOnAnswerMs: null,
  },
  seasonal: {
    mode: 'seasonal',
    hasCountdown: false,
    durationSec: null,
    autoFailOnTimeout: false,
    trackElapsedMs: true,
    speedBonusEnabled: true,
    progressiveDifficulty: false,
    autoAdvanceOnAnswerMs: null,
  },
  'shared-puzzle': {
    mode: 'shared-puzzle',
    hasCountdown: false,
    durationSec: null,
    autoFailOnTimeout: false,
    trackElapsedMs: true,
    speedBonusEnabled: true,
    progressiveDifficulty: false,
    autoAdvanceOnAnswerMs: null,
  },
};

export const ESTIMATED_SOLVE_SEC: Record<Difficulty, number> = {
  easy: 10,
  medium: 16,
  hard: 24,
};

export function getTimingConfig(mode: GameMode): ModeTimingConfig {
  return MODE_TIMING_CONFIG[mode];
}
