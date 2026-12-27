import { PUZZLES, getPuzzleById } from '../data/puzzles';
import { getLevelById } from '../data/worlds';
import type { Difficulty, Puzzle, PuzzleFamily, SessionResult } from '../types/puzzle';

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

export function getRecentDailyKeys(days = 14, baseDate: Date = new Date()): string[] {
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() - i);
    keys.push(getDailyKey(d));
  }
  return keys;
}

export function validateAnswer(puzzle: Puzzle, selectedOptionId: string): boolean {
  if (!selectedOptionId) return false;
  return puzzle.correctOptionIds.includes(selectedOptionId);
}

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

export function buildLevelPuzzles(levelId: string, rng: () => number = Math.random): Puzzle[] {
  const level = getLevelById(levelId);
  if (!level) return [];
  return level.puzzleIds
    .map((id) => getPuzzleById(id))
    .filter((p): p is Puzzle => Boolean(p))
    .map((p) => shufflePuzzleOptions(p, rng));
}

/**
 * Deterministic 5-puzzle Daily Outlier spanning all 5 puzzle families
 * (SEE, THINK, LOGIC, CRACK, TWIST) arranged in progressive difficulty.
 */
export function getDailySessionPuzzles(
  dailyKey: string = getDailyKey(),
  catalog: readonly Puzzle[] = PUZZLES
): Puzzle[] {
  const rng = createSeededRandom(hashString(`outlier-daily-v2-${dailyKey}`));
  const families: PuzzleFamily[] = ['SEE', 'THINK', 'LOGIC', 'CRACK', 'TWIST'];

  const picked: Puzzle[] = [];
  const usedIds = new Set<string>();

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

  return sortByProgressiveDifficulty(picked).map((p) => shufflePuzzleOptions(p, rng));
}

/**
 * Generates a deterministic 5-puzzle Friend Challenge keyed to a shareable seed code
 * (e.g., "OUT-7K3M") so two players with the same link play the exact same 5 puzzles.
 */
export function generateFriendSeed(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `OUT-${code}`;
}

export function buildFriendChallengePuzzles(
  seed: string,
  catalog: readonly Puzzle[] = PUZZLES
): Puzzle[] {
  const rng = createSeededRandom(hashString(`outlier-friend-${seed.toUpperCase()}`));
  const families: PuzzleFamily[] = ['SEE', 'THINK', 'LOGIC', 'CRACK', 'TWIST'];
  const picked: Puzzle[] = [];
  const usedIds = new Set<string>();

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

  return sortByProgressiveDifficulty(picked).map((p) => shufflePuzzleOptions(p, rng));
}

/**
 * Builds a progressive-difficulty Blitz queue (easy → medium → hard) for 60s arcade runs.
 */
export function buildBlitzQueue(
  catalog: readonly Puzzle[] = PUZZLES,
  rng: () => number = Math.random
): Puzzle[] {
  const easy = shuffleWithRng(catalog.filter((p) => p.difficulty === 'easy'), rng);
  const medium = shuffleWithRng(catalog.filter((p) => p.difficulty === 'medium'), rng);
  const hard = shuffleWithRng(catalog.filter((p) => p.difficulty === 'hard'), rng);

  // Interleave smoothly: 5 easy -> 8 medium -> remaining mixed
  const ordered = [
    ...easy.slice(0, 5),
    ...medium.slice(0, 8),
    ...shuffleWithRng([...easy.slice(5), ...medium.slice(8), ...hard], rng),
  ];

  return ordered.map((p) => shufflePuzzleOptions(p, rng));
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export function buildShareSummary(result: SessionResult): string {
  const squares = result.attempts.map((a) => (a.isCorrect ? '🟩' : '🟥')).join('');

  if (result.mode === 'daily' && result.dailyKey) {
    return `OUTLIER Daily #${getDailyChallengeNumber(result.dailyKey)}\n${squares} ${result.correctCount}/${result.totalCount} · ${result.totalScore} pts\nEveryone sees the obvious. Spot what doesn't belong.`;
  }
  if (result.mode === 'blitz') {
    return `OUTLIER Blitz (60s)\n⚡ ${result.correctCount} solved · ${result.totalScore} pts (${result.accuracy}% accuracy)`;
  }
  if (result.mode === 'friend' && result.friendSeed) {
    return `OUTLIER Friend Challenge (${result.friendSeed})\n${squares} ${result.correctCount}/${result.totalCount} · ${result.totalScore} pts\nCan you beat my score?`;
  }
  const level = result.levelId ? getLevelById(result.levelId) : undefined;
  const stars = '★'.repeat(result.starsEarned) + '☆'.repeat(3 - result.starsEarned);
  return `OUTLIER · Level ${level?.number ?? ''} ${stars}\n${squares} ${result.totalScore} pts`;
}
