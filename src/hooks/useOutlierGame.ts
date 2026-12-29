import type { User } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getActiveSeasonalEvent } from '../data/seasons';
import { getLevelById } from '../data/worlds';
import { analyticsEngine } from '../engine/analyticsEngine';
import { recordEncounter } from '../engine/antiRepetition';
import {
  getOrCreateGuestId,
  migrateGuestHistoryToAccount,
  requestPersonalizedAssignment,
  syncAttemptToBackend,
} from '../engine/backendClient';
import {
  signInWithGoogleAccount,
  signOutAccount,
  subscribeAuthState,
} from '../engine/firebaseClient';
import { triggerHaptic } from '../engine/haptics';
import { getActiveWeeklyTournament, getUtcWeekKey } from '../engine/leagueEngine';
import {
  applyCognitiveReward,
  applySessionOutcome,
  getNextPlayableLevel,
} from '../engine/progressionEngine';
import { puzzleCatalog } from '../engine/puzzleCatalog';
import {
  buildBlitzQueue,
  buildFriendChallengePuzzles,
  buildLevelPuzzles,
  buildSeasonalEventPuzzles,
  buildWeeklyTournamentPuzzles,
  calculatePoints,
  generateSessionId,
  getDailyKey,
  getDailySessionPuzzles,
  validateAnswer,
} from '../engine/puzzleEngine';
import { soundEngine } from '../engine/sound';
import { storageRepository, type ActiveSessionCheckpoint } from '../engine/storage';
import { getTimingConfig } from '../engine/timingConfig';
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

export type AppScreen = 'hub' | 'playing' | 'completion' | 'admin';

export interface ActiveFeedback {
  selectedOptionId: string;
  isCorrect: boolean;
  pointsEarned: number;
  streakCount: number;
}

