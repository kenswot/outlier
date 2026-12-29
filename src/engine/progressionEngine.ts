import { ACHIEVEMENTS } from '../data/achievements';
import { CHAPTERS, LEVELS, WORLDS, getChapterById, getLevelById, getWorldById } from '../data/worlds';
import type {
  AchievementId,
  Difficulty,
  GameMode,
  PlayerProgress,
  Puzzle,
  PuzzleAttempt,
  SavedSessionRecord,
  SessionResult,
  WorldId,
} from '../types/puzzle';
import { recordEncounter } from './antiRepetition';
import { calculateLeagueQualityPoints, getUtcWeekKey } from './leagueEngine';

const PUZZLE_XP: Record<Difficulty, number> = {
  easy: 20,
  medium: 30,
  hard: 45,
};

function generateReferralCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `REF-${out}`;
}

export function createEmptyProgress(): PlayerProgress {
  return {
    version: 3,
    xp: 0,
    totalPuzzlesSolved: 0,
    totalPuzzlesPlayed: 0,
    totalScore: 0,
    bestSessionScore: 0,
    currentDailyStreak: 0,
    longestDailyStreak: 0,
    weeklyLeagueKey: getUtcWeekKey(),
    weeklyLeaguePoints: 0,
    completedWeeklyKeys: [],
    completedSeasonalIds: [],
    playerReferralCode: generateReferralCode(),
    dailyRecords: {},
    levelRecords: {},
    encounterHistory: {},
    sessionHistory: [],
    unlockedAchievements: [],
    solvedPuzzleIds: [],
    blitzBestScore: 0,
    blitzBestSolved: 0,
    blitzRunsPlayed: 0,
    familyStats: {
      SEE: { played: 0, correct: 0 },
      THINK: { played: 0, correct: 0 },
      LOGIC: { played: 0, correct: 0 },
      CRACK: { played: 0, correct: 0 },
      TWIST: { played: 0, correct: 0 },
    },
    lastPlayedAt: null,
  };
}

export function getTotalStars(progress: PlayerProgress): number {
  return Object.values(progress.levelRecords).reduce((sum, rec) => sum + rec.stars, 0);
}

export function getWorldStars(worldId: WorldId, progress: PlayerProgress): { earned: number; max: number } {
  const worldLevels = LEVELS.filter((l) => l.worldId === worldId);
  const earned = worldLevels.reduce((sum, l) => sum + (progress.levelRecords[l.id]?.stars ?? 0), 0);
  return { earned, max: worldLevels.length * 3 };
}

export function isChapterCompleted(chapterId: string, progress: PlayerProgress): boolean {
  const chapter = getChapterById(chapterId);
  if (!chapter) return false;
  return chapter.levelIds.every((id) => (progress.levelRecords[id]?.stars ?? 0) >= 1);
}

export function isWorldCompleted(worldId: WorldId, progress: PlayerProgress): boolean {
  const world = getWorldById(worldId);
  if (!world) return false;
  return world.chapterIds.every((cid) => isChapterCompleted(cid, progress));
}

export function isWorldUnlocked(worldId: WorldId, progress: PlayerProgress): boolean {
  const world = getWorldById(worldId);
  if (!world) return false;
  if (world.index === 1) return true;
  if (getTotalStars(progress) >= world.unlockStarsRequired) return true;
  if (world.previousWorldId && isWorldCompleted(world.previousWorldId, progress)) return true;
  return false;
}

export function isLevelUnlocked(levelId: string, progress: PlayerProgress): boolean {
  const level = getLevelById(levelId);
  if (!level) return false;
  if (level.number === 1) return true;

  if (!isWorldUnlocked(level.worldId, progress)) return false;

  const worldLevels = LEVELS.filter((l) => l.worldId === level.worldId);
  if (worldLevels[0]?.id === level.id) return true;

  const prevLevel = LEVELS.find((l) => l.number === level.number - 1);
  if (!prevLevel) return true;
  return (progress.levelRecords[prevLevel.id]?.stars ?? 0) >= 1;
}

