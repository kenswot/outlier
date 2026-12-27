import type { AchievementDefinition } from '../types/puzzle';

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first-discovery',
    title: 'First Discovery',
    description: 'Complete your first Journey level with at least 1 star.',
    xpBonus: 50,
    iconName: 'sparkles',
  },
  {
    id: 'perfect-run',
    title: 'Perfect Run',
    description: 'Earn 3 stars on any Journey level without a single miss.',
    xpBonus: 75,
    iconName: 'award',
  },
  {
    id: 'sharp-eye',
    title: 'Sharp Eye',
    description: 'Complete all 4 levels in World 1: Observation.',
    xpBonus: 120,
    iconName: 'eye',
  },
  {
    id: 'logic-master',
    title: 'Logic Master',
    description: 'Complete all 4 levels in World 3: Logic.',
    xpBonus: 150,
    iconName: 'brain',
  },
  {
    id: 'pattern-hunter',
    title: 'Pattern Hunter',
    description: 'Complete all 4 levels in World 4: Patterns.',
    xpBonus: 150,
    iconName: 'hash',
  },
  {
    id: 'blitz-runner',
    title: 'Blitz Runner',
    description: 'Solve at least 8 puzzles in a single 60-second Blitz run.',
    xpBonus: 100,
    iconName: 'zap',
  },
  {
    id: 'seven-day-streak',
    title: 'Seven-Day Streak',
    description: 'Complete the Daily Outlier 7 days in a row.',
    xpBonus: 200,
    iconName: 'flame',
  },
  {
    id: 'world-explorer',
    title: 'World Explorer',
    description: 'Earn at least 18 total stars across the OUTLIER universe.',
    xpBonus: 175,
    iconName: 'compass',
  },
  {
    id: 'outlier-elite',
    title: 'Outlier Elite',
    description: 'Complete at least 18 levels or unlock World 6: Mastery.',
    xpBonus: 250,
    iconName: 'crown',
  },
];

export interface PlayerTitleTier {
  level: number;
  minXp: number;
  title: string;
}

export const PLAYER_TITLES: PlayerTitleTier[] = [
  { level: 1, minXp: 0, title: 'Curious Eye' },
  { level: 2, minXp: 150, title: 'Detail Spotter' },
  { level: 3, minXp: 350, title: 'Sharp Observer' },
  { level: 4, minXp: 650, title: 'Pattern Seeker' },
  { level: 5, minXp: 1050, title: 'Logic Architect' },
  { level: 6, minXp: 1550, title: 'Mind Reader' },
  { level: 7, minXp: 2150, title: 'Master Sleuth' },
  { level: 8, minXp: 2900, title: 'Outlier Elite' },
];

export function getPlayerRank(xp: number): {
  level: number;
  title: string;
  currentMinXp: number;
  nextLevelXp: number | null;
  progressPct: number;
} {
  let current = PLAYER_TITLES[0];
  let next: PlayerTitleTier | null = PLAYER_TITLES[1] ?? null;

  for (let i = 0; i < PLAYER_TITLES.length; i += 1) {
    if (xp >= PLAYER_TITLES[i].minXp) {
      current = PLAYER_TITLES[i];
      next = PLAYER_TITLES[i + 1] ?? null;
    }
  }

  const progressPct = next
    ? Math.min(100, Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100))
    : 100;

  return {
    level: current.level,
    title: current.title,
    currentMinXp: current.minXp,
    nextLevelXp: next ? next.minXp : null,
    progressPct,
  };
}
