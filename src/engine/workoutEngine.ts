import type { DifficultyStage } from './adaptiveDifficulty';
import { getDailyKey } from './puzzleEngine';
import {
  COGNITIVE_GAMES,
  getGameMeta,
  type CognitivePillarId,
  type CognitiveSessionSummary,
  type DailyWorkoutModule,
  type DailyWorkoutPlan,
  type PillarSkillRecord,
  type PlatformProfile,
  type PlatformRankTier,
} from '../types/platform';

const PLATFORM_STORAGE_KEY = 'outlier.platform.profile.v1';

const RANK_TIERS = [
  { name: 'Novice', baseXp: 0, stepXp: 180 },
  { name: 'Observer', baseXp: 900, stepXp: 260 },
  { name: 'Analyst', baseXp: 2200, stepXp: 360 },
  { name: 'Tactician', baseXp: 4000, stepXp: 480 },
  { name: 'Specialist', baseXp: 6400, stepXp: 620 },
  { name: 'Virtuoso', baseXp: 9500, stepXp: 800 },
  { name: 'Outlier', baseXp: 13500, stepXp: 1000 },
] as const;

const ROMAN = ['I', 'II', 'III', 'IV', 'V'] as const;

/**
 * 7-tier cognitive platform progression (Novice I -> Outlier V).
 */
export function getPlatformRank(xp: number): PlatformRankTier {
  const safeXp = Math.max(0, Math.floor(xp));
  let tierIdx = 0;
  for (let i = RANK_TIERS.length - 1; i >= 0; i -= 1) {
    if (safeXp >= RANK_TIERS[i].baseXp) {
      tierIdx = i;
      break;
    }
  }
  const tier = RANK_TIERS[tierIdx];
  const offset = safeXp - tier.baseXp;
  const subIdx = Math.min(4, Math.floor(offset / tier.stepXp));
  const level = tierIdx * 5 + subIdx + 1;
  const currentFloor = tier.baseXp + subIdx * tier.stepXp;
  const isMax = tierIdx === RANK_TIERS.length - 1 && subIdx === 4;
  const nextLevelXp = isMax ? null : currentFloor + tier.stepXp;
  const progressPct = isMax
    ? 100
    : Math.min(100, Math.max(0, Math.round(((safeXp - currentFloor) / tier.stepXp) * 100)));

  return {
    level,
    tierName: tier.name,
    subTier: ROMAN[subIdx],
    title: `${tier.name} ${ROMAN[subIdx]}`,
    minXp: currentFloor,
    nextLevelXp,
    progressPct,
  };
}

export function createDefaultPillarSkills(): Record<CognitivePillarId, PillarSkillRecord> {
  const out = {} as Record<CognitivePillarId, PillarSkillRecord>;
  for (const g of COGNITIVE_GAMES) {
    out[g.id] = {
      pillar: g.id,
      skillScore: 150,
      stage: 1,
      sessionsCompleted: 0,
      bestScore: 0,
      avgAccuracy: 0,
    };
  }
  return out;
}

export function createEmptyPlatformProfile(): PlatformProfile {
  return {
    onboardingCompleted: false,
    selectedInterests: [],
    streakShields: 1, // Fair starter shield so first busy day doesn't punish new users
    lastShieldGrantStreak: 0,
    pillarSkills: createDefaultPillarSkills(),
    recentSessions: [],
    todayWorkout: null,
    workoutsCompleted: 0,
    bestDailyWorkoutScore: 0,
  };
}

export function loadPlatformProfile(): PlatformProfile {
  if (typeof window === 'undefined') return createEmptyPlatformProfile();
  try {
    const raw = window.localStorage.getItem(PLATFORM_STORAGE_KEY);
    if (!raw) return createEmptyPlatformProfile();
    const parsed = JSON.parse(raw) as Partial<PlatformProfile>;
    const defaults = createEmptyPlatformProfile();
    return {
      ...defaults,
      ...parsed,
      pillarSkills: {
        ...defaults.pillarSkills,
        ...(parsed.pillarSkills ?? {}),
      },
      recentSessions: Array.isArray(parsed.recentSessions) ? parsed.recentSessions.slice(0, 30) : [],
    };
  } catch {
    return createEmptyPlatformProfile();
  }
}