export function useOutlierGame() {
  const [screen, setScreen] = useState<AppScreen>('hub');
  const [activeTab, setActiveTab] = useState<NavTab>('play');
  const [progress, setProgress] = useState<PlayerProgress>(() => storageRepository.loadProgress());
  const [preferences, setPreferences] = useState<PlayerPreferences>(() =>
    storageRepository.loadPreferences()
  );
  const [activeCheckpoint, setActiveCheckpoint] = useState<ActiveSessionCheckpoint | null>(() =>
    storageRepository.loadActiveSession()
  );
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [guestId] = useState<string>(() => getOrCreateGuestId());
  const activeAssignmentIdRef = useRef<string | null>(null);

  useEffect(() => {
    return subscribeAuthState((user) => {
      setAuthUser(user);
      if (user) {
        migrateGuestHistoryToAccount().catch(() => {});
      }
    });
  }, []);

  const [selectedWorldId, setSelectedWorldId] = useState<WorldId>(() => {
    const nextId = getNextPlayableLevel(storageRepository.loadProgress());
    return getLevelById(nextId)?.worldId ?? 'observation';
  });

  const [mode, setMode] = useState<GameMode>('journey');
  const [activeSessionId, setActiveSessionId] = useState<string>(() => generateSessionId());
  const [activeLevelId, setActiveLevelId] = useState<string | undefined>(undefined);
  const [activeDailyKey, setActiveDailyKey] = useState<string>(() => getDailyKey());
  const [activeFriendSeed, setActiveFriendSeed] = useState<string | undefined>(undefined);
  const [activeTournamentId, setActiveTournamentId] = useState<string | undefined>(undefined);
  const [activeSeasonalId, setActiveSeasonalId] = useState<string | undefined>(undefined);
  const [recycledCount, setRecycledCount] = useState<number>(0);

  const [puzzles, setPuzzles] = useState<Puzzle[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [attempts, setAttempts] = useState<PuzzleAttempt[]>([]);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [sessionScore, setSessionScore] = useState(0);
  const [feedback, setFeedback] = useState<ActiveFeedback | null>(null);
  const [lastResult, setLastResult] = useState<SessionResult | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [blitzSecondsLeft, setBlitzSecondsLeft] = useState(
    getTimingConfig('blitz').durationSec ?? 60
  );

  const puzzleStartRef = useRef<number>(Date.now());
  const attemptsRef = useRef<PuzzleAttempt[]>([]);
  const puzzlesRef = useRef<Puzzle[]>([]);
  const progressRef = useRef<PlayerProgress>(progress);
  const sessionIdRef = useRef<string>(activeSessionId);
  const blitzTimerRef = useRef<number | null>(null);
  const blitzAdvanceRef = useRef<number | null>(null);

  useEffect(() => {
    attemptsRef.current = attempts;
  }, [attempts]);

  useEffect(() => {
    puzzlesRef.current = puzzles;
  }, [puzzles]);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    sessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', preferences.theme);
    root.setAttribute('data-reduce-motion', preferences.reduceMotion ? 'true' : 'false');
    storageRepository.savePreferences(preferences);
  }, [preferences]);

  const persistCheckpoint = useCallback((cp: ActiveSessionCheckpoint | null) => {
    storageRepository.saveActiveSession(cp);
    setActiveCheckpoint(cp);
  }, []);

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
      opts?: {
        sessionId?: string;
        levelId?: string;
        dailyKey?: string;
        friendSeed?: string;
        tournamentId?: string;
        seasonalEventId?: string;
      }
    ) => {
      clearBlitzTimers();
      persistCheckpoint(null);
      activeAssignmentIdRef.current = null;

      const sid = opts?.sessionId ?? sessionIdRef.current;
      const tournament = getActiveWeeklyTournament();
      const seasonal = getActiveSeasonalEvent();

      const { nextProgress, result } = applySessionOutcome(progressRef.current, {
        sessionId: sid,
        mode: finalMode,
        puzzles: finalPuzzles,
        attempts: finalAttempts,
        levelId: opts?.levelId,
        dailyKey: opts?.dailyKey,
        friendSeed: opts?.friendSeed,
        tournamentId: opts?.tournamentId,
        seasonalEventId: opts?.seasonalEventId,
        tournamentBonusPoints: finalMode === 'tournament' ? tournament.bonusLeaguePoints : 0,
        seasonalBonusXp: finalMode === 'seasonal' ? seasonal.bonusXp : 0,
      });

      storageRepository.saveProgress(nextProgress);
      progressRef.current = nextProgress;
      setProgress(nextProgress);
      setLastResult(result);
      setFeedback(null);

      if (result.leaguePointsEarned > 0) {
        analyticsEngine.track('league_points_earned', {
          mode: finalMode,
          points: result.leaguePointsEarned,
          weeklyTotal: nextProgress.weeklyLeaguePoints,
        });
      }
      if (finalMode === 'journey' && opts?.levelId) {
        analyticsEngine.track('level_completed', {
          levelId: opts.levelId,
          stars: result.starsEarned,
          accuracy: result.accuracy,
          score: result.totalScore,
        });
      } else if (finalMode === 'daily') {
        analyticsEngine.track('daily_completed', {
          dailyKey: opts?.dailyKey,
          accuracy: result.accuracy,
          streak: nextProgress.currentDailyStreak,
        });
      } else if (finalMode === 'tournament') {
        analyticsEngine.track('weekly_tournament_completed', {
          tournamentId: opts?.tournamentId,
          accuracy: result.accuracy,
        });
      } else if (finalMode === 'seasonal') {
        analyticsEngine.track('seasonal_event_completed', {
          seasonalEventId: opts?.seasonalEventId,
          accuracy: result.accuracy,
        });
      }

      if (
        result.worldClearedName ||
        result.chapterClearedTitle ||
        result.newlyUnlockedAchievements.length > 0
      ) {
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
    [clearBlitzTimers, persistCheckpoint, preferences.soundEnabled, preferences.hapticsEnabled]
  );

  // Blitz countdown timer
  useEffect(() => {
    const timing = getTimingConfig(mode);
    if (screen !== 'playing' || !timing.hasCountdown || !timing.autoFailOnTimeout) {
      clearBlitzTimers();
      return;
    }

    blitzTimerRef.current = window.setInterval(() => {
      setBlitzSecondsLeft((prev) => {
        if (prev <= 1) {
          clearBlitzTimers();
          finalizeSession(
            mode,
            puzzlesRef.current.slice(0, attemptsRef.current.length),
            attemptsRef.current,
            { sessionId: sessionIdRef.current }
          );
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

  // Boot analytics + referral attribution + deep links (?puzzle=<id> or ?challenge=OUT-XXXX)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    analyticsEngine.captureReferralFromUrl();
    analyticsEngine.trackBoot();

    const params = new URLSearchParams(window.location.search);
    const puzzleId = params.get('puzzle')?.trim();
    const seed = params.get('challenge')?.trim();

    if (puzzleId) {
      const target = puzzleCatalog.getById(puzzleId);
      if (target) {
        const sid = generateSessionId();
        setMode('shared-puzzle');
        setActiveSessionId(sid);
        sessionIdRef.current = sid;
        setPuzzles([target]);
        setCurrentIndex(0);
        setAttempts([]);
        setCurrentStreak(0);
        setSessionScore(0);
        setRecycledCount(0);
        setFeedback(null);
        puzzleStartRef.current = Date.now();
        analyticsEngine.track('puzzle_started', { mode: 'shared-puzzle', puzzleId: target.id });
        setScreen('playing');
        return;
      }
    }

    if (seed && /^OUT-[A-Z0-9]{4}$/i.test(seed)) {
      const normalized = seed.toUpperCase();
      const sid = generateSessionId();
      const friendPuzzles = buildFriendChallengePuzzles(normalized);
      setMode('friend');
      setActiveSessionId(sid);
      sessionIdRef.current = sid;
      setActiveFriendSeed(normalized);
      setActiveLevelId(undefined);
      setPuzzles(friendPuzzles);
      setCurrentIndex(0);
      setAttempts([]);
      setCurrentStreak(0);
      setSessionScore(0);
      setRecycledCount(0);
      setFeedback(null);
      puzzleStartRef.current = Date.now();
      analyticsEngine.track('puzzle_started', { mode: 'friend', puzzleId: friendPuzzles[0]?.id });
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
      opts?: {
        levelId?: string;
        dailyKey?: string;
        friendSeed?: string;
        tournamentId?: string;
        seasonalEventId?: string;
        isReplay?: boolean;
        recycledCount?: number;
      }
    ) => {
      clearBlitzTimers();
      soundEngine.playTap(preferences.soundEnabled);
      triggerHaptic('tap', preferences.hapticsEnabled);

      const newSessionId = generateSessionId();
      const timing = getTimingConfig(nextMode);
      const recycled = opts?.recycledCount ?? 0;

      if (opts?.isReplay) {
        analyticsEngine.track('replay_started', { mode: nextMode, levelId: opts.levelId });
      }
      if (sessionPuzzles[0]) {
        analyticsEngine.track('puzzle_started', {
          mode: nextMode,
          puzzleId: sessionPuzzles[0].id,
        });
      }

      setMode(nextMode);
      setActiveSessionId(newSessionId);
      sessionIdRef.current = newSessionId;
      setActiveLevelId(opts?.levelId);
      setActiveDailyKey(opts?.dailyKey ?? getDailyKey());
      setActiveFriendSeed(opts?.friendSeed);
      setActiveTournamentId(opts?.tournamentId);
      setActiveSeasonalId(opts?.seasonalEventId);
      setRecycledCount(recycled);
      setPuzzles(sessionPuzzles);
      setCurrentIndex(0);
      setAttempts([]);
      attemptsRef.current = [];
      setCurrentStreak(0);
      setSessionScore(0);
      setFeedback(null);
      setLastResult(null);
      setBlitzSecondsLeft(timing.durationSec ?? 60);
      puzzleStartRef.current = Date.now();

      // Save initial checkpoint for non-timed modes so players can resume if interrupted
      if (!timing.hasCountdown && sessionPuzzles.length > 1) {
        persistCheckpoint({
          sessionId: newSessionId,
          mode: nextMode,
          levelId: opts?.levelId,
          dailyKey: opts?.dailyKey,
          friendSeed: opts?.friendSeed,
          tournamentId: opts?.tournamentId,
          seasonalEventId: opts?.seasonalEventId,
          puzzleIds: sessionPuzzles.map((p) => p.id),
          currentIndex: 0,
          attempts: [],
          currentStreak: 0,
          sessionScore: 0,
          recycledCount: recycled,
          savedAt: new Date().toISOString(),
        });
      } else {
        persistCheckpoint(null);
      }

      setScreen('playing');
    },
    [clearBlitzTimers, persistCheckpoint, preferences.soundEnabled, preferences.hapticsEnabled]
  );

  const resumeCheckpoint = useCallback(() => {
    const cp = storageRepository.loadActiveSession();
    if (!cp) {
      persistCheckpoint(null);
      return;
    }

    const restoredPuzzles = cp.puzzleIds
      .map((id) => puzzleCatalog.getById(id))
      .filter((p): p is Puzzle => Boolean(p));

    if (restoredPuzzles.length !== cp.puzzleIds.length || cp.currentIndex >= restoredPuzzles.length) {
      // Stale/corrupted checkpoint: discard gracefully
      persistCheckpoint(null);
      return;
    }

    clearBlitzTimers();
    soundEngine.playTap(preferences.soundEnabled);
    setMode(cp.mode);
    setActiveSessionId(cp.sessionId);
    sessionIdRef.current = cp.sessionId;
    setActiveLevelId(cp.levelId);
    setActiveDailyKey(cp.dailyKey ?? getDailyKey());
    setActiveFriendSeed(cp.friendSeed);
    setActiveTournamentId(cp.tournamentId);
    setActiveSeasonalId(cp.seasonalEventId);
    setRecycledCount(cp.recycledCount);
    setPuzzles(restoredPuzzles);
    setCurrentIndex(cp.currentIndex);
    setAttempts(cp.attempts);
    attemptsRef.current = cp.attempts;
    setCurrentStreak(cp.currentStreak);
    setSessionScore(cp.sessionScore);
    setFeedback(null);
    puzzleStartRef.current = Date.now();
    setScreen('playing');
  }, [clearBlitzTimers, persistCheckpoint, preferences.soundEnabled]);

  const discardCheckpoint = useCallback(() => {
    persistCheckpoint(null);
  }, [persistCheckpoint]);

  const startLevel = useCallback(
    (levelId: string, isReplay = false) => {
      const level = getLevelById(levelId);
      if (!level) return;

      const idempotencyKey = `${levelId}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

      // Attempt authoritative server-side transactional assignment first; fall back cleanly offline
      requestPersonalizedAssignment({
        idempotencyKey,
        action: isReplay ? 'replay' : 'start',
        mode: 'journey',
        worldId: level.worldId,
        levelId,
        levelNumber: level.number,
        count: level.puzzleCount ?? level.puzzleIds.length,
      })
        .then((remote) => {
          if (remote && remote.puzzleIds.length > 0) {
            const resolved = remote.puzzleIds
              .map((id) => puzzleCatalog.getById(id))
              .filter((p): p is Puzzle => Boolean(p));
            if (resolved.length > 0) {
              activeAssignmentIdRef.current = remote.assignmentId;
              launchSession('journey', resolved, {
                levelId,
                isReplay,
                recycledCount: remote.recycledCount,
              });
              return;
            }
          }
          // Offline fallback: cryptographically personalized local selection
          activeAssignmentIdRef.current = null;
          const recentSessionIds = progressRef.current.sessionHistory
            .slice(0, 3)
            .map((s) => s.sessionId);
          const selection = buildLevelPuzzles(levelId, progressRef.current.encounterHistory, {
            excludeSessionIds: recentSessionIds,
          });
          if (selection.puzzles.length === 0) return;
          launchSession('journey', selection.puzzles, {
            levelId,
            isReplay,
            recycledCount: selection.recycledCount,
          });
        })
        .catch(() => {
          activeAssignmentIdRef.current = null;
          const recentSessionIds = progressRef.current.sessionHistory
            .slice(0, 3)
            .map((s) => s.sessionId);
          const selection = buildLevelPuzzles(levelId, progressRef.current.encounterHistory, {
            excludeSessionIds: recentSessionIds,
          });
          if (selection.puzzles.length === 0) return;
          launchSession('journey', selection.puzzles, {
            levelId,
            isReplay,
            recycledCount: selection.recycledCount,
          });
        });
    },
    [launchSession]
  );

  const startDaily = useCallback(() => {
    const todayKey = getDailyKey();
    launchSession('daily', getDailySessionPuzzles(todayKey), { dailyKey: todayKey });
  }, [launchSession]);

  const startBlitz = useCallback(() => {
    launchSession('blitz', buildBlitzQueue(progressRef.current.encounterHistory));
  }, [launchSession]);

  const startFriendChallenge = useCallback(
    (seed: string) => {
      const normalized = seed.trim().toUpperCase();
      launchSession('friend', buildFriendChallengePuzzles(normalized), { friendSeed: normalized });
    },
    [launchSession]
  );

  const startWeeklyTournament = useCallback(() => {
    const weekKey = getUtcWeekKey();
    const tournament = getActiveWeeklyTournament(weekKey);
    const set = buildWeeklyTournamentPuzzles(weekKey, tournament.focusWorldId, tournament.puzzleCount);
    launchSession('tournament', set, { tournamentId: tournament.id });
  }, [launchSession]);

  const startSeasonalEvent = useCallback(() => {
    const event = getActiveSeasonalEvent();
    const set = buildSeasonalEventPuzzles(event.puzzleIds);
    launchSession('seasonal', set, { seasonalEventId: event.id });
  }, [launchSession]);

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

      analyticsEngine.track('puzzle_completed', {
        mode,
        puzzleId: puzzle.id,
        difficulty: puzzle.difficulty,
        isCorrect,
        elapsedMs,
      });

      if (activeAssignmentIdRef.current) {
        syncAttemptToBackend(activeAssignmentIdRef.current, {
          puzzleId: puzzle.id,
          selectedOptionId: optionId,
          isCorrect,
          responseTimeMs: elapsedMs,
          pointsEarned,
        }).catch(() => {});
      }

      // Daily Outlier is a shared global challenge and must not pollute campaign anti-repetition history
      if (mode !== 'daily') {
        const updatedEncounterHistory = recordEncounter(progressRef.current.encounterHistory, {
          puzzleId: puzzle.id,
          mode,
          levelId: activeLevelId,
          isCorrect,
          sessionId: sessionIdRef.current,
        });
        const updatedProgress: PlayerProgress = {
          ...progressRef.current,
          encounterHistory: updatedEncounterHistory,
        };
        storageRepository.saveProgress(updatedProgress);
        progressRef.current = updatedProgress;
        setProgress(updatedProgress);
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
      const nextScore = sessionScore + pointsEarned;
      setAttempts(nextAttempts);
      attemptsRef.current = nextAttempts;
      setCurrentStreak(nextStreak);
      setSessionScore(nextScore);
      setFeedback({
        selectedOptionId: optionId,
        isCorrect,
        pointsEarned,
        streakCount: nextStreak,
      });

      const timing = getTimingConfig(mode);
      // Checkpoint next index immediately after answering in non-timed modes
      if (!timing.hasCountdown && currentIndex + 1 < puzzles.length) {
        persistCheckpoint({
          sessionId: sessionIdRef.current,
          mode,
          levelId: activeLevelId,
          dailyKey: mode === 'daily' ? activeDailyKey : undefined,
          friendSeed: activeFriendSeed,
          tournamentId: activeTournamentId,
          seasonalEventId: activeSeasonalId,
          puzzleIds: puzzles.map((p) => p.id),
          currentIndex: currentIndex + 1,
          attempts: nextAttempts,
          currentStreak: nextStreak,
          sessionScore: nextScore,
          recycledCount,
          savedAt: new Date().toISOString(),
        });
      }

      if (timing.autoAdvanceOnAnswerMs !== null) {
        blitzAdvanceRef.current = window.setTimeout(() => {
          const nextIdx = currentIndex + 1;
          if (nextIdx < puzzles.length) {
            setCurrentIndex(nextIdx);
            setFeedback(null);
            puzzleStartRef.current = Date.now();
          } else {
            finalizeSession(mode, puzzles, nextAttempts, { sessionId: sessionIdRef.current });
          }
        }, timing.autoAdvanceOnAnswerMs);
      }
    },
    [
      feedback,
      puzzles,
      currentIndex,
      currentStreak,
      attempts,
      sessionScore,
      mode,
      activeLevelId,
      activeDailyKey,
      activeFriendSeed,
      activeTournamentId,
      activeSeasonalId,
      recycledCount,
      preferences.soundEnabled,
      preferences.hapticsEnabled,
      persistCheckpoint,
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
      analyticsEngine.track('puzzle_started', {
        mode,
        puzzleId: puzzles[nextIndex].id,
      });
      return;
    }

    finalizeSession(mode, puzzles, attempts, {
      sessionId: sessionIdRef.current,
      levelId: activeLevelId,
      dailyKey: mode === 'daily' ? activeDailyKey : undefined,
      friendSeed: activeFriendSeed,
      tournamentId: activeTournamentId,
      seasonalEventId: activeSeasonalId,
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
    activeTournamentId,
    activeSeasonalId,
    preferences.soundEnabled,
    finalizeSession,
  ]);

  const exitToHub = useCallback(
    (tab?: NavTab) => {
      if (screen === 'playing' && !feedback && puzzles[currentIndex]) {
        analyticsEngine.track('puzzle_abandoned', {
          mode,
          puzzleId: puzzles[currentIndex].id,
        });
      }
      clearBlitzTimers();
      soundEngine.playTap(preferences.soundEnabled);
      setFeedback(null);
      if (tab) setActiveTab(tab);
      setScreen('hub');
    },
    [clearBlitzTimers, preferences.soundEnabled, screen, feedback, puzzles, currentIndex, mode]
  );

  const openAdmin = useCallback(() => {
    setSettingsOpen(false);
    setScreen('admin');
  }, []);

  const resetProgress = useCallback(() => {
    const empty = storageRepository.resetProgress();
    progressRef.current = empty;
    setProgress(empty);
    setActiveCheckpoint(null);
    setSelectedWorldId('observation');
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const user = await signInWithGoogleAccount();
    if (user) {
      await migrateGuestHistoryToAccount();
    }
  }, []);

  const signOut = useCallback(async () => {
    await signOutAccount();
  }, []);

  const recordCognitiveReward = useCallback(
    (input: {
      xpEarned: number;
      score: number;
      correctCount: number;
      totalCount: number;
      isDailyActivity?: boolean;
    }) => {
      const next = applyCognitiveReward(progressRef.current, input);
      storageRepository.saveProgress(next);
      progressRef.current = next;
      setProgress(next);
    },
    []
  );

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
    authUser,
    guestId,
    signInWithGoogle,
    signOut,
    recordCognitiveReward,
    activeCheckpoint,
    resumeCheckpoint,
    discardCheckpoint,
    recycledCount,
    mode,
    activeSessionId,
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
    startWeeklyTournament,
    startSeasonalEvent,
    selectOption,
    advancePuzzle,
    exitToHub,
    openAdmin,
    resetProgress,
  };
}
