import { PUZZLES } from '../data/puzzles';
import type {
  Difficulty,
  GameMode,
  PlayerProgress,
  Puzzle,
  PuzzleAttempt,
  PuzzleFamily,
  SessionResult,
} from '../types/puzzle';

const DIFFICULTY_WEIGHT: Record<Difficulty, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
};

const BASE_POINTS: Record<Difficulty, number> = {
  easy: 100,
  medium: 150,
  hard: 225,
};

/**
 * Deterministic PRNG (Mulberry32) so Daily Challenges are identical for every
 * player on a given calendar date without needing a backend server.
 */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function getDailyKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDailyChallengeNumber(dailyKey: string): number {
  const launch = new Date('2026-01-01T00:00:00Z').getTime();
  const target = new Date(`${dailyKey}T00:00:00Z`).getTime();
  const diffDays = Math.floor((target - launch) / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays + 1);
}

/**
 * Reliable validation mechanism supporting single or explicitly multiple answers.
 */
export function validateAnswer(puzzle: Puzzle, selectedOptionId: string): boolean {
  if (!selectedOptionId) return false;
  return puzzle.correctOptionIds.includes(selectedOptionId);
}

/**
 * Transparent, fair scoring:
 * - Base points by difficulty (100 / 150 / 225)
 * - Streak bonus (+25 per consecutive correct answer, capped at +100)
 * - Quick-read bonus (up to +50 for confident answers under 12s; never negative)
 * - Wrong answers always earn exactly 0 points
 */
export function calculatePoints(
  difficulty: Difficulty,
  isCorrect: boolean,
  currentStreak: number,
  elapsedMs: number
): number {
  if (!isCorrect) return 0;

  const base = BASE_POINTS[difficulty];
  const streakBonus = Math.min(100, Math.max(0, currentStreak) * 25);

  let speedBonus = 0;
  if (elapsedMs <= 4000) {
    speedBonus = 50;
  } else if (elapsedMs <= 8000) {
    speedBonus = 30;
  } else if (elapsedMs <= 12000) {
    speedBonus = 15;
  }

  return base + streakBonus + speedBonus;
}

function shufflePuzzleOptions(puzzle: Puzzle, rng: () => number): Puzzle {
  if (puzzle.preserveOrder) {
    return { ...puzzle, options: [...puzzle.options] };
  }
  return {
    ...puzzle,
    options: shuffleWithRng(puzzle.options, rng),
  };
}

function sortByProgressiveDifficulty(puzzles: Puzzle[]): Puzzle[] {
  return [...puzzles].sort((a, b) => DIFFICULTY_WEIGHT[a.difficulty] - DIFFICULTY_WEIGHT[b.difficulty]);
}

/**
 * Builds a deterministic 5-puzzle Daily Challenge spanning all three families
 * (SEE, THINK, CRACK) arranged in a progressive difficulty arc.
 */
export function getDailySessionPuzzles(
  dailyKey: string = getDailyKey(),
  catalog: readonly Puzzle[] = PUZZLES
): Puzzle[] {
  const rng = createSeededRandom(hashString(`outlier-daily-${dailyKey}`));
  const families: PuzzleFamily[] = ['SEE', 'THINK', 'CRACK'];

  const picked: Puzzle[] = [];
  const usedIds = new Set<string>();

  // Guarantee at least one puzzle from each family
  for (const family of families) {
    const candidates = shuffleWithRng(
      catalog.filter((p) => p.family === family && !usedIds.has(p.id)),
      rng
    );
    if (candidates[0]) {
      picked.push(candidates[0]);
      usedIds.add(candidates[0].id);
    }
  }

  // Fill remaining 2 slots from leftover catalog
  const remaining = shuffleWithRng(
    catalog.filter((p) => !usedIds.has(p.id)),
    rng
  );
  for (const puzzle of remaining) {
    if (picked.length >= 5) break;
    picked.push(puzzle);
    usedIds.add(puzzle.id);
  }

  return sortByProgressiveDifficulty(picked).map((p) => shufflePuzzleOptions(p, rng));
}

/**
 * Builds a playable session for Quick Run (5 mixed puzzles, prioritizing unsolved
 * puzzles first) or a focused Family Practice run (all 6 puzzles in that family).
 */
