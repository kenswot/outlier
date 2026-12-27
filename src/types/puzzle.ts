export type PuzzleFamily = 'SEE' | 'THINK' | 'CRACK';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type GameMode = 'quick' | 'daily' | 'SEE' | 'THINK' | 'CRACK';

export type PuzzleLayout = 'grid-2x2' | 'optical-3x3' | 'word-stack' | 'sequence-rail';

export type SeeVisualSpec =
  | {
      kind: 'field-wedge';
      rotation: number; // degrees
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
      colors: [string, string, string]; // outer, middle, inner token keys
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
    };

export interface PuzzleOption {
  id: string;
  label: string; // Accessible label & primary display text (for THINK / CRACK)
  sublabel?: string;
  proofLabel?: string; // Compact visual proof revealed right on the tile/node after selection
  visual?: SeeVisualSpec; // Required for SEE puzzles
}

export interface Puzzle {
  id: string;
  family: PuzzleFamily;
  layout: PuzzleLayout;
  type: string;
  difficulty: Difficulty;
  prompt: string;
  options: PuzzleOption[];
  correctOptionIds: string[]; // Supports single or explicitly multiple valid answers
  preserveOrder?: boolean; // True for sequences where positional order is the rule
  explanation: string;
  ruleTag: string; // Short 2-3 word label shown on discovery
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
  dailyKey?: string;
  attempts: PuzzleAttempt[];
  totalScore: number;
  correctCount: number;
  totalCount: number;
  accuracy: number; // 0..100 integer
  totalTimeMs: number;
  bestStreakInSession: number;
  completedAt: string; // ISO timestamp
}

export interface FamilyStats {
  played: number;
  correct: number;
}

export interface PlayerProgress {
  totalPuzzlesSolved: number;
  totalPuzzlesPlayed: number;
  totalScore: number;
  bestSessionScore: number;
  currentDailyStreak: number;
  longestDailyStreak: number;
  completedDailyKeys: string[]; // YYYY-MM-DD
  solvedPuzzleIds: string[];
  familyStats: Record<PuzzleFamily, FamilyStats>;
  lastPlayedAt: string | null;
}

export interface PlayerPreferences {
  theme: 'light' | 'dark';
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  reduceMotion: boolean;
}
