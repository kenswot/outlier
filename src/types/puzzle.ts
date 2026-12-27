export type WorldId =
  | 'observation'
  | 'connections'
  | 'logic'
  | 'patterns'
  | 'deception'
  | 'mastery';

export type PuzzleFamily = 'SEE' | 'THINK' | 'LOGIC' | 'CRACK' | 'TWIST';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type GameMode =
  | 'journey'
  | 'daily'
  | 'blitz'
  | 'friend'
  | 'tournament'
  | 'seasonal'
  | 'shared-puzzle';

export type NavTab = 'journey' | 'daily' | 'blitz' | 'mastery';

export type ValidationStatus = 'approved' | 'pending' | 'rejected';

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
      heights: [number, number, number, number];
    }
  | {
      kind: 'field-shape';
      shape: 'circle' | 'square' | 'diamond' | 'triangle';
      fill: 'solid' | 'ring';
      rotation?: number;
    }
  | {
      kind: 'clock-dial';
      hour: number;
      minute: number;
    };

export interface PuzzleOption {
  id: string;
  label: string;
  sublabel?: string;
  proofLabel?: string;
  visual?: SeeVisualSpec;
}

export interface PuzzleScoringConfig {
  basePoints: number;
  maxStreakBonus: number;
  maxSpeedBonus: number;
}

export interface Puzzle {
  id: string;
  worldId: WorldId;
  family: PuzzleFamily;
  category?: string;
  subcategory?: string;
  layout: PuzzleLayout;
  type: string;
  difficulty: Difficulty;
  prompt: string;
  premise?: string;
  options: PuzzleOption[];
  correctOptionIds: string[];
  preserveOrder?: boolean;
  explanation: string;
  ruleTag: string;
  estimatedTimeSec?: number;
  scoringConfig?: PuzzleScoringConfig;
  validationStatus?: ValidationStatus;
  fingerprint?: string;
}

export interface LevelDefinition {
  id: string;
  number: number;
  worldId: WorldId;
  chapterId: string;
  title: string;
  subtitle: string;
  difficulty: Difficulty;
  puzzleIds: string[]; // Preferred initial puzzles; Replay dynamically draws fresh unseen puzzles
  puzzleCount?: number;
  xpReward: number;
}

export interface ChapterDefinition {
  id: string;
  worldId: WorldId;
  index: number;
  title: string;
  subtitle: string;
  levelIds: string[];
  chapterBonusXp: number;
}

export interface WorldDefinition {
  id: WorldId;
  index: number;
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
  stars: number;
  bestScore: number;
  bestAccuracy: number;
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

export interface PuzzleEncounterRecord {
  puzzleId: string;
  firstEncounteredAt: string;
  lastEncounteredAt: string;
  encounterCount: number;
  lastMode: GameMode;
  lastLevelId?: string;
  lastCorrect: boolean;
  lastSessionId: string;
}

export interface SavedSessionRecord {
  sessionId: string;
  mode: GameMode;
  levelId?: string;
  dailyKey?: string;
  friendSeed?: string;
  puzzleIds: string[];
  attempts: PuzzleAttempt[];
  totalScore: number;
  accuracy: number;
  starsEarned: number;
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
  sessionId: string;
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
  starsEarned: number;
  xpEarned: number;
  previousXp: number;
  newXp: number;
  levelUnlockedId?: string;
  chapterClearedTitle?: string;
  worldClearedName?: string;
  leaguePointsEarned: number;
  tournamentId?: string;
  seasonalEventId?: string;
  newlyUnlockedAchievements: AchievementId[];
  completedAt: string;
}

export interface FamilyStats {
  played: number;
  correct: number;
}

export interface PlayerProgress {
  version: 3;
  xp: number;
  totalPuzzlesSolved: number;
  totalPuzzlesPlayed: number;
  totalScore: number;
  bestSessionScore: number;
  currentDailyStreak: number;
  longestDailyStreak: number;
  weeklyLeagueKey: string;
  weeklyLeaguePoints: number;
  completedWeeklyKeys: string[];
  completedSeasonalIds: string[];
  playerReferralCode: string;
  dailyRecords: Record<string, DailyRecord>;
  levelRecords: Record<string, LevelRecord>;
  encounterHistory: Record<string, PuzzleEncounterRecord>;
  sessionHistory: SavedSessionRecord[];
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
