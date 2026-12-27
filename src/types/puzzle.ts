export type WorldId =
  | 'observation'
  | 'connections'
  | 'logic'
  | 'patterns'
  | 'deception'
  | 'mastery';

export type PuzzleFamily = 'SEE' | 'THINK' | 'LOGIC' | 'CRACK' | 'TWIST';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type GameMode = 'journey' | 'daily' | 'blitz' | 'friend';

export type NavTab = 'journey' | 'daily' | 'blitz' | 'mastery';

export type PuzzleLayout =
  | 'grid-2x2'
  | 'optical-3x3'
  | 'word-stack'
  | 'sequence-rail'
  | 'clue-elimination';

export type SeeVisualSpec =
  | {
      kind: 'field-wedge';
      rotation: number;
    }
  | {
      kind: 'polygon';
      sides: number;
      rotation: number;
    }
  | {
      kind: 'asymmetric-glyph';
      rotation: number;
      mirrored: boolean;
    }
  | {
      kind: 'concentric-rings';
      colors: [string, string, string];
    }
  | {
      kind: 'overlap-pair';
      topShape: 'circle' | 'square';
      rotation: number;
    }
  | {
      kind: 'orbit-dial';
      direction: 'cw' | 'ccw';
      startAngle: number;
    }
  | {
      kind: 'dot-grid';
      dots: Array<[number, number]>;
    }
  | {
      kind: 'bars-rhythm';
      heights: [number, number, number, number]; // 1..4
    }
  | {
      kind: 'field-shape';
      shape: 'circle' | 'square' | 'diamond' | 'triangle';
      fill: 'solid' | 'ring';
      rotation?: number;
    }
  | {
      kind: 'clock-dial';
      hour: number; // 1..12
      minute: number; // 0..59
    };

export interface PuzzleOption {
  id: string;
  label: string;
  sublabel?: string;
  proofLabel?: string;
  visual?: SeeVisualSpec;
}

export interface Puzzle {
  id: string;
  worldId: WorldId;
  family: PuzzleFamily;
  layout: PuzzleLayout;
  type: string;
  difficulty: Difficulty;
  prompt: string;
  premise?: string; // Optional logical rule or scenario box for clue-elimination & twist puzzles
  options: PuzzleOption[];
  correctOptionIds: string[];
  preserveOrder?: boolean;
  explanation: string;
  ruleTag: string;
}

export interface LevelDefinition {
  id: string; // e.g. 'w1-c1-l1'
  number: number; // 1..24
  worldId: WorldId;
  chapterId: string;
  title: string;
  subtitle: string;
  difficulty: Difficulty;
  puzzleIds: string[];
  xpReward: number;
}

export interface ChapterDefinition {
  id: string;
  worldId: WorldId;
  index: number; // 1 or 2
  title: string;
  subtitle: string;
  levelIds: string[];
  chapterBonusXp: number;
}

export interface WorldDefinition {
  id: WorldId;
  index: number; // 1..6
  name: string;
  subtitle: string;
  description: string;
  accentVar: string;
  softVar: string;
  unlockStarsRequired: number;
  previousWorldId?: WorldId;
  chapterIds: string[];
}

export interface LevelRecord {
  levelId: string;
  stars: number; // 0..3
  bestScore: number;
  bestAccuracy: number; // 0..100
  attemptsCount: number;
  completedAt: string;
}

export interface DailyRecord {
  dailyKey: string;
  score: number;
  correctCount: number;
  totalCount: number;
  timeMs: number;
  completedAt: string;
}

export type AchievementId =
  | 'first-discovery'
  | 'sharp-eye'
  | 'pattern-hunter'
  | 'logic-master'
  | 'perfect-run'
  | 'seven-day-streak'
  | 'blitz-runner'
  | 'world-explorer'
  | 'outlier-elite';

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  description: string;
  xpBonus: number;
  iconName:
    | 'sparkles'
    | 'eye'
    | 'hash'
    | 'brain'
    | 'award'
    | 'flame'
    | 'zap'
    | 'compass'
    | 'crown';
}

export interface PuzzleAttempt {
  puzzleId: string;
  family: PuzzleFamily;
  difficulty: Difficulty;
  selectedOptionId: string;
  isCorrect: boolean;
  pointsEarned: number;
  elapsedMs: number;
}

export interface SessionResult {
  mode: GameMode;
  levelId?: string;
  dailyKey?: string;
  friendSeed?: string;
  puzzles: Puzzle[];
  attempts: PuzzleAttempt[];
  totalScore: number;
  correctCount: number;
  totalCount: number;
  accuracy: number;
  totalTimeMs: number;
  bestStreakInSession: number;
  starsEarned: number; // 0..3 for Journey
  xpEarned: number;
  previousXp: number;
  newXp: number;
  levelUnlockedId?: string;
  chapterClearedTitle?: string;
  worldClearedName?: string;
  newlyUnlockedAchievements: AchievementId[];
  completedAt: string;
}

export interface FamilyStats {
  played: number;
  correct: number;
}

export interface PlayerProgress {
  version: 2;
  xp: number;
  totalPuzzlesSolved: number;
  totalPuzzlesPlayed: number;
  totalScore: number;
  bestSessionScore: number;
  currentDailyStreak: number;
  longestDailyStreak: number;
  dailyRecords: Record<string, DailyRecord>;
  levelRecords: Record<string, LevelRecord>;
  unlockedAchievements: AchievementId[];
  solvedPuzzleIds: string[];
  blitzBestScore: number;
  blitzBestSolved: number;
  blitzRunsPlayed: number;
  familyStats: Record<PuzzleFamily, FamilyStats>;
  lastPlayedAt: string | null;
}

export interface PlayerPreferences {
  theme: 'light' | 'dark';
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  reduceMotion: boolean;
}