export function getNextPlayableLevel(progress: PlayerProgress): string {
  for (const level of LEVELS) {
    const rec = progress.levelRecords[level.id];
    if (isLevelUnlocked(level.id, progress) && (!rec || rec.stars === 0)) {
      return level.id;
    }
  }
  return LEVELS[LEVELS.length - 1].id;
}

export function calculateStars(correctCount: number, totalCount: number): number {
  if (totalCount <= 0 || correctCount <= 0) return 0;
  const ratio = correctCount / totalCount;
  if (ratio >= 1) return 3;
  if (ratio >= 0.66) return 2;
  return 1;
}

function getPreviousDailyKey(dailyKey: string): string {
  const [y, m, d] = dailyKey.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1));
  return `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, '0')}-${String(
    prev.getUTCDate()
  ).padStart(2, '0')}`;
}

function evaluateAchievements(
  progress: PlayerProgress,
  mode: GameMode,
  correctCount: number,
  starsEarned: number
): AchievementId[] {
  const already = new Set(progress.unlockedAchievements);
  const newly: AchievementId[] = [];

  const grant = (id: AchievementId, condition: boolean) => {
    if (condition && !already.has(id)) {
      already.add(id);
      newly.push(id);
    }
  };

  const completedLevelsCount = Object.values(progress.levelRecords).filter((r) => r.stars >= 1).length;
  const totalStars = getTotalStars(progress);

  grant('first-discovery', completedLevelsCount >= 1);
  grant('perfect-run', mode === 'journey' && starsEarned === 3);
  grant('sharp-eye', isWorldCompleted('observation', progress));
  grant('logic-master', isWorldCompleted('logic', progress));
  grant('pattern-hunter', isWorldCompleted('patterns', progress));
  grant('blitz-runner', mode === 'blitz' && correctCount >= 8);
  grant('seven-day-streak', progress.currentDailyStreak >= 7);
  grant('world-explorer', totalStars >= 18);
  grant('outlier-elite', completedLevelsCount >= 18 || isWorldUnlocked('mastery', progress));

  return newly;
}

