import { getPuzzleById } from '../data/puzzles';
import type { PlayerProgress, Puzzle } from '../types/puzzle';

export type DifficultyStage = 1 | 2 | 3 | 4 | 5 | 6;

export interface DifficultyStageMeta {
  stage: DifficultyStage;
  label: string;
  shortLabel: string;
  targetAccuracy: number;
}

export const DIFFICULTY_STAGES: Record<DifficultyStage, DifficultyStageMeta> = {
  1: { stage: 1, label: 'Warm-up', shortLabel: 'S1', targetAccuracy: 90 },
  2: { stage: 2, label: 'Standard', shortLabel: 'S2', targetAccuracy: 82 },
  3: { stage: 3, label: 'Sharp', shortLabel: 'S3', targetAccuracy: 75 },
  4: { stage: 4, label: 'Advanced', shortLabel: 'S4', targetAccuracy: 68 },
  5: { stage: 5, label: 'Expert', shortLabel: 'S5', targetAccuracy: 60 },
  6: { stage: 6, label: 'Master', shortLabel: 'S6', targetAccuracy: 55 },
};

/**
 * Evaluates actual puzzle complexity across reasoning steps, layout density,
 * premise constraints, and family mechanics to classify every puzzle into
 * one of six stages (1: Warm-up -> 6: Master).
 */
export function computePuzzleStage(puzzle: Puzzle): DifficultyStage {
  let score = puzzle.difficulty === 'easy' ? 1.2 : puzzle.difficulty === 'medium' ? 3.0 : 4.6;

  // Higher information density / visual field scanning
  if (puzzle.layout === 'optical-3x3') score += 0.4;
  if (puzzle.layout === 'clue-elimination' && puzzle.premise) score += 0.5;
  if (puzzle.layout === 'sequence-rail') score += 0.35;

  // World 5 Deception & World 6 Mastery carry higher lateral/mixed complexity
  if (puzzle.worldId === 'deception') score += 0.45;
  if (puzzle.worldId === 'mastery') score += 0.9;

  // Multi-step visual & deduction types
  if (
    puzzle.type.includes('orbit') ||
    puzzle.type.includes('occlusion') ||
    puzzle.type.includes('mirror') ||
    puzzle.type.includes('modulo') ||
    puzzle.type.includes('alphabetical')
  ) {
    score += 0.45;
  }

  const clamped = Math.max(1, Math.min(6, Math.round(score)));
  return clamped as DifficultyStage;
}

export interface AdaptiveSkillSnapshot {
  skillIndex: number; // 1.0 .. 6.0
  recommendedStage: DifficultyStage;
  recentAccuracy: number | null;
  avgResponseMs: number | null;
  adaptationStatus: 'calibrating' | 'stepping-up' | 'balanced' | 'supporting';
  adaptationNote: string;
}

/**
 * Monitors individual player accuracy, response speed, recent sessions, and
 * encounter history to adapt puzzle stage selection within a level's range.
 */
export function computeAdaptiveSkill(progress: PlayerProgress): AdaptiveSkillSnapshot {
  const recentAttempts = progress.sessionHistory
    .slice(0, 5)
    .flatMap((s) => s.attempts)
    .slice(0, 20);

  if (recentAttempts.length < 3) {
    return {
      skillIndex: 1.5,
      recommendedStage: 1,
      recentAccuracy: null,
      avgResponseMs: null,
      adaptationStatus: 'calibrating',
      adaptationNote: 'Calibrating to your pace as you solve your first puzzles.',
    };
  }

  const correctCount = recentAttempts.filter((a) => a.isCorrect).length;
  const recentAccuracy = Math.round((correctCount / recentAttempts.length) * 100);
  const avgResponseMs = Math.round(
    recentAttempts.reduce((sum, a) => sum + a.elapsedMs, 0) / recentAttempts.length
  );

  // Average stage of puzzles solved correctly
  const solvedStages = recentAttempts
    .filter((a) => a.isCorrect)
    .map((a) => {
      const p = getPuzzleById(a.puzzleId);
      return p ? computePuzzleStage(p) : 2;
    });
  const avgSolvedStage =
    solvedStages.length > 0
      ? solvedStages.reduce((s, v) => s + v, 0) / solvedStages.length
      : 1.5;

  // Performance delta from accuracy + confident speed (< 7s)
  let delta = 0;
  if (recentAccuracy >= 88) delta += 0.85;
  else if (recentAccuracy >= 75) delta += 0.35;
  else if (recentAccuracy < 50) delta -= 0.75;

  if (avgResponseMs <= 6500 && recentAccuracy >= 75) delta += 0.35;

  const skillIndex = Number(Math.max(1, Math.min(6, avgSolvedStage + delta)).toFixed(2));
  const recommendedStage = Math.max(1, Math.min(6, Math.round(skillIndex))) as DifficultyStage;

  let adaptationStatus: AdaptiveSkillSnapshot['adaptationStatus'] = 'balanced';
  let adaptationNote = `Steady rhythm at Stage ${recommendedStage} (${DIFFICULTY_STAGES[recommendedStage].label}).`;

  if (recentAccuracy >= 85) {
    adaptationStatus = 'stepping-up';
    adaptationNote = `High precision (${recentAccuracy}%) — introducing sharper Stage ${recommendedStage} challenges.`;
  } else if (recentAccuracy < 55) {
    adaptationStatus = 'supporting';
    adaptationNote = `Building confidence with clearer Stage ${recommendedStage} patterns before ramping up.`;
  }

  return {
    skillIndex,
    recommendedStage,
    recentAccuracy,
    avgResponseMs,
    adaptationStatus,
    adaptationNote,
  };
}

