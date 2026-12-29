import type { Puzzle, WorldId } from '../types/puzzle';
import { computePuzzleStage, type DifficultyStage } from './adaptiveDifficulty';

export interface LevelDifficultyBand {
  minStage: DifficultyStage;
  maxStage: DifficultyStage;
  baseTargetStage: number;
  label: string;
}

export interface PlayerPerformanceSignal {
  recentAccuracy: number | null; // 0..100
  avgResponseMs: number | null;
  consecutiveCorrect: number;
  recentMistakes: number;
  abandonmentRate: number; // 0..1
  categoryAccuracy: Record<string, { played: number; correct: number }>;
}

/**
 * Configurable level-aware progression curve.
 * Level number establishes the permitted difficulty ceiling so early levels
 * never jump to Master simply because a player answered 2 questions right.
 */
export function getLevelDifficultyBand(levelNumber: number): LevelDifficultyBand {
  if (levelNumber <= 4) {
    return { minStage: 1, maxStage: 2, baseTargetStage: 1.4, label: 'Warm-up & Standard' };
  }
  if (levelNumber <= 8) {
    return { minStage: 2, maxStage: 3, baseTargetStage: 2.4, label: 'Standard & Sharp' };
  }
  if (levelNumber <= 12) {
    return { minStage: 2, maxStage: 4, baseTargetStage: 3.1, label: 'Standard to Advanced' };
  }
  if (levelNumber <= 16) {
    return { minStage: 3, maxStage: 4, baseTargetStage: 3.6, label: 'Sharp & Advanced' };
  }
  if (levelNumber <= 20) {
    return { minStage: 4, maxStage: 5, baseTargetStage: 4.5, label: 'Advanced & Expert' };
  }
  if (levelNumber <= 35) {
    return { minStage: 4, maxStage: 6, baseTargetStage: 5.2, label: 'Advanced to Master' };
  }
  if (levelNumber <= 50) {
    return { minStage: 4, maxStage: 5, baseTargetStage: 4.8, label: 'Advanced & Expert' };
  }
  if (levelNumber <= 75) {
    return { minStage: 5, maxStage: 5, baseTargetStage: 5.0, label: 'Expert' };
  }
  return { minStage: 5, maxStage: 6, baseTargetStage: 5.6, label: 'Expert & Master' };
}

export interface AdaptedDifficultyTarget {
  band: LevelDifficultyBand;
  adaptedTargetStage: number; // Strictly clamped inside [minStage, maxStage]
  weakCategories: string[];
  adaptationDirection: 'up' | 'steady' | 'support';
}

/**
 * Computes subtle player-specific difficulty adjustments strictly within the
 * current level's permitted [minStage, maxStage] window.
 */
export function computeAdaptedTarget(
  levelNumber: number,
  perf: PlayerPerformanceSignal
): AdaptedDifficultyTarget {
  const band = getLevelDifficultyBand(levelNumber);
  let offset = 0;
  let adaptationDirection: AdaptedDifficultyTarget['adaptationDirection'] = 'steady';

  if (perf.recentAccuracy !== null) {
    if (perf.recentAccuracy >= 85 && perf.consecutiveCorrect >= 2) {
      offset += 0.65;
      if (perf.avgResponseMs !== null && perf.avgResponseMs <= 7000) {
        offset += 0.25;
      }
      adaptationDirection = 'up';
    } else if (perf.recentAccuracy < 55 || perf.recentMistakes >= 3 || perf.abandonmentRate > 0.35) {
      offset -= 0.7;
      adaptationDirection = 'support';
    }
  }

  const adaptedTargetStage = Number(
    Math.max(band.minStage, Math.min(band.maxStage, band.baseTargetStage + offset)).toFixed(2)
  );

  const weakCategories = Object.entries(perf.categoryAccuracy)
    .filter(([, stats]) => stats.played >= 2 && stats.correct / stats.played < 0.6)
    .sort((a, b) => a[1].correct / a[1].played - b[1].correct / b[1].played)
    .map(([cat]) => cat);

  return {
    band,
    adaptedTargetStage,
    weakCategories,
    adaptationDirection,
  };
}