export function applySessionOutcome(
  current: PlayerProgress,
  params: {
    sessionId: string;
    mode: GameMode;
    puzzles: Puzzle[];
    attempts: PuzzleAttempt[];
    levelId?: string;
    dailyKey?: string;
    friendSeed?: string;
    tournamentId?: string;
    seasonalEventId?: string;
    tournamentBonusPoints?: number;
    seasonalBonusXp?: number;
  }
): { nextProgress: PlayerProgress; result: SessionResult } {
  const {
    sessionId,
    mode,
    puzzles,
    attempts,
    levelId,
    dailyKey,
    friendSeed,
    tournamentId,
    seasonalEventId,
    tournamentBonusPoints = 0,
    seasonalBonusXp = 0,
  } = params;
  const totalCount = attempts.length;
  const correctCount = attempts.filter((a) => a.isCorrect).length;
  const totalScore = attempts.reduce((sum, a) => sum + a.pointsEarned, 0);
  const totalTimeMs = attempts.reduce((sum, a) => sum + a.elapsedMs, 0);
  const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

  let bestStreak = 0;
  let running = 0;
  for (const a of attempts) {
    if (a.isCorrect) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 0;
    }
  }

  const starsEarned = mode === 'journey' ? calculateStars(correctCount, totalCount) : 0;
  const completedAt = new Date().toISOString();

  // Prevent duplicate processing if the exact same sessionId was already recorded
  if (current.sessionHistory.some((s) => s.sessionId === sessionId)) {
    return {
      nextProgress: current,
      result: {
        sessionId,
        mode,
        levelId,
        dailyKey,
        friendSeed,
        puzzles,
        attempts,
        totalScore,
        correctCount,
        totalCount,
        accuracy,
        totalTimeMs,
        bestStreakInSession: bestStreak,
        starsEarned,
        xpEarned: 0,
        previousXp: current.xp,
        newXp: current.xp,
        leaguePointsEarned: 0,
        tournamentId,
        seasonalEventId,
        newlyUnlockedAchievements: [],
        completedAt,
      },
    };
  }

  let xpEarned = attempts.reduce(
    (sum, a) => sum + (a.isCorrect ? PUZZLE_XP[a.difficulty] : 5),
    0
  );

  // Weekly League Quality Points (accuracy × difficultyStage × consistency)
  const activeWeekKey = getUtcWeekKey();
  const baseWeeklyPoints =
    current.weeklyLeagueKey === activeWeekKey ? (current.weeklyLeaguePoints ?? 0) : 0;
  let leaguePointsEarned = calculateLeagueQualityPoints(puzzles, attempts);
  const completedWeeklyKeys = [...(current.completedWeeklyKeys ?? [])];
  const completedSeasonalIds = [...(current.completedSeasonalIds ?? [])];

  if (mode === 'tournament' && tournamentId && correctCount >= 3) {
    const wkTag = `${activeWeekKey}:${tournamentId}`;
    if (!completedWeeklyKeys.includes(wkTag)) {
      completedWeeklyKeys.push(wkTag);
      leaguePointsEarned += tournamentBonusPoints;
      xpEarned += 90;
    }
  }

  if (mode === 'seasonal' && seasonalEventId && correctCount >= 2) {
    if (!completedSeasonalIds.includes(seasonalEventId)) {
      completedSeasonalIds.push(seasonalEventId);
      xpEarned += seasonalBonusXp;
    }
  }

  const solvedSet = new Set(current.solvedPuzzleIds);
  const nextFamilyStats: PlayerProgress['familyStats'] = {
    SEE: { ...current.familyStats.SEE },
    THINK: { ...current.familyStats.THINK },
    LOGIC: { ...current.familyStats.LOGIC },
    CRACK: { ...current.familyStats.CRACK },
    TWIST: { ...current.familyStats.TWIST },
  };

  let nextEncounterHistory = { ...current.encounterHistory };

  for (const attempt of attempts) {
    nextFamilyStats[attempt.family].played += 1;
    if (attempt.isCorrect) {
      nextFamilyStats[attempt.family].correct += 1;
      solvedSet.add(attempt.puzzleId);
    }
    const existingEnc = nextEncounterHistory[attempt.puzzleId];
    if (!existingEnc || existingEnc.lastSessionId !== sessionId) {
      nextEncounterHistory = recordEncounter(nextEncounterHistory, {
        puzzleId: attempt.puzzleId,
        mode,
        levelId,
        isCorrect: attempt.isCorrect,
        sessionId,
        timestamp: completedAt,
      });
    }
  }

  const nextLevelRecords = { ...current.levelRecords };
  const nextDailyRecords = { ...current.dailyRecords };
  let currentDailyStreak = current.currentDailyStreak;
  let longestDailyStreak = current.longestDailyStreak;
  let blitzBestScore = current.blitzBestScore;
  let blitzBestSolved = current.blitzBestSolved;
  let blitzRunsPlayed = current.blitzRunsPlayed;

  let levelUnlockedId: string | undefined;
  let chapterClearedTitle: string | undefined;
  let worldClearedName: string | undefined;

  if (mode === 'journey' && levelId) {
    const levelDef = getLevelById(levelId);
    const prevRec = current.levelRecords[levelId];
    const prevStars = prevRec?.stars ?? 0;
    const wasChapterDone = levelDef ? isChapterCompleted(levelDef.chapterId, current) : false;
    const wasWorldDone = levelDef ? isWorldCompleted(levelDef.worldId, current) : false;

    const bestStars = Math.max(prevStars, starsEarned);
    nextLevelRecords[levelId] = {
      levelId,
      stars: bestStars,
      bestScore: Math.max(prevRec?.bestScore ?? 0, totalScore),
      bestAccuracy: Math.max(prevRec?.bestAccuracy ?? 0, accuracy),
      attemptsCount: (prevRec?.attemptsCount ?? 0) + 1,
      completedAt,
    };

    if (starsEarned >= 1 && levelDef) {
      if (prevStars === 0) {
        xpEarned += levelDef.xpReward;
      }
      const newStars = Math.max(0, bestStars - prevStars);
      xpEarned += newStars * 25;

      const nextLevel = LEVELS.find((l) => l.number === levelDef.number + 1);
      if (nextLevel && prevStars === 0) {
        levelUnlockedId = nextLevel.id;
      }

      const tempProgress: PlayerProgress = {
        ...current,
        levelRecords: nextLevelRecords,
      };
      if (!wasChapterDone && isChapterCompleted(levelDef.chapterId, tempProgress)) {
        const chapter = getChapterById(levelDef.chapterId);
        if (chapter) {
          chapterClearedTitle = chapter.title;
          xpEarned += chapter.chapterBonusXp;
        }
      }
      if (!wasWorldDone && isWorldCompleted(levelDef.worldId, tempProgress)) {
        const world = getWorldById(levelDef.worldId);
        if (world) {
          worldClearedName = world.name;
          xpEarned += 150;
        }
      }
    }
  }

  if (mode === 'daily' && dailyKey) {
    const existing = current.dailyRecords[dailyKey];
    if (!existing) {
      const yesterday = getPreviousDailyKey(dailyKey);
      const hadYesterday = Boolean(current.dailyRecords[yesterday]);
      currentDailyStreak = hadYesterday ? currentDailyStreak + 1 : 1;
      longestDailyStreak = Math.max(longestDailyStreak, currentDailyStreak);
      xpEarned += 60;
    }
    nextDailyRecords[dailyKey] = {
      dailyKey,
      score: Math.max(existing?.score ?? 0, totalScore),
      correctCount: Math.max(existing?.correctCount ?? 0, correctCount),
      totalCount,
      timeMs: existing ? Math.min(existing.timeMs, totalTimeMs) : totalTimeMs,
      completedAt,
    };
  }

  if (mode === 'blitz') {
    blitzRunsPlayed += 1;
    blitzBestScore = Math.max(blitzBestScore, totalScore);
    blitzBestSolved = Math.max(blitzBestSolved, correctCount);
  }

  const savedSession: SavedSessionRecord = {
    sessionId,
    mode,
    levelId,
    dailyKey,
    friendSeed,
    puzzleIds: puzzles.map((p) => p.id),
    attempts,
    totalScore,
    accuracy,
    starsEarned,
    completedAt,
  };

  const interimProgress: PlayerProgress = {
    ...current,
    version: 3,
    xp: current.xp + xpEarned,
    totalPuzzlesSolved: current.totalPuzzlesSolved + correctCount,
    totalPuzzlesPlayed: current.totalPuzzlesPlayed + totalCount,
    totalScore: current.totalScore + totalScore,
    bestSessionScore: Math.max(current.bestSessionScore, totalScore),
    currentDailyStreak,
    longestDailyStreak,
    weeklyLeagueKey: activeWeekKey,
    weeklyLeaguePoints: baseWeeklyPoints + leaguePointsEarned,
    completedWeeklyKeys,
    completedSeasonalIds,
    dailyRecords: nextDailyRecords,
    levelRecords: nextLevelRecords,
    encounterHistory: nextEncounterHistory,
    sessionHistory: [savedSession, ...current.sessionHistory].slice(0, 50),
    solvedPuzzleIds: Array.from(solvedSet),
    blitzBestScore,
    blitzBestSolved,
    blitzRunsPlayed,
    familyStats: nextFamilyStats,
    lastPlayedAt: completedAt,
  };

  const newlyUnlockedAchievements = evaluateAchievements(
    interimProgress,
    mode,
    correctCount,
    starsEarned
  );

  const achievementXp = newlyUnlockedAchievements.reduce((sum, id) => {
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    return sum + (def?.xpBonus ?? 0);
  }, 0);

  const finalXpEarned = xpEarned + achievementXp;
  const nextProgress: PlayerProgress = {
    ...interimProgress,
    xp: current.xp + finalXpEarned,
    unlockedAchievements: [...current.unlockedAchievements, ...newlyUnlockedAchievements],
  };

  const result: SessionResult = {
    sessionId,
    mode,
    levelId,
    dailyKey,
    friendSeed,
    puzzles,
    attempts,
    totalScore,
    correctCount,
    totalCount,
    accuracy,
    totalTimeMs,
    bestStreakInSession: bestStreak,
    starsEarned,
    xpEarned: finalXpEarned,
    previousXp: current.xp,
    newXp: nextProgress.xp,
    levelUnlockedId,
    chapterClearedTitle,
    worldClearedName,
    leaguePointsEarned,
    tournamentId,
    seasonalEventId,
    newlyUnlockedAchievements,
    completedAt,
  };

  return { nextProgress, result };
}

