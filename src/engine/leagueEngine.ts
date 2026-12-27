import { WEEKLY_TOURNAMENTS, type WeeklyTournamentDefinition } from '../data/seasons';
import type { PlayerProgress, Puzzle, PuzzleAttempt } from '../types/puzzle';
import { computePuzzleStage } from './adaptiveDifficulty';

export type LeagueTierId =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'master'
  | 'grandmaster';

export interface LeagueTierDefinition {
  id: LeagueTierId;
  name: string;
  minWeeklyPoints: number;
  color: string;
  softBg: string;
}

export const LEAGUE_TIERS: LeagueTierDefinition[] = [
  { id: 'bronze', name: 'Bronze', minWeeklyPoints: 0, color: '#A36236', softBg: 'rgba(163, 98, 54, 0.14)' },
  { id: 'silver', name: 'Silver', minWeeklyPoints: 350, color: '#6F7A85', softBg: 'rgba(111, 122, 133, 0.15)' },
  { id: 'gold', name: 'Gold', minWeeklyPoints: 800, color: '#C58A17', softBg: 'rgba(197, 138, 23, 0.16)' },
  { id: 'platinum', name: 'Platinum', minWeeklyPoints: 1450, color: '#1F7A7A', softBg: 'rgba(31, 122, 122, 0.15)' },
  { id: 'diamond', name: 'Diamond', minWeeklyPoints: 2300, color: '#2F5FA8', softBg: 'rgba(47, 95, 168, 0.16)' },
  { id: 'master', name: 'Master', minWeeklyPoints: 3400, color: '#8B2E43', softBg: 'rgba(139, 46, 67, 0.16)' },
  { id: 'grandmaster', name: 'Grandmaster', minWeeklyPoints: 4800, color: '#C84324', softBg: 'rgba(200, 67, 36, 0.16)' },
];

/**
 * Region-independent UTC date key (YYYY-MM-DD) for globally consistent Daily resets.
 */
export function getUtcDailyKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTimeUntilUtcDailyReset(date: Date = new Date()): string {
  const nextMidnight = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate() + 1,
    0,
    0,
    0
  );
  const diffMs = Math.max(0, nextMidnight - date.getTime());
  const hrs = Math.floor(diffMs / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  return `${hrs}h ${mins}m`;
}

/**
 * ISO UTC Week Key (e.g. "2026-W52") starting Monday 00:00 UTC.
 */
export function getUtcWeekKey(date: Date = new Date()): string {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getDaysLeftInUtcWeek(date: Date = new Date()): number {
  const day = date.getUTCDay(); // 0=Sun, 1=Mon..6=Sat
  return day === 0 ? 1 : 8 - day;
}

export function getActiveWeeklyTournament(weekKey: string = getUtcWeekKey()): WeeklyTournamentDefinition {
  const weekNum = Number(weekKey.split('-W')[1] ?? 1);
  return WEEKLY_TOURNAMENTS[(Math.max(1, weekNum) - 1) % WEEKLY_TOURNAMENTS.length];
}

/**
 * Skill-weighted League Quality Points:
 * Rewards accuracy, puzzle difficulty stage, and clean consistency—never raw grind.
 */
export function calculateLeagueQualityPoints(
  puzzles: readonly Puzzle[],
  attempts: readonly PuzzleAttempt[]
): number {
  if (attempts.length === 0) return 0;
  const correctCount = attempts.filter((a) => a.isCorrect).length;
  const accuracy = correctCount / attempts.length;
  if (correctCount === 0) return 0;

  let difficultyWeightSum = 0;
  for (let i = 0; i < attempts.length; i += 1) {
    if (!attempts[i].isCorrect) continue;
    const p = puzzles[i];
    const stage = p ? computePuzzleStage(p) : 2;
    difficultyWeightSum += 20 + stage * 14;
  }

  // Consistency multiplier rewards high accuracy (1.0x at 50%, 1.4x at 100%)
  const accuracyMultiplier = 0.6 + accuracy * 0.8;
  return Math.round(difficultyWeightSum * accuracyMultiplier);
}

export function getLeagueStatus(weeklyPoints: number) {
  let current = LEAGUE_TIERS[0];
  let next: LeagueTierDefinition | null = LEAGUE_TIERS[1] ?? null;

  for (let i = 0; i < LEAGUE_TIERS.length; i += 1) {
    if (weeklyPoints >= LEAGUE_TIERS[i].minWeeklyPoints) {
      current = LEAGUE_TIERS[i];
      next = LEAGUE_TIERS[i + 1] ?? null;
    }
  }

  const progressPct = next
    ? Math.min(
        100,
        Math.round(
          ((weeklyPoints - current.minWeeklyPoints) /
            (next.minWeeklyPoints - current.minWeeklyPoints)) *
            100
        )
      )
    : 100;

  return {
    current,
    next,
    weeklyPoints,
    pointsToNext: next ? Math.max(0, next.minWeeklyPoints - weeklyPoints) : 0,
    progressPct,
  };
}

export interface SevenDayMilestone {
  day: number;
  title: string;
  goal: string;
  completed: boolean;
}

/**
 * Non-punitive First-7-Days onboarding & mastery progression objectives.
 */
export function getFirstSevenDaysMilestones(progress: PlayerProgress): SevenDayMilestone[] {
  const levelsCleared = Object.values(progress.levelRecords).filter((r) => r.stars >= 1).length;
  const dailiesCleared = Object.keys(progress.dailyRecords).length;
  const totalSolved = progress.totalPuzzlesSolved;

  return [
    {
      day: 1,
      title: 'First Discovery',
      goal: 'Complete Level 1 in World 1: Observation',
      completed: levelsCleared >= 1,
    },
    {
      day: 2,
      title: 'Daily Ritual',
      goal: 'Finish your first UTC Daily Outlier',
      completed: dailiesCleared >= 1,
    },
    {
      day: 3,
      title: 'Expand Your Eye',
      goal: 'Solve at least 9 puzzles to calibrate your Intelligence Profile',
      completed: totalSolved >= 9,
    },
    {
      day: 4,
      title: 'Enter the League',
      goal: 'Earn 350+ weekly Quality Points to reach Silver League',
      completed: (progress.weeklyLeaguePoints ?? 0) >= 350,
    },
    {
      day: 5,
      title: 'Speed & Precision',
      goal: 'Complete a 60-second Blitz or Weekly Championship',
      completed: progress.blitzRunsPlayed >= 1 || (progress.completedWeeklyKeys?.length ?? 0) >= 1,
    },
    {
      day: 6,
      title: 'New Horizons',
      goal: 'Unlock World 2: Connections (4 ★)',
      completed: Object.values(progress.levelRecords).reduce((s, r) => s + r.stars, 0) >= 4,
    },
    {
      day: 7,
      title: 'Weekly Mastery',
      goal: 'Unlock at least 3 Achievements across OUTLIER',
      completed: progress.unlockedAchievements.length >= 3,
    },
  ];
}
