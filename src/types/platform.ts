import type { DifficultyStage } from '../engine/adaptiveDifficulty';

export type CognitivePillarId = 'visual' | 'logic' | 'memory' | 'speed' | 'numerical';

export type PlatformTab = 'home' | 'games' | 'compete' | 'progress';

export interface CognitiveGameMeta {
  id: CognitivePillarId;
  title: string;
  subtitle: string;
  pillarLabel: string;
  whatItTests: string;
  howItWorks: string;
  typicalDurationLabel: string;
  estimatedSeconds: number;
  accentVar: string;
  softAccentVar: string;
  mechanics: string[];
}

export interface PillarSkillRecord {
  pillar: CognitivePillarId;
  skillScore: number; // 0..1000 game-performance index (not clinical IQ)
  stage: DifficultyStage;
  sessionsCompleted: number;
  bestScore: number;
  avgAccuracy: number; // 0..100
  bestReactionMs?: number;
  bestMemorySpan?: number;
  lastPlayedAt?: string;
}

export interface CognitiveSessionSummary {
  sessionId: string;
  pillar: CognitivePillarId;
  gameTitle: string;
  score: number;
  accuracy: number; // 0..100
  correctCount: number;
  totalCount: number;
  durationMs: number;
  avgReactionMs?: number;
  maxSpanReached?: number;
  xpEarned: number;
  isPersonalBest: boolean;
  stagePlayed: DifficultyStage;
  completedAt: string;
  isWorkoutModule?: boolean;
}

export interface DailyWorkoutModule {
  moduleIndex: number;
  pillar: CognitivePillarId;
  title: string;
  targetSeconds: number;
  stage: DifficultyStage;
  completed: boolean;
  summary?: CognitiveSessionSummary;
}

export interface DailyWorkoutPlan {
  dateKey: string; // YYYY-MM-DD UTC
  modules: DailyWorkoutModule[];
  startedAt?: string;
  completedAt?: string;
  totalXpEarned: number;
}

export interface PlatformProfile {
  onboardingCompleted: boolean;
  selectedInterests: CognitivePillarId[];
  streakShields: number; // Max 2; +1 earned every 7 streak days
  lastShieldGrantStreak: number;
  pillarSkills: Record<CognitivePillarId, PillarSkillRecord>;
  recentSessions: CognitiveSessionSummary[];
  todayWorkout: DailyWorkoutPlan | null;
  workoutsCompleted: number;
  bestDailyWorkoutScore: number;
}

export interface PlatformRankTier {
  level: number;
  tierName: string;
  subTier: string;
  title: string;
  minXp: number;
  nextLevelXp: number | null;
  progressPct: number;
}

export const COGNITIVE_GAMES: readonly CognitiveGameMeta[] = [
  {
    id: 'visual',
    title: 'Optical Edge',
    subtitle: 'Spot anomalies, rotations & visual matrices',
    pillarLabel: 'Visual Intelligence',
    whatItTests: 'Visual perception, spatial orientation & pattern spotting',
    howItWorks: 'Inspect the visual grid or shape pattern and tap the single element that breaks the rule.',
    typicalDurationLabel: '2 min',
    estimatedSeconds: 110,
    accentVar: 'var(--pillar-visual)',
    softAccentVar: 'var(--pillar-visual-soft)',
    mechanics: ['Optical Grids', 'Symmetry & Rotation', 'Visual Matrices'],
  },
  {
    id: 'logic',
    title: 'Deduction Lab',
    subtitle: 'Eliminate false leads & uncover hidden rules',
    pillarLabel: 'Logical Reasoning',
    whatItTests: 'Deductive reasoning, rule induction & classification',
    howItWorks: 'Analyze relationships, clues, or word connections to isolate the one defensible outlier.',
    typicalDurationLabel: '2 min',
    estimatedSeconds: 120,
    accentVar: 'var(--pillar-logic)',
    softAccentVar: 'var(--pillar-logic-soft)',
    mechanics: ['Clue Elimination', 'Word Connections', 'Lateral Deduction'],
  },
  {
    id: 'memory',
    title: 'Recall Matrix',
    subtitle: 'Memorize tile grids & digit sequences',
    pillarLabel: 'Memory',
    whatItTests: 'Visuospatial working memory & sequence span',
    howItWorks: 'Watch tiles illuminate or digits flash briefly, then reproduce the exact pattern from memory.',
    typicalDurationLabel: '90 sec',
    estimatedSeconds: 90,
    accentVar: 'var(--pillar-memory)',
    softAccentVar: 'var(--pillar-memory-soft)',
    mechanics: ['Spatial Grid Recall', 'Forward Digit Span', 'Reverse Digit Span'],
  },
  {
    id: 'speed',
    title: 'Reflex Pulse',
    subtitle: 'Stroop color-word & rapid symbol matching',
    pillarLabel: 'Mental Speed',
    whatItTests: 'Processing speed, selective attention & impulse control',
    howItWorks: 'Respond rapidly before the 45-second timer expires. Follow the active rule—ink color or symbol match.',
    typicalDurationLabel: '45 sec',
    estimatedSeconds: 45,
    accentVar: 'var(--pillar-speed)',
    softAccentVar: 'var(--pillar-speed-soft)',
    mechanics: ['Stroop Color-Word', 'Rapid Symbol Duel', 'Rule-Switch Prompts'],
  },
  {
    id: 'numerical',
    title: 'Number Craft',
    subtitle: 'Mental arithmetic duels & target building',
    pillarLabel: 'Numerical Intelligence',
    whatItTests: 'Mental calculation, estimation & quantitative logic',
    howItWorks: 'Pick the larger expression or combine number tiles to reach the target value cleanly.',
    typicalDurationLabel: '90 sec',
    estimatedSeconds: 95,
    accentVar: 'var(--pillar-numerical)',
    softAccentVar: 'var(--pillar-numerical-soft)',
    mechanics: ['Expression Duel', 'Target Builder', 'Sequence Logic'],
  },
];

export function getGameMeta(pillar: CognitivePillarId): CognitiveGameMeta {
  return COGNITIVE_GAMES.find((g) => g.id === pillar) ?? COGNITIVE_GAMES[0];
}
