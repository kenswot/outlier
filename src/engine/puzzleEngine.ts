import { getLevelById } from '../data/worlds';
import type {
  Difficulty,
  Puzzle,
  PuzzleEncounterRecord,
  PuzzleFamily,
  SessionResult,
} from '../types/puzzle';
import type { SelectionResponse } from './antiRepetition';
import {
  selectPersonalizedLevelSet,
  type PlayerPerformanceSignal,
} from './difficultyModel';
import { puzzleCatalog } from './puzzleCatalog';

const BASE_POINTS: Record<Difficulty, number> = {
  easy: 100,
  medium: 150,
  hard: 225,
};

const DIFFICULTY_WEIGHT: Record<Difficulty, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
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

export function generateSessionId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `sess-${Date.now().toString(36)}-${rand}`;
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
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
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
    const d = new Date(
      Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), baseDate.getUTCDate() - i)
    );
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

/**
 * Selects fresh, player-unseen puzzles for a Journey Level using the
 * player-specific anti-repetition engine. On initial play, prefers the level's
 * signature puzzles if unseen; on Replay (or if already seen elsewhere),
 * dynamically draws fresh unseen puzzles matching the level's world & difficulty.
 */
export function buildLevelPuzzles(
  levelId: string,
  encounterHistory: Record<string, PuzzleEncounterRecord> = {},
  options?: {
    catalog?: readonly Puzzle[];
    excludeSessionIds?: readonly string[];
    performance?: PlayerPerformanceSignal;
    rng?: () => number;
  }
): SelectionResponse {
  const level = getLevelById(levelId);
  if (!level) {
    return { puzzles: [], exhaustionTierUsed: 'exact-unseen', recycledCount: 0 };
  }

  const rng = options?.rng ?? Math.random;
  const catalog = options?.catalog ?? puzzleCatalog.getApprovedPuzzles();
  const count = level.puzzleCount ?? level.puzzleIds.length;

  // CRITICAL: Exclude ONLY non-daily (campaign) exposures so shared Daily Outlier
  // puzzles never interfere with ordinary campaign progression!
  const exposedCampaignIds = new Set<string>();
  const exposureTimestamps = new Map<string, number>();
  const recentSessionSet = new Set(options?.excludeSessionIds ?? []);
  const recentAssignmentPuzzleIds = new Set<string>();

  for (const [pid, rec] of Object.entries(encounterHistory)) {
    if (rec.lastMode === 'daily' && rec.encounterCount === 1) continue;
    exposedCampaignIds.add(pid);
    exposureTimestamps.set(pid, Date.parse(rec.lastEncounteredAt) || 0);
    if (recentSessionSet.has(rec.lastSessionId)) {
      recentAssignmentPuzzleIds.add(pid);
    }
  }

  const selection = selectPersonalizedLevelSet({
    catalog,
    exposedCampaignIds,
    exposureTimestamps,
    recentAssignmentPuzzleIds,
    worldId: level.worldId,
    levelNumber: level.number,
    count,
    performance: options?.performance ?? {
      recentAccuracy: null,
      avgResponseMs: null,
      consecutiveCorrect: 0,
      recentMistakes: 0,
      abandonmentRate: 0,
      categoryAccuracy: {},
    },
  });

  const tierMap: Record<typeof selection.exhaustionTier, SelectionResponse['exhaustionTierUsed']> = {
    'level-band-unseen': 'exact-unseen',
    'world-unseen': 'neighbor-difficulty-unseen',
    'cross-world-unseen': 'cross-world-unseen',
    'recycled-lru': 'recycled-lru',
  };

  return {
    puzzles: selection.puzzles.map((p) => shufflePuzzleOptions(p, rng)),
    exhaustionTierUsed: tierMap[selection.exhaustionTier],
    recycledCount: selection.recycledCount,
  };
}

/**
 * Shared Daily Outlier exception: deterministically serves the EXACT same
 * 5-puzzle set to every player worldwide on a given calendar date, intentionally
 * bypassing per-player encounter exclusion.
 */
export function getDailySessionPuzzles(
  dailyKey: string = getDailyKey(),
  catalog: readonly Puzzle[] = puzzleCatalog.getApprovedPuzzles()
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
  catalog: readonly Puzzle[] = puzzleCatalog.getApprovedPuzzles()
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
 * Builds a progressive-difficulty Blitz queue prioritizing unseen puzzles first
 * via the anti-repetition engine before gracefully falling back to LRU recycling.
 */
export function buildBlitzQueue(
  encounterHistory: Record<string, PuzzleEncounterRecord> = {},
  catalog: readonly Puzzle[] = puzzleCatalog.getApprovedPuzzles(),
  rng: () => number = Math.random
): Puzzle[] {
  const easyUnseen = shuffleWithRng(
    catalog.filter((p) => p.difficulty === 'easy' && !encounterHistory[p.id]),
    rng
  );
  const medUnseen = shuffleWithRng(
    catalog.filter((p) => p.difficulty === 'medium' && !encounterHistory[p.id]),
    rng
  );
  const hardUnseen = shuffleWithRng(
    catalog.filter((p) => p.difficulty === 'hard' && !encounterHistory[p.id]),
    rng
  );

  const unseenOrdered = [
    ...easyUnseen.slice(0, 6),
    ...medUnseen.slice(0, 10),
    ...shuffleWithRng([...easyUnseen.slice(6), ...medUnseen.slice(10), ...hardUnseen], rng),
  ];

  // Append LRU-ordered seen puzzles at the tail only if player outruns entire unseen pool
  const seenLru = catalog
    .filter((p) => Boolean(encounterHistory[p.id]))
    .sort((a, b) => {
      const tA = Date.parse(encounterHistory[a.id].lastEncounteredAt);
      const tB = Date.parse(encounterHistory[b.id].lastEncounteredAt);
      return tA - tB;
    });

  return [...unseenOrdered, ...seenLru].map((p) => shufflePuzzleOptions(p, rng));
}

export function buildWeeklyTournamentPuzzles(
  weekKey: string,
  focusWorldId?: string,
  count = 5,
  catalog: readonly Puzzle[] = puzzleCatalog.getApprovedPuzzles()
): Puzzle[] {
  const rng = createSeededRandom(hashString(`outlier-weekly-${weekKey}-${focusWorldId ?? 'all'}`));
  const primary = focusWorldId
    ? catalog.filter((p) => p.worldId === focusWorldId)
    : catalog;
  const picked = shuffleWithRng(primary, rng).slice(0, count);
  return sortByProgressiveDifficulty(picked).map((p) => shufflePuzzleOptions(p, rng));
}

export function buildSeasonalEventPuzzles(
  puzzleIds: readonly string[],
  catalog: readonly Puzzle[] = puzzleCatalog.getApprovedPuzzles(),
  rng: () => number = Math.random
): Puzzle[] {
  return puzzleIds
    .map((id) => catalog.find((p) => p.id === id))
    .filter((p): p is Puzzle => Boolean(p))
    .map((p) => shufflePuzzleOptions(p, rng));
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