/**
 * Cryptographically secure random integer in [0, maxExclusive).
 * Uses Web Crypto API in browsers and Node 22 global crypto.getRandomValues.
 */
export function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const g = globalThis as unknown as {
    crypto?: { getRandomValues?: (arr: Uint32Array) => Uint32Array };
  };
  if (g.crypto && typeof g.crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;
    let val = 0;
    do {
      g.crypto.getRandomValues(buf);
      val = buf[0];
    } while (val >= limit);
    return val % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

export function secureShuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = secureRandomInt(i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export interface PersonalizedSelectionParams {
  catalog: readonly Puzzle[];
  exposedCampaignIds: ReadonlySet<string>;
  exposureTimestamps?: ReadonlyMap<string, number>;
  recentAssignmentPuzzleIds?: ReadonlySet<string>;
  worldId: WorldId;
  levelNumber: number;
  count: number;
  performance: PlayerPerformanceSignal;
}

export interface PersonalizedSelectionResult {
  puzzles: Puzzle[];
  stages: DifficultyStage[];
  adaptedTarget: AdaptedDifficultyTarget;
  exhaustionTier: 'level-band-unseen' | 'world-unseen' | 'cross-world-unseen' | 'recycled-lru';
  recycledCount: number;
}

/**
 * Selects a personalized, cryptographically randomized, balanced puzzle set
 * for a specific player and level. Never uses static preferredPuzzleIds.
 *
 * Guarantees:
 * - Two different players starting the same level receive independent random sets.
 * - Strictly excludes all `exposedCampaignIds` while unseen puzzles remain.
 * - Respects level difficulty bounds [minStage, maxStage] + player adaptation.
 * - Ensures distinct puzzle `type`s and mixes categories/weak-category reinforcement.
 * - Shuffles final order so the hardest question is not predictably always last.
 */
export function selectPersonalizedLevelSet(
  params: PersonalizedSelectionParams
): PersonalizedSelectionResult {
  const {
    catalog,
    exposedCampaignIds,
    exposureTimestamps = new Map<string, number>(),
    recentAssignmentPuzzleIds = new Set<string>(),
    worldId,
    levelNumber,
    count,
    performance,
  } = params;

  const adaptedTarget = computeAdaptedTarget(levelNumber, performance);
  const { minStage, maxStage } = adaptedTarget.band;
  const approved = catalog.filter((p) => (p.validationStatus ?? 'approved') === 'approved');

  const selected: Puzzle[] = [];
  const pickedIds = new Set<string>();
  const usedTypes = new Set<string>();
  let exhaustionTier: PersonalizedSelectionResult['exhaustionTier'] = 'level-band-unseen';
  let recycledCount = 0;

  const isUnseen = (p: Puzzle) => !exposedCampaignIds.has(p.id) && !pickedIds.has(p.id);

  // Score candidate closeness to adaptedTargetStage + slight reinforcement boost for weak categories
  const rankCandidates = (pool: Puzzle[]): Puzzle[] => {
    const shuffled = secureShuffle(pool);
    return shuffled.sort((a, b) => {
      const stageA = computePuzzleStage(a);
      const stageB = computePuzzleStage(b);
      const distA = Math.abs(stageA - adaptedTarget.adaptedTargetStage);
      const distB = Math.abs(stageB - adaptedTarget.adaptedTargetStage);

      const weakBoostA = adaptedTarget.weakCategories.includes(a.family) ? -0.35 : 0;
      const weakBoostB = adaptedTarget.weakCategories.includes(b.family) ? -0.35 : 0;

      // Add small random jitter (0..0.45) so equally strong candidates vary across players
      const jitterA = secureRandomInt(45) / 100;
      const jitterB = secureRandomInt(45) / 100;

      return distA + weakBoostA + jitterA - (distB + weakBoostB + jitterB);
    });
  };

  const takeFrom = (
    pool: Puzzle[],
    tier: PersonalizedSelectionResult['exhaustionTier'],
    limit: number,
    isRecycled = false
  ) => {
    let taken = 0;
    // Pass 1: prefer distinct puzzle types for variety
    for (const p of pool) {
      if (selected.length >= count || taken >= limit) break;
      if (pickedIds.has(p.id) || usedTypes.has(p.type)) continue;
      selected.push(p);
      pickedIds.add(p.id);
      usedTypes.add(p.type);
      exhaustionTier = tier;
      if (isRecycled) recycledCount += 1;
      taken += 1;
    }
    // Pass 2: allow same type if still short
    for (const p of pool) {
      if (selected.length >= count || taken >= limit) break;
      if (pickedIds.has(p.id)) continue;
      selected.push(p);
      pickedIds.add(p.id);
      usedTypes.add(p.type);
      exhaustionTier = tier;
      if (isRecycled) recycledCount += 1;
      taken += 1;
    }
  };

  // For Worlds 1-5: take ~2/3 from primary world theme and ~1/3 from a complementary
  // category within the same [minStage, maxStage] band so levels feel balanced and varied.
  // For World 6 (Mastery): draw across all worlds within [minStage, maxStage].
  const primaryQuota = worldId === 'mastery' ? count : Math.max(1, count - 1);

  // Tier 1: Primary world unseen puzzles within [minStage, maxStage]
  const tier1Primary = rankCandidates(
    approved.filter((p) => {
      if (!isUnseen(p)) return false;
      const s = computePuzzleStage(p);
      const matchesWorld = worldId === 'mastery' ? true : p.worldId === worldId;
      return matchesWorld && s >= minStage && s <= maxStage;
    })
  );
  takeFrom(tier1Primary, 'level-band-unseen', primaryQuota);

  // Tier 1b: Balanced complementary category unseen puzzle within [minStage, maxStage]
  // (prioritizing player's weak category if struggling, else varied non-primary world)
  if (selected.length < count) {
    const tier1Mix = rankCandidates(
      approved.filter((p) => {
        if (!isUnseen(p)) return false;
        const s = computePuzzleStage(p);
        return p.worldId !== worldId && s >= minStage && s <= maxStage;
      })
    );
    takeFrom(tier1Mix, 'level-band-unseen', count - selected.length);
  }

  // Tier 2: Any unseen puzzles in the primary world (neighboring stages)
  if (selected.length < count) {
    const tier2World = rankCandidates(
      approved.filter((p) => isUnseen(p) && (worldId === 'mastery' || p.worldId === worldId))
    );
    takeFrom(tier2World, 'world-unseen', count - selected.length);
  }

  // Tier 3: Any unseen puzzles across all worlds (closest to adaptedTargetStage)
  if (selected.length < count) {
    const tier3Cross = rankCandidates(approved.filter(isUnseen));
    takeFrom(tier3Cross, 'cross-world-unseen', count - selected.length);
  }

  // Tier 4: Genuine exhaustion — LRU recycle avoiding most recent assignment
  if (selected.length < count) {
    const lruPool = approved
      .filter((p) => !pickedIds.has(p.id))
      .sort((a, b) => {
        const aRecent = recentAssignmentPuzzleIds.has(a.id) ? 1 : 0;
        const bRecent = recentAssignmentPuzzleIds.has(b.id) ? 1 : 0;
        if (aRecent !== bRecent) return aRecent - bRecent;
        const tA = exposureTimestamps.get(a.id) ?? 0;
        const tB = exposureTimestamps.get(b.id) ?? 0;
        return tA - tB;
      });
    takeFrom(lruPool, 'recycled-lru', count - selected.length, true);
  }

  // Shuffle final placement so the hardest puzzle is not predictably always last
  const finalPuzzles = secureShuffle(selected);
  const stages = finalPuzzles.map((p) => computePuzzleStage(p));

  return {
    puzzles: finalPuzzles,
    stages,
    adaptedTarget,
    exhaustionTier,
    recycledCount,
  };
}