// ============================================================================
// OUTLIER INTELLIGENCE PROFILE (7 Game-Performance Dimensions)
// ============================================================================

export type IntelligenceDimensionId =
  | 'visual-perception'
  | 'spatial-reasoning'
  | 'word-associations'
  | 'logical-reasoning'
  | 'pattern-recognition'
  | 'numerical-reasoning'
  | 'lateral-thinking';

export interface IntelligenceDimensionMetric {
  id: IntelligenceDimensionId;
  label: string;
  shortLabel: string;
  colorVar: string;
  played: number;
  correct: number;
  accuracy: number; // 0..100
  rating: number; // 0..100 composite game-performance indicator
}

export interface IntelligenceProfile {
  dimensions: IntelligenceDimensionMetric[];
  overallIndex: number; // 0..100
  strengths: IntelligenceDimensionMetric[];
  focusAreas: IntelligenceDimensionMetric[];
  totalRecordedAttempts: number;
}

const DIMENSION_META: Record<
  IntelligenceDimensionId,
  { label: string; shortLabel: string; colorVar: string }
> = {
  'visual-perception': {
    label: 'Visual Perception',
    shortLabel: 'Visual',
    colorVar: 'var(--world-observation)',
  },
  'spatial-reasoning': {
    label: 'Spatial Reasoning',
    shortLabel: 'Spatial',
    colorVar: 'var(--world-observation)',
  },
  'word-associations': {
    label: 'Word Associations',
    shortLabel: 'Verbal',
    colorVar: 'var(--world-connections)',
  },
  'logical-reasoning': {
    label: 'Logical Reasoning',
    shortLabel: 'Logic',
    colorVar: 'var(--world-logic)',
  },
  'pattern-recognition': {
    label: 'Pattern Recognition',
    shortLabel: 'Patterns',
    colorVar: 'var(--world-patterns)',
  },
  'numerical-reasoning': {
    label: 'Numerical Reasoning',
    shortLabel: 'Numeric',
    colorVar: 'var(--world-patterns)',
  },
  'lateral-thinking': {
    label: 'Lateral Thinking',
    shortLabel: 'Lateral',
    colorVar: 'var(--world-deception)',
  },
};

export function mapPuzzleToDimension(puzzle: Puzzle): IntelligenceDimensionId {
  if (puzzle.family === 'SEE') {
    if (
      puzzle.layout === 'optical-3x3' ||
      puzzle.type.includes('mirror') ||
      puzzle.type.includes('occlusion') ||
      puzzle.type.includes('orbit') ||
      puzzle.type.includes('clock')
    ) {
      return 'spatial-reasoning';
    }
    return 'visual-perception';
  }
  if (puzzle.family === 'THINK') return 'word-associations';
  if (puzzle.family === 'LOGIC') return 'logical-reasoning';
  if (puzzle.family === 'TWIST') return 'lateral-thinking';
  // CRACK splits between Pattern Recognition (sequences/rails) & Numerical Reasoning (primes/ratios/values)
  if (puzzle.layout === 'sequence-rail' || puzzle.type.includes('rail') || puzzle.type.includes('fibonacci')) {
    return 'pattern-recognition';
  }
  return 'numerical-reasoning';
}

export function computeIntelligenceProfile(progress: PlayerProgress): IntelligenceProfile {
  const buckets: Record<IntelligenceDimensionId, { played: number; correct: number; weightedSum: number }> = {
    'visual-perception': { played: 0, correct: 0, weightedSum: 0 },
    'spatial-reasoning': { played: 0, correct: 0, weightedSum: 0 },
    'word-associations': { played: 0, correct: 0, weightedSum: 0 },
    'logical-reasoning': { played: 0, correct: 0, weightedSum: 0 },
    'pattern-recognition': { played: 0, correct: 0, weightedSum: 0 },
    'numerical-reasoning': { played: 0, correct: 0, weightedSum: 0 },
    'lateral-thinking': { played: 0, correct: 0, weightedSum: 0 },
  };

  let totalRecordedAttempts = 0;

  for (const session of progress.sessionHistory) {
    for (const attempt of session.attempts) {
      const puzzle = getPuzzleById(attempt.puzzleId);
      if (!puzzle) continue;
      const dim = mapPuzzleToDimension(puzzle);
      const stage = computePuzzleStage(puzzle);
      buckets[dim].played += 1;
      totalRecordedAttempts += 1;
      if (attempt.isCorrect) {
        buckets[dim].correct += 1;
        buckets[dim].weightedSum += 60 + stage * 7; // higher stage boosts mastery rating cleanly
      }
    }
  }

  const dimensions: IntelligenceDimensionMetric[] = (
    Object.keys(DIMENSION_META) as IntelligenceDimensionId[]
  ).map((id) => {
    const b = buckets[id];
    const accuracy = b.played > 0 ? Math.round((b.correct / b.played) * 100) : 0;
    const rating =
      b.played > 0 ? Math.min(100, Math.round(b.weightedSum / b.played)) : 0;
    return {
      id,
      ...DIMENSION_META[id],
      played: b.played,
      correct: b.correct,
      accuracy,
      rating,
    };
  });

  const activeDims = dimensions.filter((d) => d.played > 0);
  const overallIndex =
    activeDims.length > 0
      ? Math.round(activeDims.reduce((s, d) => s + d.rating, 0) / activeDims.length)
      : 0;

  const sortedByRating = [...activeDims].sort((a, b) => b.rating - a.rating);
  const strengths = sortedByRating.slice(0, 2);
  const focusAreas = [...activeDims].sort((a, b) => a.rating - b.rating).slice(0, 2);

  return {
    dimensions,
    overallIndex,
    strengths,
    focusAreas,
    totalRecordedAttempts,
  };
}
