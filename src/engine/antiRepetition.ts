import type {
  Difficulty,
  GameMode,
  Puzzle,
  PuzzleEncounterRecord,
  WorldId,
} from '../types/puzzle';

export type ExhaustionTier =
  | 'exact-unseen'
  | 'neighbor-difficulty-unseen'
  | 'cross-world-unseen'
  | 'recycled-lru';

export interface SelectionRequest {
  catalog: readonly Puzzle[];
  encounterHistory: Record<string, PuzzleEncounterRecord>;
  count: number;
  worldId?: WorldId;
  difficulty?: Difficulty;
  preferredPuzzleIds?: readonly string[];
  allowCrossWorldFallback?: boolean;
  excludeSessionIds?: readonly string[];
  rng?: () => number;
}

export interface SelectionResponse {
  puzzles: Puzzle[];
  exhaustionTierUsed: ExhaustionTier;
  recycledCount: number;
}

const NEIGHBOR_DIFFICULTIES: Record<Difficulty, Difficulty[]> = {
  easy: ['medium', 'hard'],
  medium: ['easy', 'hard'],
  hard: ['medium', 'easy'],
};

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Selects eligible puzzles strictly excluding any puzzle already present in
 * `encounterHistory` while unseen puzzles remain. Follows the explicit
 * multi-tier exhaustion policy when a pool is depleted:
 *   1. Unseen in exact world + difficulty (preferring level's preferredPuzzleIds if unseen)
 *   2. Unseen in same world at neighboring difficulties
 *   3. Unseen across compatible worlds (if permitted)
 *   4. Genuine exhaustion: recycle least-recently-encountered (LRU) + lowest encounterCount,
 *      avoiding puzzles from the most recent session whenever possible.
 */
export function selectEligiblePuzzles(req: SelectionRequest): SelectionResponse {
  const {
    catalog,
    encounterHistory,
    count,
    worldId,
    difficulty,
    preferredPuzzleIds = [],
    allowCrossWorldFallback = true,
    excludeSessionIds = [],
    rng = Math.random,
  } = req;

  const approvedPool = catalog.filter((p) => (p.validationStatus ?? 'approved') === 'approved');
  const selected: Puzzle[] = [];
  const pickedIds = new Set<string>();
  const recentSessionSet = new Set(excludeSessionIds);

  let exhaustionTierUsed: ExhaustionTier = 'exact-unseen';
  let recycledCount = 0;

  const isUnseen = (p: Puzzle) => !encounterHistory[p.id] && !pickedIds.has(p.id);

  const pushFrom = (candidates: Puzzle[], tier: ExhaustionTier, isRecycled = false) => {
    for (const p of candidates) {
      if (selected.length >= count) break;
      if (pickedIds.has(p.id)) continue;
      selected.push(p);
      pickedIds.add(p.id);
      exhaustionTierUsed = tier;
      if (isRecycled) recycledCount += 1;
    }
  };

  // Tier 1a: Preferred puzzles for first-time play of a level (ONLY if unseen!)
  if (preferredPuzzleIds.length > 0) {
    const preferredUnseen = preferredPuzzleIds
      .map((id) => approvedPool.find((p) => p.id === id))
      .filter((p): p is Puzzle => Boolean(p) && isUnseen(p!));
    pushFrom(preferredUnseen, 'exact-unseen');
  }

  // Tier 1b: Other unseen puzzles matching exact world + difficulty
  if (selected.length < count) {
    const exactUnseen = shuffle(
      approvedPool.filter(
        (p) =>
          isUnseen(p) &&
          (!worldId || p.worldId === worldId) &&
          (!difficulty || p.difficulty === difficulty)
      ),
      rng
    );
    pushFrom(exactUnseen, 'exact-unseen');
  }

  // Tier 2: Unseen puzzles in the same world at neighboring difficulties
  if (selected.length < count && worldId && difficulty) {
    for (const neighborDiff of NEIGHBOR_DIFFICULTIES[difficulty]) {
      if (selected.length >= count) break;
      const neighborUnseen = shuffle(
        approvedPool.filter(
          (p) => isUnseen(p) && p.worldId === worldId && p.difficulty === neighborDiff
        ),
        rng
      );
      pushFrom(neighborUnseen, 'neighbor-difficulty-unseen');
    }
  }

  // Tier 3: Unseen puzzles across other worlds (preferring same difficulty first)
  if (selected.length < count && allowCrossWorldFallback) {
    const crossSameDiff = shuffle(
      approvedPool.filter(
        (p) => isUnseen(p) && (!difficulty || p.difficulty === difficulty)
      ),
      rng
    );
    pushFrom(crossSameDiff, 'cross-world-unseen');

    if (selected.length < count) {
      const crossAnyDiff = shuffle(approvedPool.filter(isUnseen), rng);
      pushFrom(crossAnyDiff, 'cross-world-unseen');
    }
  }

  // Tier 4: Genuine pool exhaustion — recycle least-recently-encountered puzzles,
  // strongly avoiding puzzles from the most recent session(s).
  if (selected.length < count) {
    const recycleCandidates = approvedPool
      .filter((p) => !pickedIds.has(p.id))
      .sort((a, b) => {
        const recA = encounterHistory[a.id];
        const recB = encounterHistory[b.id];

        const aRecent = recA && recentSessionSet.has(recA.lastSessionId) ? 1 : 0;
        const bRecent = recB && recentSessionSet.has(recB.lastSessionId) ? 1 : 0;
        if (aRecent !== bRecent) return aRecent - bRecent;

        // Prefer matching world on recycle if cooldown allows
        if (worldId) {
          const aWorld = a.worldId === worldId ? 0 : 1;
          const bWorld = b.worldId === worldId ? 0 : 1;
          if (aWorld !== bWorld) return aWorld - bWorld;
        }

        const timeA = recA ? Date.parse(recA.lastEncounteredAt) : 0;
        const timeB = recB ? Date.parse(recB.lastEncounteredAt) : 0;
        if (timeA !== timeB) return timeA - timeB;

        return (recA?.encounterCount ?? 0) - (recB?.encounterCount ?? 0);
      });

    pushFrom(recycleCandidates, 'recycled-lru', true);
  }

  return {
    puzzles: selected,
    exhaustionTierUsed,
    recycledCount,
  };
}

/**
 * Records a puzzle encounter immutably into encounterHistory.
 */
export function recordEncounter(
  history: Record<string, PuzzleEncounterRecord>,
  params: {
    puzzleId: string;
    mode: GameMode;
    levelId?: string;
    isCorrect: boolean;
    sessionId: string;
    timestamp?: string;
  }
): Record<string, PuzzleEncounterRecord> {
  const now = params.timestamp ?? new Date().toISOString();
  const prev = history[params.puzzleId];
  return {
    ...history,
    [params.puzzleId]: {
      puzzleId: params.puzzleId,
      firstEncounteredAt: prev?.firstEncounteredAt ?? now,
      lastEncounteredAt: now,
      encounterCount: (prev?.encounterCount ?? 0) + 1,
      lastMode: params.mode,
      lastLevelId: params.levelId,
      lastCorrect: params.isCorrect,
      lastSessionId: params.sessionId,
    },
  };
}