/**
 * Atomically credits XP, score, weekly league points, daily streak, and core
 * achievements for standalone cognitive game runs (Memory, Speed, Numerical)
 * and onboarding calibration — eliminating the split-brain state bug.
 */
export function applyCognitiveReward(
  progress: PlayerProgress,
  input: {
    xpEarned: number;
    score: number;
    correctCount: number;
    totalCount: number;
    isDailyActivity?: boolean;
    nowIso?: string;
  }
): PlayerProgress {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const todayUtc = nowIso.slice(0, 10);
  const currentWeek = getUtcWeekKey();

  let currentDailyStreak = progress.currentDailyStreak;
  let longestDailyStreak = progress.longestDailyStreak;

  if (input.isDailyActivity) {
    const prevDate = progress.lastPlayedAt ? progress.lastPlayedAt.slice(0, 10) : null;
    if (!prevDate) {
      currentDailyStreak = 1;
    } else if (prevDate !== todayUtc) {
      const prevMs = Date.parse(`${prevDate}T00:00:00Z`);
      const todayMs = Date.parse(`${todayUtc}T00:00:00Z`);
      const diffDays = Math.round((todayMs - prevMs) / 86_400_000);
      currentDailyStreak = diffDays === 1 ? currentDailyStreak + 1 : 1;
    } else if (currentDailyStreak === 0) {
      currentDailyStreak = 1;
    }
    longestDailyStreak = Math.max(longestDailyStreak, currentDailyStreak);
  }

  const baseWeekly =
    progress.weeklyLeagueKey === currentWeek ? progress.weeklyLeaguePoints : 0;
  const leagueGain = Math.max(0, Math.round(input.score * 0.25));

  const nextSolved = progress.totalPuzzlesSolved + Math.max(0, input.correctCount);
  const nextPlayed = progress.totalPuzzlesPlayed + Math.max(0, input.totalCount);

  const unlocked = new Set<AchievementId>(progress.unlockedAchievements);
  if (nextSolved >= 1) unlocked.add('first-discovery');
  if (input.totalCount >= 3 && input.correctCount === input.totalCount) unlocked.add('perfect-run');
  if (currentDailyStreak >= 7) unlocked.add('seven-day-streak');

  return {
    ...progress,
    xp: progress.xp + Math.max(0, Math.round(input.xpEarned)),
    totalPuzzlesSolved: nextSolved,
    totalPuzzlesPlayed: nextPlayed,
    totalScore: progress.totalScore + Math.max(0, Math.round(input.score)),
    bestSessionScore: Math.max(progress.bestSessionScore, Math.max(0, Math.round(input.score))),
    currentDailyStreak,
    longestDailyStreak,
    weeklyLeagueKey: currentWeek,
    weeklyLeaguePoints: baseWeekly + leagueGain,
    unlockedAchievements: Array.from(unlocked),
    lastPlayedAt: nowIso,
  };
}


export function getWorldSummary(worldId: WorldId, progress: PlayerProgress) {
  const world = WORLDS.find((w) => w.id === worldId)!;
  const chapters = CHAPTERS.filter((c) => c.worldId === worldId);
  const levels = LEVELS.filter((l) => l.worldId === worldId);
  const completedLevels = levels.filter((l) => (progress.levelRecords[l.id]?.stars ?? 0) >= 1).length;
  const stars = getWorldStars(worldId, progress);
  const unlocked = isWorldUnlocked(worldId, progress);
  const completed = isWorldCompleted(worldId, progress);

  return {
    world,
    chapters,
    levels,
    completedLevels,
    totalLevels: levels.length,
    starsEarned: stars.earned,
    starsMax: stars.max,
    unlocked,
    completed,
  };
}