export function buildSessionPuzzles(
  mode: GameMode,
  solvedPuzzleIds: readonly string[] = [],
  dailyKey: string = getDailyKey(),
  catalog: readonly Puzzle[] = PUZZLES,
  rng: () => number = Math.random
): Puzzle[] {
  if (mode === 'daily') {
    return getDailySessionPuzzles(dailyKey, catalog);
  }

  if (mode === 'SEE' || mode === 'THINK' || mode === 'CRACK') {
    const familyPuzzles = catalog.filter((p) => p.family === mode);
    return sortByProgressiveDifficulty(shuffleWithRng(familyPuzzles, rng)).map((p) =>
      shufflePuzzleOptions(p, rng)
    );
  }

  // Quick Run: 5 puzzles spanning all 3 families, preferring unsolved puzzles
  const solvedSet = new Set(solvedPuzzleIds);
  const unsolved = shuffleWithRng(
    catalog.filter((p) => !solvedSet.has(p.id)),
    rng
  );
  const solved = shuffleWithRng(
    catalog.filter((p) => solvedSet.has(p.id)),
    rng
  );
  const pool = [...unsolved, ...solved];

  const picked: Puzzle[] = [];
  const usedIds = new Set<string>();

  for (const family of ['SEE', 'THINK', 'CRACK'] as PuzzleFamily[]) {
    const match = pool.find((p) => p.family === family && !usedIds.has(p.id));
    if (match) {
      picked.push(match);
      usedIds.add(match.id);
    }
  }

  for (const puzzle of pool) {
    if (picked.length >= 5) break;
    if (!usedIds.has(puzzle.id)) {
      picked.push(puzzle);
      usedIds.add(puzzle.id);
    }
  }

  return sortByProgressiveDifficulty(picked).map((p) => shufflePuzzleOptions(p, rng));
}

export function buildSessionResult(
  mode: GameMode,
  attempts: PuzzleAttempt[],
  dailyKey?: string
): SessionResult {
  const totalCount = attempts.length;
  const correctCount = attempts.filter((a) => a.isCorrect).length;
  const totalScore = attempts.reduce((sum, a) => sum + a.pointsEarned, 0);
  const totalTimeMs = attempts.reduce((sum, a) => sum + a.elapsedMs, 0);
  const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

  let bestStreak = 0;
  let running = 0;
  for (const attempt of attempts) {
    if (attempt.isCorrect) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 0;
    }
  }

  return {
    mode,
    dailyKey,
    attempts,
    totalScore,
    correctCount,
    totalCount,
    accuracy,
    totalTimeMs,
    bestStreakInSession: bestStreak,
    completedAt: new Date().toISOString(),
  };
}

export function createEmptyProgress(): PlayerProgress {
  return {
    totalPuzzlesSolved: 0,
    totalPuzzlesPlayed: 0,
    totalScore: 0,
    bestSessionScore: 0,
    currentDailyStreak: 0,
    longestDailyStreak: 0,
    completedDailyKeys: [],
    solvedPuzzleIds: [],
    familyStats: {
      SEE: { played: 0, correct: 0 },
      THINK: { played: 0, correct: 0 },
      CRACK: { played: 0, correct: 0 },
    },
    lastPlayedAt: null,
  };
}

function getPreviousDailyKey(dailyKey: string): string {
  const [y, m, d] = dailyKey.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1));
  return `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, '0')}-${String(
    prev.getUTCDate()
  ).padStart(2, '0')}`;
}

export function applySessionToProgress(
  current: PlayerProgress,
  result: SessionResult
): PlayerProgress {
  const solvedSet = new Set(current.solvedPuzzleIds);
  const nextFamilyStats: PlayerProgress['familyStats'] = {
    SEE: { ...current.familyStats.SEE },
    THINK: { ...current.familyStats.THINK },
    CRACK: { ...current.familyStats.CRACK },
  };

  for (const attempt of result.attempts) {
    nextFamilyStats[attempt.family].played += 1;
    if (attempt.isCorrect) {
      nextFamilyStats[attempt.family].correct += 1;
      solvedSet.add(attempt.puzzleId);
    }
  }

  let currentDailyStreak = current.currentDailyStreak;
  let longestDailyStreak = current.longestDailyStreak;
  const completedDailyKeys = [...current.completedDailyKeys];

  if (result.mode === 'daily' && result.dailyKey) {
    if (!completedDailyKeys.includes(result.dailyKey)) {
      const yesterday = getPreviousDailyKey(result.dailyKey);
      const hadYesterday = completedDailyKeys.includes(yesterday);
      currentDailyStreak = hadYesterday ? currentDailyStreak + 1 : 1;
      longestDailyStreak = Math.max(longestDailyStreak, currentDailyStreak);
      completedDailyKeys.push(result.dailyKey);
    }
  }

  return {
    totalPuzzlesSolved: current.totalPuzzlesSolved + result.correctCount,
    totalPuzzlesPlayed: current.totalPuzzlesPlayed + result.totalCount,
    totalScore: current.totalScore + result.totalScore,
    bestSessionScore: Math.max(current.bestSessionScore, result.totalScore),
    currentDailyStreak,
    longestDailyStreak,
    completedDailyKeys,
    solvedPuzzleIds: Array.from(solvedSet),
    familyStats: nextFamilyStats,
    lastPlayedAt: result.completedAt,
  };
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export function buildShareSummary(result: SessionResult): string {
  const header =
    result.mode === 'daily' && result.dailyKey
      ? `OUTLIER Daily #${getDailyChallengeNumber(result.dailyKey)}`
      : result.mode === 'quick'
        ? 'OUTLIER Quick Run'
        : `OUTLIER · ${result.mode}`;

  const squares = result.attempts.map((a) => (a.isCorrect ? '🟩' : '🟥')).join('');
  return `${header}\n${squares} ${result.correctCount}/${result.totalCount} · ${result.totalScore} pts\nEveryone sees the obvious. Spot what doesn't belong.`;
}
