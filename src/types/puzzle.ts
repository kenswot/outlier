export type PuzzleFamily = 'SEE' | 'THINK' | 'CRACK';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type GameMode = 'quick' | 'daily' | 'SEE' | 'THINK' | 'CRACK';

export type SeeVisualSpec =
  | {
      kind: 'polygon';
      sides: number;
      rotation: number;
      accent?: boolean;
    }
  | {
      kind: 'asymmetric-glyph';
      rotation: number;
      mirrored: boolean;
    }
  | {
      kind: 'dot-grid';
      dots: Array<[number, number]>; // 0..2 coordinates on a 3x3 grid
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
  label: string; // Accessible label & text display (for THINK / CRACK)
  sublabel?: string; // Optional secondary notation
  visual?: SeeVisualSpec; // Required for SEE puzzles
}

export interface Puzzle {
  id: string;
  family: PuzzleFamily;
  type: string;
  difficulty: Difficulty;
  prompt: string;
  options: PuzzleOption[];
  correctOptionIds: string[]; // Supports single or explicitly multiple valid answers
  explanation: string;
  ruleTag: string; // Short 2-3 word label shown after reveal, e.g. "Side Count"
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