export function savePlatformProfile(profile: PlatformProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLATFORM_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearPlatformProfile(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PLATFORM_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Composes a personalized 5-module Daily Brain Training Workout (5-8 minutes)
 * rotating order by UTC date while prioritizing the player's weakest pillar
 * for early confidence-building and clamping each module to that pillar's stage.
 */
export function buildDailyWorkoutPlan(
  profile: PlatformProfile,
  dateKey = getDailyKey()
): DailyWorkoutPlan {
  if (profile.todayWorkout && profile.todayWorkout.dateKey === dateKey) {
    return profile.todayWorkout;
  }

  // Deterministic daily rotation order + weakest-pillar boost
  const pillars: CognitivePillarId[] = ['visual', 'memory', 'logic', 'speed', 'numerical'];
  const dayHash = dateKey.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const rotated = pillars.map((_, idx) => pillars[(idx + dayHash) % pillars.length]);

  // If player has played at least 2 pillars, place their weakest pillar in slot 2
  const played = Object.values(profile.pillarSkills).filter((s) => s.sessionsCompleted > 0);
  if (played.length >= 2) {
    const weakest = [...played].sort((a, b) => a.skillScore - b.skillScore)[0].pillar;
    const filtered = rotated.filter((p) => p !== weakest);
    filtered.splice(1, 0, weakest);
    rotated.splice(0, rotated.length, ...filtered);
  }

  const modules: DailyWorkoutModule[] = rotated.map((pillar, idx) => {
    const meta = getGameMeta(pillar);
    const skill = profile.pillarSkills[pillar];
    return {
      moduleIndex: idx,
      pillar,
      title: meta.title,
      targetSeconds: meta.estimatedSeconds,
      stage: skill?.stage ?? 1,
      completed: false,
    };
  });

  return {
    dateKey,
    modules,
    totalXpEarned: 0,
  };
}

/**
 * Updates per-pillar adaptive skill score (0..1000) and clamped 6-stage difficulty
 * after completing any cognitive game session.
 */
export function applyCognitiveSessionOutcome(
  profile: PlatformProfile,
  summary: CognitiveSessionSummary,
  currentStreak: number
): { nextProfile: PlatformProfile; workoutJustCompleted: boolean } {
  const prevSkill = profile.pillarSkills[summary.pillar] ?? createDefaultPillarSkills()[summary.pillar];
  const n = prevSkill.sessionsCompleted;
  const nextAvgAcc = Math.round((prevSkill.avgAccuracy * n + summary.accuracy) / (n + 1));

  // Clamped skill score update (smooth progression, never erratic spikes)
  let skillDelta = 0;
  if (summary.accuracy >= 85) skillDelta = 38 + summary.stagePlayed * 6;
  else if (summary.accuracy >= 70) skillDelta = 22 + summary.stagePlayed * 4;
  else if (summary.accuracy >= 50) skillDelta = 8;
  else skillDelta = -12;

  const nextSkillScore = Math.max(80, Math.min(1000, prevSkill.skillScore + skillDelta));

  // Clamped 6-stage adaptation (max ±1 step per session)
  let nextStage: DifficultyStage = prevSkill.stage;
  if (summary.accuracy >= 85 && prevSkill.stage < 6) {
    nextStage = (prevSkill.stage + 1) as DifficultyStage;
  } else if (summary.accuracy < 45 && prevSkill.stage > 1) {
    nextStage = (prevSkill.stage - 1) as DifficultyStage;
  }

  const nextSkill: PillarSkillRecord = {
    ...prevSkill,
    skillScore: nextSkillScore,
    stage: nextStage,
    sessionsCompleted: n + 1,
    bestScore: Math.max(prevSkill.bestScore, summary.score),
    avgAccuracy: nextAvgAcc,
    bestReactionMs:
      summary.avgReactionMs !== undefined
        ? prevSkill.bestReactionMs !== undefined
          ? Math.min(prevSkill.bestReactionMs, summary.avgReactionMs)
          : summary.avgReactionMs
        : prevSkill.bestReactionMs,
    bestMemorySpan:
      summary.maxSpanReached !== undefined
        ? Math.max(prevSkill.bestMemorySpan ?? 0, summary.maxSpanReached)
        : prevSkill.bestMemorySpan,
    lastPlayedAt: summary.completedAt,
  };

  // Update Daily Workout progress if this session was part of today's workout
  let nextWorkout = profile.todayWorkout;
  let workoutJustCompleted = false;
  let workoutsCompleted = profile.workoutsCompleted;
  let bestDailyWorkoutScore = profile.bestDailyWorkoutScore;

  if (summary.isWorkoutModule && nextWorkout) {
    const modules = nextWorkout.modules.map((m) =>
      m.pillar === summary.pillar && !m.completed ? { ...m, completed: true, summary } : m
    );
    const allDone = modules.every((m) => m.completed);
    const wasDone = Boolean(nextWorkout.completedAt);
    workoutJustCompleted = allDone && !wasDone;
    const totalScore = modules.reduce((s, m) => s + (m.summary?.score ?? 0), 0);

    nextWorkout = {
      ...nextWorkout,
      modules,
      totalXpEarned: nextWorkout.totalXpEarned + summary.xpEarned + (workoutJustCompleted ? 150 : 0),
      completedAt: allDone ? nextWorkout.completedAt ?? summary.completedAt : undefined,
    };

    if (workoutJustCompleted) {
      workoutsCompleted += 1;
      bestDailyWorkoutScore = Math.max(bestDailyWorkoutScore, totalScore);
    }
  }

  // Fair Streak Shield grant: +1 shield every 7 consecutive days (capped at 2)
  let streakShields = profile.streakShields;
  let lastShieldGrantStreak = profile.lastShieldGrantStreak;
  if (currentStreak >= 7 && currentStreak - lastShieldGrantStreak >= 7 && streakShields < 2) {
    streakShields = Math.min(2, streakShields + 1);
    lastShieldGrantStreak = currentStreak;
  }

  const nextProfile: PlatformProfile = {
    ...profile,
    streakShields,
    lastShieldGrantStreak,
    pillarSkills: {
      ...profile.pillarSkills,
      [summary.pillar]: nextSkill,
    },
    recentSessions: [summary, ...profile.recentSessions].slice(0, 30),
    todayWorkout: nextWorkout,
    workoutsCompleted,
    bestDailyWorkoutScore,
  };

  return { nextProfile, workoutJustCompleted };
}

export function getEdgeInsights(profile: PlatformProfile): {
  strongest: PillarSkillRecord | null;
  focusNext: PillarSkillRecord | null;
  overallEdgeIndex: number;
} {
  const skills = Object.values(profile.pillarSkills);
  const played = skills.filter((s) => s.sessionsCompleted > 0);
  if (played.length === 0) {
    return { strongest: null, focusNext: null, overallEdgeIndex: 150 };
  }
  const sorted = [...played].sort((a, b) => b.skillScore - a.skillScore);
  const avg = Math.round(skills.reduce((s, k) => s + k.skillScore, 0) / skills.length);
  return {
    strongest: sorted[0],
    focusNext: sorted.length > 1 ? sorted[sorted.length - 1] : null,
    overallEdgeIndex: avg,
  };
}
