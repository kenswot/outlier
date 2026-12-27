import { createEmptyProgress } from './progressionEngine';
import type { PlayerPreferences, PlayerProgress } from '../types/puzzle';

const PROGRESS_KEY_V3 = 'outlier.progress.v3';
const PROGRESS_KEY_V2 = 'outlier.progress.v2';
const PREFERENCES_KEY = 'outlier.preferences.v1';

/**
 * Storage contract designed so a future Supabase / PostgreSQL cloud repository
 * can be swapped in cleanly without altering UI or game engine code.
 */
export interface ProgressRepository {
  loadProgress(): PlayerProgress;
  saveProgress(progress: PlayerProgress): void;
  resetProgress(): PlayerProgress;
  loadPreferences(): PlayerPreferences;
  savePreferences(preferences: PlayerPreferences): void;
}

export function getDefaultPreferences(): PlayerPreferences {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  return {
    theme: prefersDark ? 'dark' : 'light',
    soundEnabled: true,
    hapticsEnabled: true,
    reduceMotion: Boolean(prefersReducedMotion),
  };
}

export class LocalStorageRepository implements ProgressRepository {
  loadProgress(): PlayerProgress {
    if (typeof window === 'undefined') return createEmptyProgress();
    try {
      const raw =
        window.localStorage.getItem(PROGRESS_KEY_V3) ??
        window.localStorage.getItem(PROGRESS_KEY_V2);
      if (!raw) return createEmptyProgress();
      const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
      const base = createEmptyProgress();
      return {
        ...base,
        ...parsed,
        version: 3,
        weeklyLeagueKey: parsed.weeklyLeagueKey ?? base.weeklyLeagueKey,
        weeklyLeaguePoints: parsed.weeklyLeaguePoints ?? 0,
        completedWeeklyKeys: Array.isArray(parsed.completedWeeklyKeys) ? parsed.completedWeeklyKeys : [],
        completedSeasonalIds: Array.isArray(parsed.completedSeasonalIds) ? parsed.completedSeasonalIds : [],
        playerReferralCode: parsed.playerReferralCode ?? base.playerReferralCode,
        dailyRecords: parsed.dailyRecords ?? {},
        levelRecords: parsed.levelRecords ?? {},
        encounterHistory: parsed.encounterHistory ?? {},
        sessionHistory: Array.isArray(parsed.sessionHistory) ? parsed.sessionHistory : [],
        unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
          ? parsed.unlockedAchievements
          : [],
        solvedPuzzleIds: Array.isArray(parsed.solvedPuzzleIds) ? parsed.solvedPuzzleIds : [],
        familyStats: {
          SEE: { ...base.familyStats.SEE, ...(parsed.familyStats?.SEE ?? {}) },
          THINK: { ...base.familyStats.THINK, ...(parsed.familyStats?.THINK ?? {}) },
          LOGIC: { ...base.familyStats.LOGIC, ...(parsed.familyStats?.LOGIC ?? {}) },
          CRACK: { ...base.familyStats.CRACK, ...(parsed.familyStats?.CRACK ?? {}) },
          TWIST: { ...base.familyStats.TWIST, ...(parsed.familyStats?.TWIST ?? {}) },
        },
      };
    } catch {
      return createEmptyProgress();
    }
  }

  saveProgress(progress: PlayerProgress): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(PROGRESS_KEY_V3, JSON.stringify(progress));
    } catch {
      // Gracefully ignore storage quota / private-mode errors
    }
  }

  resetProgress(): PlayerProgress {
    const empty = createEmptyProgress();
    this.saveProgress(empty);
    return empty;
  }

  loadPreferences(): PlayerPreferences {
    const defaults = getDefaultPreferences();
    if (typeof window === 'undefined') return defaults;
    try {
      const raw = window.localStorage.getItem(PREFERENCES_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<PlayerPreferences>;
      return {
        theme: parsed.theme === 'dark' || parsed.theme === 'light' ? parsed.theme : defaults.theme,
        soundEnabled:
          typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : defaults.soundEnabled,
        hapticsEnabled:
          typeof parsed.hapticsEnabled === 'boolean'
            ? parsed.hapticsEnabled
            : defaults.hapticsEnabled,
        reduceMotion:
          typeof parsed.reduceMotion === 'boolean' ? parsed.reduceMotion : defaults.reduceMotion,
      };
    } catch {
      return defaults;
    }
  }

  savePreferences(preferences: PlayerPreferences): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore
    }
  }
}

export const storageRepository: ProgressRepository = new LocalStorageRepository();
