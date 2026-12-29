import type { DifficultyStage } from '../adaptiveDifficulty';
import { secureRandomInt } from '../difficultyModel';
import type { CognitivePillarId } from '../../types/platform';
import type { ChallengeRecord, ExposureLifecycleState } from './schema';

export interface PlayerChallengeExposure {
  playerId: string;
  scope: 'campaign' | 'daily_global' | 'event';
  challengeId: string;
  pillar: CognitivePillarId;
  mechanicFamily: string;
  structuralFingerprint: string;
  lifecycleState: ExposureLifecycleState;
  serveCount: number;
  lastSessionId: string;
  firstServedAt: string;
  lastServedAt: string;
}

export interface SessionBuildRequest {
  playerId: string;
  scope: 'campaign' | 'daily_global' | 'event';
  pillar?: CognitivePillarId;
  targetStage: number;
  minStage: DifficultyStage;
  maxStage: DifficultyStage;
  count: number;
  preferredGoals?: CognitivePillarId[];
  maxPerMechanic?: number;
  structuralCooldownWindow?: number;
}

export interface SessionBuildResult {
  challenges: ChallengeRecord[];
  exhaustionTier: 'eligible_unseen' | 'adjacent_stage_unseen' | 'lru_recycled';
  recycledCount: number;
  mechanicDiversityRatio: number; // unique mechanics / selected count
}

/**
 * Weighted multi-factor Challenge Selection & Anti-Repetition Session Builder:
 * - Hard-excludes previously exposed `campaign` challengeIds while unseen exist
 * - Enforces structural cooldown over the player's last K exposures
 * - Enforces mechanic diversity cap (default max 2 per mechanicFamily per session)
 * - Uses cryptographic jitter so two players with identical profiles get distinct sets
 */
export function buildPersonalizedChallengeSession(
  inventory: readonly ChallengeRecord[],
  exposures: readonly PlayerChallengeExposure[],
  req: SessionBuildRequest
): SessionBuildResult {
  const maxPerMechanic = req.maxPerMechanic ?? 2;
  const cooldownWindow = req.structuralCooldownWindow ?? 12;

  const campaignExposures = exposures.filter(
    (e) => e.playerId === req.playerId && e.scope === 'campaign'
  );
  const seenIds = new Set(campaignExposures.map((e) => e.challengeId));
  const exposureTimeMap = new Map(
    campaignExposures.map((e) => [e.challengeId, Date.parse(e.lastServedAt)])
  );

  // Recent K structural fingerprints to avoid repeating identical templates back-to-back
  const recentStructural = new Set(
    [...campaignExposures]
      .sort((a, b) => Date.parse(b.lastServedAt) - Date.parse(a.lastServedAt))
      .slice(0, cooldownWindow)
      .map((e) => e.structuralFingerprint)
  );

  const approvedPool = inventory.filter(
    (c) =>
      c.validationStatus === 'approved' &&
      (!req.pillar || c.pillar === req.pillar)
  );

  const scoreCandidate = (c: ChallengeRecord): number => {
    const stageDist = Math.abs(c.assignedStage - req.targetStage);
    const skillFit = Math.max(0, 1 - stageDist * 0.35);
    const structuralFresh = recentStructural.has(c.structuralFingerprint) ? 0.1 : 1.0;
    const goalBoost = req.preferredGoals?.includes(c.pillar) ? 0.25 : 0;
    const jitter = secureRandomInt(35) / 100; // 0.00..0.34 crypto randomness
    return skillFit * 0.5 + structuralFresh * 0.35 + goalBoost + jitter;
  };

  const selected: ChallengeRecord[] = [];
  const pickedIds = new Set<string>();
  const mechanicCounts = new Map<string, number>();
  let exhaustionTier: SessionBuildResult['exhaustionTier'] = 'eligible_unseen';
  let recycledCount = 0;

  const selectFromPool = (
    pool: ChallengeRecord[],
    tier: SessionBuildResult['exhaustionTier'],
    enforceMechanicCap: boolean,
    isRecycled: boolean
  ) => {
    const ranked = [...pool].sort((a, b) => scoreCandidate(b) - scoreCandidate(a));
    for (const c of ranked) {
      if (selected.length >= req.count) break;
      if (pickedIds.has(c.challengeId)) continue;
      const mCount = mechanicCounts.get(c.mechanicFamily) ?? 0;
      if (enforceMechanicCap && mCount >= maxPerMechanic) continue;

      selected.push(c);
      pickedIds.add(c.challengeId);
      mechanicCounts.set(c.mechanicFamily, mCount + 1);
      exhaustionTier = tier;
      if (isRecycled) recycledCount += 1;
    }
  };

  // Tier 1: Unseen inside exact [minStage, maxStage] with mechanic cap
  const tier1 = approvedPool.filter(
    (c) =>
      !seenIds.has(c.challengeId) &&
      c.assignedStage >= req.minStage &&
      c.assignedStage <= req.maxStage
  );
  selectFromPool(tier1, 'eligible_unseen', true, false);
  if (selected.length < req.count) {
    selectFromPool(tier1, 'eligible_unseen', false, false);
  }

  // Tier 2: Unseen in adjacent stages (±1)
  if (selected.length < req.count) {
    const tier2 = approvedPool.filter(
      (c) =>
        !seenIds.has(c.challengeId) &&
        !pickedIds.has(c.challengeId) &&
        c.assignedStage >= Math.max(1, req.minStage - 1) &&
        c.assignedStage <= Math.min(6, req.maxStage + 1)
    );
    selectFromPool(tier2, 'adjacent_stage_unseen', true, false);
    if (selected.length < req.count) {
      selectFromPool(tier2, 'adjacent_stage_unseen', false, false);
    }
  }

  // Tier 3: Explicit LRU recycled fallback (oldest seen first)
  if (selected.length < req.count) {
    const tier3 = approvedPool
      .filter((c) => !pickedIds.has(c.challengeId))
      .sort(
        (a, b) =>
          (exposureTimeMap.get(a.challengeId) ?? 0) -
          (exposureTimeMap.get(b.challengeId) ?? 0)
      );
    for (const c of tier3) {
      if (selected.length >= req.count) break;
      selected.push(c);
      pickedIds.add(c.challengeId);
      mechanicCounts.set(c.mechanicFamily, (mechanicCounts.get(c.mechanicFamily) ?? 0) + 1);
      exhaustionTier = 'lru_recycled';
      recycledCount += 1;
    }
  }

  const uniqueMechanics = new Set(selected.map((c) => c.mechanicFamily)).size;
  const mechanicDiversityRatio =
    selected.length > 0 ? Number((uniqueMechanics / selected.length).toFixed(2)) : 1;

  return {
    challenges: selected,
    exhaustionTier,
    recycledCount,
    mechanicDiversityRatio,
  };
}
