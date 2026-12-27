import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applySessionToProgress,
  buildSessionPuzzles,
  buildSessionResult,
  calculatePoints,
  getDailyKey,
  validateAnswer,
} from '../engine/puzzleEngine';
import { triggerHaptic } from '../engine/haptics';
import { soundEngine } from '../engine/sound';
import { storageRepository } from '../engine/storage';
import type {
  GameMode,
  PlayerPreferences,
  PlayerProgress,
  Puzzle,
  PuzzleAttempt,
  SessionResult,
} from '../types/puzzle';

export type AppScreen = 'home' | 'playing' | 'results';

export interface ActiveFeedback {
  selectedOptionId: string;
  isCorrect: boolean;
  pointsEarned: number;
  streakCount: number;
}

export function useOutlierGame() {
  const [screen, setScreen] = useState<AppScreen>('home');
  const [progress, setProgress] = useState<PlayerProgress>(() => storageRepository.loadProgress());
  const [preferences, setPreferences] = useState<PlayerPreferences>(() =>
    storageRepository.loadPreferences()
  );

  const [mode, setMode] = useState<GameMode>('quick');
  const [dailyKey, setDailyKey] = useState<string>(() => getDailyKey());
  const [puzzles, setPuzzles] = useState<Puzzle[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [attempts, setAttempts] = useState<PuzzleAttempt[]>([]);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [sessionScore, setSessionScore] = useState(0);
  const [feedback, setFeedback] = useState<ActiveFeedback | null>(null);
  const [lastResult, setLastResult] = useState<SessionResult | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const puzzleStartRef = useRef<number>(Date.now());

  // Sync theme and reduce-motion attributes to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', preferences.theme);
    root.setAttribute('data-reduce-motion', preferences.reduceMotion ? 'true' : 'false');
    storageRepository.savePreferences(preferences);
  }, [preferences]);

  const updatePreferences = useCallback((patch: Partial<PlayerPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const startSession = useCallback(
    (nextMode: GameMode) => {
      const todayKey = getDailyKey();
      const sessionPuzzles = buildSessionPuzzles(nextMode, progress.solvedPuzzleIds, todayKey);
      soundEngine.playTap(preferences.soundEnabled);
      triggerHaptic('tap', preferences.hapticsEnabled);

      setMode(nextMode);
      setDailyKey(todayKey);
      setPuzzles(sessionPuzzles);
      setCurrentIndex(0);
      setAttempts([]);
      setCurrentStreak(0);
      setSessionScore(0);
      setFeedback(null);
      setLastResult(null);
      puzzleStartRef.current = Date.now();
      setScreen('playing');
    },
    [progress.solvedPuzzleIds, preferences.soundEnabled, preferences.hapticsEnabled]
  );

  const selectOption = useCallback(
    (optionId: string) => {
      if (feedback) return; // Lock after selection until player advances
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

      setAttempts((prev) => [...prev, attempt]);
      setCurrentStreak(nextStreak);
      setSessionScore((prev) => prev + pointsEarned);
      setFeedback({
        selectedOptionId: optionId,
        isCorrect,
        pointsEarned,
        streakCount: nextStreak,
      });
    },
    [feedback, puzzles, currentIndex, currentStreak, preferences.soundEnabled, preferences.hapticsEnabled]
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

    // Complete session
    const result = buildSessionResult(mode, attempts, mode === 'daily' ? dailyKey : undefined);
    const updatedProgress = applySessionToProgress(progress, result);
    storageRepository.saveProgress(updatedProgress);

    soundEngine.playComplete(preferences.soundEnabled);
    triggerHaptic('complete', preferences.hapticsEnabled);

    setProgress(updatedProgress);
    setLastResult(result);
    setFeedback(null);
    setScreen('results');
  }, [
    feedback,
    currentIndex,
    puzzles.length,
    mode,
    attempts,
    dailyKey,
    progress,
    preferences.soundEnabled,
    preferences.hapticsEnabled,
  ]);

  const goHome = useCallback(() => {
    soundEngine.playTap(preferences.soundEnabled);
    setFeedback(null);
    setScreen('home');
  }, [preferences.soundEnabled]);

  const resetProgress = useCallback(() => {
    const empty = storageRepository.resetProgress();
    setProgress(empty);
  }, []);

  const currentPuzzle = puzzles[currentIndex] ?? null;
  const todayKey = getDailyKey();
  const isDailyCompletedToday = progress.completedDailyKeys.includes(todayKey);

  return {
    screen,
    progress,
    preferences,
    updatePreferences,
    mode,
    dailyKey: todayKey,
    isDailyCompletedToday,
    puzzles,
    currentPuzzle,
    currentIndex,
    attempts,
    currentStreak,
    sessionScore,
    feedback,
    lastResult,
    settingsOpen,
    setSettingsOpen,
    startSession,
    selectOption,
    advancePuzzle,
    goHome,
    resetProgress,
  };
}
