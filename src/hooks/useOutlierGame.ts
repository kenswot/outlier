import { useCallback, useEffect, useRef, useState } from 'react';
import { getLevelById } from '../data/worlds';
import { triggerHaptic } from '../engine/haptics';
import {
  applySessionOutcome,
  getNextPlayableLevel,
} from '../engine/progressionEngine';
import {
  buildBlitzQueue,
  buildFriendChallengePuzzles,
  buildLevelPuzzles,
  calculatePoints,
  getDailyKey,
  getDailySessionPuzzles,
  validateAnswer,
} from '../engine/puzzleEngine';
import { soundEngine } from '../engine/sound';
import { storageRepository } from '../engine/storage';
import type {
  GameMode,
  NavTab,
  PlayerPreferences,
  PlayerProgress,
  Puzzle,
  PuzzleAttempt,
  SessionResult,
  WorldId,
} from '../types/puzzle';

export type AppScreen = 'hub' | 'playing' | 'completion';

export interface ActiveFeedback {
  selectedOptionId: string;
  isCorrect: boolean;
  pointsEarned: number;
  streakCount: number;
}

const BLITZ_DURATION_SEC = 60;

export function useOutlierGame() {
  const [screen, setScreen] = useState<AppScreen>('hub');
  const [activeTab, setActiveTab] = useState<NavTab>('journey');
  const [progress, setProgress] = useState<PlayerProgress>(() => storageRepository.loadProgress());
  const [preferences, setPreferences] = useState<PlayerPreferences>(() =>
    storageRepository.loadPreferences()
  );

  const [selectedWorldId, setSelectedWorldId] = useState<WorldId>(() => {
    const nextId = getNextPlayableLevel(storageRepository.loadProgress());
    return getLevelById(nextId)?.worldId ?? 'observation';
  });

  const [mode, setMode] = useState<GameMode>('journey');
  const [activeLevelId, setActiveLevelId] = useState<string | undefined>(undefined);
  const [activeDailyKey, setActiveDailyKey] = useState<string>(() => getDailyKey());
  const [activeFriendSeed, setActiveFriendSeed] = useState<string | undefined>(undefined);

  const [puzzles, setPuzzles] = useState<Puzzle[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [attempts, setAttempts] = useState<PuzzleAttempt[]>([]);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [sessionScore, setSessionScore] = useState(0);
  const [feedback, setFeedback] = useState<ActiveFeedback | null>(null);
  const [lastResult, setLastResult] = useState<SessionResult | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Blitz countdown state
  const [blitzSecondsLeft, setBlitzSecondsLeft] = useState(BLITZ_DURATION_SEC);

  const puzzleStartRef = useRef<number>(Date.now());
  const attemptsRef = useRef<PuzzleAttempt[]>([]);
  const puzzlesRef = useRef<Puzzle[]>([]);
  const blitzTimerRef = useRef<number | null>(null);
  const blitzAdvanceRef = useRef<number | null>(null);

  useEffect(() => {
    attemptsRef.current = attempts;
  }, [attempts]);

  useEffect(() => {
    puzzlesRef.current = puzzles;
  }, [puzzles]);

  // Sync theme & reduce-motion to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', preferences.theme);
    root.setAttribute('data-reduce-motion', preferences.reduceMotion ? 'true' : 'false');
    storageRepository.savePreferences(preferences);
  }, [preferences]);

  const clearBlitzTimers = useCallback(() => {
    if (blitzTimerRef.current !== null) {
      window.clearInterval(blitzTimerRef.current);
      blitzTimerRef.current = null;
    }
    if (blitzAdvanceRef.current !== null) {
      window.clearTimeout(blitzAdvanceRef.current);
      blitzAdvanceRef.current = null;
    }
  }, []);

  const finalizeSession = useCallback(
    (
      finalMode: GameMode,
      finalPuzzles: Puzzle[],
      finalAttempts: PuzzleAttempt[],
      opts?: { levelId?: string; dailyKey?: string; friendSeed?: string }
    ) => {
      clearBlitzTimers();
      const { nextProgress, result } = applySessionOutcome(progress, {
        mode: finalMode,
        puzzles: finalPuzzles,
        attempts: finalAttempts,
        levelId: opts?.levelId,
        dailyKey: opts?.dailyKey,
        friendSeed: opts?.friendSeed,
      });

      storageRepository.saveProgress(nextProgress);
      setProgress(nextProgress);
      setLastResult(result);
      setFeedback(null);

      if (result.worldClearedName || result.chapterClearedTitle || result.newlyUnlockedAchievements.length > 0) {
        soundEngine.playUnlock(preferences.soundEnabled);
      } else {
        soundEngine.playComplete(preferences.soundEnabled);
      }
      triggerHaptic('complete', preferences.hapticsEnabled);

      if (result.levelUnlockedId) {
        const unlockedDef = getLevelById(result.levelUnlockedId);
        if (unlockedDef) setSelectedWorldId(unlockedDef.worldId);
      }

      setScreen('completion');
    },
    [clearBlitzTimers, progress, preferences.soundEnabled, preferences.hapticsEnabled]
  );

  // Blitz countdown tick
  useEffect(() => {
    if (screen !== 'playing' || mode !== 'blitz') {
      clearBlitzTimers();
      return;
    }

    blitzTimerRef.current = window.setInterval(() => {
      setBlitzSecondsLeft((prev) => {
        if (prev <= 1) {
          clearBlitzTimers();
          // Finalize blitz run with all attempts recorded so far
          finalizeSession('blitz', puzzlesRef.current.slice(0, attemptsRef.current.length), attemptsRef.current);
          return 0;
        }
        if (prev <= 6) {
          soundEngine.playTick(preferences.soundEnabled);
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearBlitzTimers();
  }, [screen, mode, clearBlitzTimers, finalizeSession, preferences.soundEnabled]);

  // Check URL for ?challenge=OUT-XXXX friend link on initial load
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const seed = params.get('challenge');
    if (seed && /^OUT-[A-Z0-9]{4}$/i.test(seed.trim())) {
      const normalized = seed.trim().toUpperCase();
      const friendPuzzles = buildFriendChallengePuzzles(normalized);
      setMode('friend');
      setActiveFriendSeed(normalized);
      setActiveLevelId(undefined);
      setPuzzles(friendPuzzles);
      setCurrentIndex(0);
      setAttempts([]);
      setCurrentStreak(0);
      setSessionScore(0);
      setFeedback(null);
      puzzleStartRef.current = Date.now();
      setScreen('playing');
    }
  }, []);

  const updatePreferences = useCallback((patch: Partial<PlayerPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const launchSession = useCallback(
    (
      nextMode: GameMode,
      sessionPuzzles: Puzzle[],
      opts?: { levelId?: string; dailyKey?: string; friendSeed?: string }
    ) => {
      clearBlitzTimers();
      soundEngine.playTap(preferences.soundEnabled);
      triggerHaptic('tap', preferences.hapticsEnabled);

      setMode(nextMode);
      setActiveLevelId(opts?.levelId);
      setActiveDailyKey(opts?.dailyKey ?? getDailyKey());
      setActiveFriendSeed(opts?.friendSeed);
      setPuzzles(sessionPuzzles);
      setCurrentIndex(0);
      setAttempts([]);
      attemptsRef.current = [];
      setCurrentStreak(0);
      setSessionScore(0);
      setFeedback(null);
      setLastResult(null);
      setBlitzSecondsLeft(BLITZ_DURATION_SEC);
      puzzleStartRef.current = Date.now();
      setScreen('playing');
    },
    [clearBlitzTimers, preferences.soundEnabled, preferences.hapticsEnabled]
  );

  const startLevel = useCallback(
    (levelId: string) => {
      const levelPuzzles = buildLevelPuzzles(levelId);
      if (levelPuzzles.length === 0) return;
      launchSession('journey', levelPuzzles, { levelId });
    },
    [launchSession]
  );

  const startDaily = useCallback(() => {
    const todayKey = getDailyKey();
    launchSession('daily', getDailySessionPuzzles(todayKey), { dailyKey: todayKey });
  }, [launchSession]);

  const startBlitz = useCallback(() => {
    launchSession('blitz', buildBlitzQueue());
  }, [launchSession]);

  const startFriendChallenge = useCallback(
    (seed: string) => {
      const normalized = seed.trim().toUpperCase();
      launchSession('friend', buildFriendChallengePuzzles(normalized), { friendSeed: normalized });
    },
    [launchSession]
  );

  const selectOption = useCallback(
    (optionId: string) => {
      if (feedback) return;
      const puzzle = puzzles[currentIndex];
      if (!puzzle) return;

      const elapsedMs = Math.max(250, Date.now() - puzzleStartRef.current);
      const isCorrect = validateAnswer(puzzle, optionId);
      const nextStreak = isCorrect ? currentStreak + 1 : 0;
      const pointsEarned = calculatePoints(puzzle.difficulty, isCorrect, currentStreak, elapsedMs);

      if (isCorrect) {
        soundEngine.playCorrect(preferences.soundEnabled);
        triggerHaptic('correct', preferences.hapticsEnabled);
      } else {
        soundEngine.playIncorrect(preferences.soundEnabled);
        triggerHaptic('incorrect', preferences.hapticsEnabled);
      }

      const attempt: PuzzleAttempt = {
        puzzleId: puzzle.id,
        family: puzzle.family,
        difficulty: puzzle.difficulty,
        selectedOptionId: optionId,
        isCorrect,
        pointsEarned,
        elapsedMs,
      };

      const nextAttempts = [...attempts, attempt];
      setAttempts(nextAttempts);
      attemptsRef.current = nextAttempts;
      setCurrentStreak(nextStreak);
      setSessionScore((prev) => prev + pointsEarned);
      setFeedback({
        selectedOptionId: optionId,
        isCorrect,
        pointsEarned,
        streakCount: nextStreak,
      });

      // In Blitz mode, flash proof briefly and auto-advance for snappy arcade flow
      if (mode === 'blitz') {
        blitzAdvanceRef.current = window.setTimeout(() => {
          const nextIdx = currentIndex + 1;
          if (nextIdx < puzzles.length) {
            setCurrentIndex(nextIdx);
            setFeedback(null);
            puzzleStartRef.current = Date.now();
          } else {
            finalizeSession('blitz', puzzles, nextAttempts);
          }
        }, 480);
      }
    },
    [
      feedback,
      puzzles,
      currentIndex,
      currentStreak,
      attempts,
      mode,
      preferences.soundEnabled,
      preferences.hapticsEnabled,
      finalizeSession,
    ]
  );

  const advancePuzzle = useCallback(() => {
    if (!feedback) return;
    soundEngine.playTap(preferences.soundEnabled);

    const nextIndex = currentIndex + 1;
    if (nextIndex < puzzles.length) {
      setCurrentIndex(nextIndex);
      setFeedback(null);
      puzzleStartRef.current = Date.now();
      return;
    }

    finalizeSession(mode, puzzles, attempts, {
      levelId: activeLevelId,
      dailyKey: mode === 'daily' ? activeDailyKey : undefined,
      friendSeed: activeFriendSeed,
    });
  }, [
    feedback,
    currentIndex,
    puzzles,
    mode,
    attempts,
    activeLevelId,
    activeDailyKey,
    activeFriendSeed,
    preferences.soundEnabled,
    finalizeSession,
  ]);

  const exitToHub = useCallback(
    (tab?: NavTab) => {
      clearBlitzTimers();
      soundEngine.playTap(preferences.soundEnabled);
      setFeedback(null);
      if (tab) setActiveTab(tab);
      setScreen('hub');
    },
    [clearBlitzTimers, preferences.soundEnabled]
  );

  const resetProgress = useCallback(() => {
    const empty = storageRepository.resetProgress();
    setProgress(empty);
    setSelectedWorldId('observation');
  }, []);

  const currentPuzzle = puzzles[currentIndex] ?? null;
  const todayKey = getDailyKey();
  const isDailyCompletedToday = Boolean(progress.dailyRecords[todayKey]);

  return {
    screen,
    activeTab,
    setActiveTab,
    selectedWorldId,
    setSelectedWorldId,
    progress,
    preferences,
    updatePreferences,
    mode,
    activeLevelId,
    dailyKey: todayKey,
    activeFriendSeed,
    isDailyCompletedToday,
    puzzles,
    currentPuzzle,
    currentIndex,
    attempts,
    currentStreak,
    sessionScore,
    blitzSecondsLeft,
    feedback,
    lastResult,
    settingsOpen,
    setSettingsOpen,
    startLevel,
    startDaily,
    startBlitz,
    startFriendChallenge,
    selectOption,
    advancePuzzle,
    exitToHub,
    resetProgress,
  };
}
