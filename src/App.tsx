import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  CognitiveSummaryScreen,
  GameIntroScreen,
  GamePauseModal,
} from './components/games/GameIntroAndSummary';
import { SettingsSheet } from './components/SettingsSheet';
import { TopBar } from './components/TopBar';
import {
  deleteAccountDataOnBackend,
  flushAnalyticsEvents,
  submitCognitiveScoreToBackend,
} from './engine/backendClient';
import {
  applyCognitiveSessionOutcome,
  buildDailyWorkoutPlan,
  clearPlatformProfile,
  createEmptyPlatformProfile,
  loadPlatformProfile,
  savePlatformProfile,
} from './engine/workoutEngine';
import { useOutlierGame } from './hooks/useOutlierGame';
import { HomeScreen } from './screens/HomeScreen';
import {
  getGameMeta,
  type CognitivePillarId,
  type CognitiveSessionSummary,
  type PlatformProfile,
  type PlatformTab,
} from './types/platform';

// Lazy-loaded routes & game runtimes to keep initial mobile JS bundle fast
const OnboardingScreen = lazy(() =>
  import('./screens/OnboardingScreen').then((m) => ({ default: m.OnboardingScreen }))
);
const GamesLibraryScreen = lazy(() =>
  import('./screens/GamesLibraryScreen').then((m) => ({ default: m.GamesLibraryScreen }))
);
const CompeteScreen = lazy(() =>
  import('./screens/CompeteScreen').then((m) => ({ default: m.CompeteScreen }))
);
const ProgressScreen = lazy(() =>
  import('./screens/ProgressScreen').then((m) => ({ default: m.ProgressScreen }))
);
const MemoryGameView = lazy(() =>
  import('./components/games/MemoryGameView').then((m) => ({ default: m.MemoryGameView }))
);
const SpeedGameView = lazy(() =>
  import('./components/games/SpeedGameView').then((m) => ({ default: m.SpeedGameView }))
);
const NumericalGameView = lazy(() =>
  import('./components/games/NumericalGameView').then((m) => ({ default: m.NumericalGameView }))
);
const GameplayScreen = lazy(() =>
  import('./screens/GameplayScreen').then((m) => ({ default: m.GameplayScreen }))
);
const CompletionScreen = lazy(() =>
  import('./screens/CompletionScreen').then((m) => ({ default: m.CompletionScreen }))
);
const AdminDashboardScreen = lazy(() =>
  import('./screens/AdminDashboardScreen').then((m) => ({ default: m.AdminDashboardScreen }))
);

type CognitiveFlow =
  | { kind: 'none' }
  | { kind: 'intro'; pillar: CognitivePillarId; isWorkoutModule: boolean }
  | { kind: 'playing'; pillar: 'memory' | 'speed' | 'numerical'; isWorkoutModule: boolean; runKey: number }
  | { kind: 'summary'; summary: CognitiveSessionSummary; workoutCompleted: boolean };

function ScreenFallback() {
  return (
    <div className="flex min-h-[60dvh] w-full items-center justify-center">
      <div
        className="h-7 w-7 animate-spin rounded-full border-2 border-t-transparent"
        style={{ borderColor: 'var(--accent-primary)', borderTopColor: 'transparent' }}
        aria-label="Loading"
      />
    </div>
  );
}

function OutlierShell() {
  const game = useOutlierGame();
  const [tab, setTab] = useState<PlatformTab>('home');
  const [platformProfile, setPlatformProfile] = useState<PlatformProfile>(() =>
    loadPlatformProfile()
  );
  const [cogFlow, setCogFlow] = useState<CognitiveFlow>({ kind: 'none' });
  const [paused, setPaused] = useState(false);
  const [activeVisualLogicPillar, setActiveVisualLogicPillar] = useState<{
    pillar: 'visual' | 'logic';
    isWorkoutModule: boolean;
  } | null>(null);

  useEffect(() => {
    savePlatformProfile(platformProfile);
  }, [platformProfile]);

  // P0-3 Fix: Calibration warm-up seeds initial skill profile & credits starter XP
  const handleCompleteOnboarding = useCallback(
    (interests: CognitivePillarId[], calibrationScore: number) => {
      setPlatformProfile((prev) => {
        const nextSkills = { ...prev.pillarSkills };
        if (calibrationScore > 0) {
          const bonus = calibrationScore >= 100 ? 45 : 20;
          nextSkills.numerical = {
            ...nextSkills.numerical,
            skillScore: nextSkills.numerical.skillScore + bonus,
          };
          nextSkills.speed = {
            ...nextSkills.speed,
            skillScore: nextSkills.speed.skillScore + bonus,
          };
        }
        const next: PlatformProfile = {
          ...prev,
          onboardingCompleted: true,
          selectedInterests: interests,
          pillarSkills: nextSkills,
        };
        next.todayWorkout = buildDailyWorkoutPlan(next);
        return next;
      });

      if (calibrationScore > 0) {
        game.recordCognitiveReward({
          xpEarned: calibrationScore >= 100 ? 50 : 25,
          score: calibrationScore,
          correctCount: calibrationScore >= 100 ? 2 : 1,
          totalCount: 2,
          isDailyActivity: true,
        });
      }

      flushAnalyticsEvents([
        {
          name: 'onboarding_completed',
          props: { interests, calibrationScore },
          timestamp: new Date().toISOString(),
        },
      ]).catch(() => {});

      setTab('home');
    },
    [game]
  );

  const openGameIntro = useCallback((pillar: CognitivePillarId, isWorkoutModule = false) => {
    setPaused(false);
    setCogFlow({ kind: 'intro', pillar, isWorkoutModule });
  }, []);

  const handleStartDailyWorkout = useCallback(() => {
    const plan = buildDailyWorkoutPlan(platformProfile);
    setPlatformProfile((prev) => ({ ...prev, todayWorkout: plan }));
    const nextMod = plan.modules.find((m) => !m.completed) ?? plan.modules[0];
    openGameIntro(nextMod.pillar, true);
  }, [platformProfile, openGameIntro]);

  const launchCognitiveGame = useCallback(
    (pillar: CognitivePillarId, isWorkoutModule: boolean) => {
      setPaused(false);
      if (pillar === 'visual') {
        setActiveVisualLogicPillar({ pillar: 'visual', isWorkoutModule });
        setCogFlow({ kind: 'none' });
        game.startLevel('w1-c1-l1', false);
        return;
      }
      if (pillar === 'logic') {
        setActiveVisualLogicPillar({ pillar: 'logic', isWorkoutModule });
        setCogFlow({ kind: 'none' });
        game.startLevel('w3-c1-l1', false);
        return;
      }
      setCogFlow({
        kind: 'playing',
        pillar,
        isWorkoutModule,
        runKey: Date.now(),
      });
    },
    [game]
  );

  // P0-1 Fix: Every Memory, Speed, and Numerical completion atomically credits global XP, Streak & Leaderboard
  const handleCognitiveGameComplete = useCallback(
    (rawSummary: CognitiveSessionSummary) => {
      setPaused(false);
      const prevBest = platformProfile.pillarSkills[rawSummary.pillar]?.bestScore ?? 0;
      const summary: CognitiveSessionSummary = {
        ...rawSummary,
        isPersonalBest: rawSummary.score > prevBest && rawSummary.score > 0,
      };

      const { nextProfile, workoutJustCompleted } = applyCognitiveSessionOutcome(
        platformProfile,
        summary,
        game.progress.currentDailyStreak + (game.progress.currentDailyStreak === 0 ? 1 : 0)
      );
      setPlatformProfile(nextProfile);

      game.recordCognitiveReward({
        xpEarned: summary.xpEarned + (workoutJustCompleted ? 150 : 0),
        score: summary.score,
        correctCount: summary.correctCount,
        totalCount: summary.totalCount,
        isDailyActivity: true,
      });

      setCogFlow({ kind: 'summary', summary, workoutCompleted: workoutJustCompleted });

      submitCognitiveScoreToBackend({
        sessionId: summary.sessionId,
        pillar: summary.pillar,
        score: summary.score,
        accuracy: summary.accuracy,
        correctCount: summary.correctCount,
        totalCount: summary.totalCount,
        durationMs: summary.durationMs,
        avgReactionMs: summary.avgReactionMs,
        maxSpanReached: summary.maxSpanReached,
        stagePlayed: summary.stagePlayed,
      }).catch(() => {});

      flushAnalyticsEvents([
        {
          name: workoutJustCompleted ? 'daily_workout_completed' : 'game_completed',
          props: {
            pillar: summary.pillar,
            score: summary.score,
            accuracy: summary.accuracy,
            stage: summary.stagePlayed,
          },
          timestamp: summary.completedAt,
        },
      ]).catch(() => {});
    },
    [platformProfile, game]
  );

  // P0-2 Fix: Unify Visual & Logic completions directly into CognitiveSummaryScreen (seamless Daily Workout continuity)
  useEffect(() => {
    if (
      game.screen === 'completion' &&
      game.lastResult &&
      game.lastResult.mode === 'journey' &&
      activeVisualLogicPillar
    ) {
      const res = game.lastResult;
      const { pillar, isWorkoutModule } = activeVisualLogicPillar;
      const alreadyRecorded = platformProfile.recentSessions.some(
        (s) => s.sessionId === res.sessionId
      );
      if (!alreadyRecorded) {
        const meta = getGameMeta(pillar);
        const summary: CognitiveSessionSummary = {
          sessionId: res.sessionId,
          pillar,
          gameTitle: meta.title,
          score: res.totalScore,
          accuracy: res.accuracy,
          correctCount: res.correctCount,
          totalCount: res.totalCount,
          durationMs: res.totalTimeMs,
          xpEarned: res.xpEarned,
          isPersonalBest: res.totalScore > (platformProfile.pillarSkills[pillar]?.bestScore ?? 0),
          stagePlayed: platformProfile.pillarSkills[pillar]?.stage ?? 1,
          completedAt: new Date().toISOString(),
          isWorkoutModule,
        };
        const { nextProfile, workoutJustCompleted } = applyCognitiveSessionOutcome(
          platformProfile,
          summary,
          game.progress.currentDailyStreak
        );
        setPlatformProfile(nextProfile);
        if (workoutJustCompleted) {
          game.recordCognitiveReward({
            xpEarned: 150,
            score: 0,
            correctCount: 0,
            totalCount: 0,
            isDailyActivity: true,
          });
        }
        submitCognitiveScoreToBackend({
          sessionId: summary.sessionId,
          pillar: summary.pillar,
          score: summary.score,
          accuracy: summary.accuracy,
          correctCount: summary.correctCount,
          totalCount: summary.totalCount,
          durationMs: summary.durationMs,
          stagePlayed: summary.stagePlayed,
        }).catch(() => {});

        setActiveVisualLogicPillar(null);
        game.exitToHub('play');
        setCogFlow({ kind: 'summary', summary, workoutCompleted: workoutJustCompleted });
      }
    }
  }, [game, activeVisualLogicPillar, platformProfile]);

  const handleToggleTheme = () => {
    game.updatePreferences({
      theme: game.preferences.theme === 'dark' ? 'light' : 'dark',
    });
  };

  const handleDeleteAccountData = useCallback(async () => {
    await deleteAccountDataOnBackend().catch(() => false);
    if (game.authUser) {
      await game.signOut().catch(() => {});
    }
    game.resetProgress();
    clearPlatformProfile();
    setPlatformProfile(createEmptyPlatformProfile());
    setCogFlow({ kind: 'none' });
    setTab('home');
  }, [game]);

  const handleReplayLast = () => {
    if (!game.lastResult) return;
    if (game.lastResult.mode === 'journey' && game.lastResult.levelId) {
      game.startLevel(game.lastResult.levelId, true);
    } else if (game.lastResult.mode === 'daily') {
      game.startDaily();
    } else if (game.lastResult.mode === 'blitz') {
      game.startBlitz();
    } else if (game.lastResult.mode === 'tournament') {
      game.startWeeklyTournament();
    } else if (game.lastResult.mode === 'seasonal') {
      game.startSeasonalEvent();
    } else if (game.lastResult.mode === 'friend' && game.lastResult.friendSeed) {
      game.startFriendChallenge(game.lastResult.friendSeed);
    } else {
      game.exitToHub('play');
    }
  };

  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.pathname === '/admin'
  );

  if (isAdminRoute) {
    return (
      <div className="min-h-[100dvh] w-full">
        <Suspense fallback={<ScreenFallback />}>
          <AdminDashboardScreen
            authUser={game.authUser}
            onSignInWithGoogle={game.signInWithGoogle}
            onExitAdmin={() => {
              if (typeof window !== 'undefined') {
                window.history.pushState({}, '', '/');
              }
              setIsAdminRoute(false);
            }}
          />
        </Suspense>
      </div>
    );
  }

  if (!platformProfile.onboardingCompleted && game.screen === 'hub' && cogFlow.kind === 'none') {
    return (
      <div className="min-h-[100dvh] w-full">
        <Suspense fallback={<ScreenFallback />}>
          <OnboardingScreen onComplete={handleCompleteOnboarding} />
        </Suspense>
      </div>
    );
  }

  if (cogFlow.kind === 'intro') {
    const workout = buildDailyWorkoutPlan(platformProfile);
    const modIdx = workout.modules.findIndex((m) => m.pillar === cogFlow.pillar);
    const workoutLabel = cogFlow.isWorkoutModule
      ? `Daily Workout · Module ${Math.max(1, modIdx + 1)}/5`
      : undefined;
    return (
      <div className="min-h-[100dvh] w-full">
        <GameIntroScreen
          pillar={cogFlow.pillar}
          skill={platformProfile.pillarSkills[cogFlow.pillar]}
          workoutProgressLabel={workoutLabel}
          onStart={() => launchCognitiveGame(cogFlow.pillar, cogFlow.isWorkoutModule)}
          onBack={() => setCogFlow({ kind: 'none' })}
        />
      </div>
    );
  }

  if (cogFlow.kind === 'playing') {
    const stage = platformProfile.pillarSkills[cogFlow.pillar]?.stage ?? 1;
    return (
      <div className="min-h-[100dvh] w-full">
        <Suspense fallback={<ScreenFallback />}>
          {cogFlow.pillar === 'memory' && (
            <MemoryGameView
              key={cogFlow.runKey}
              stage={stage}
              soundEnabled={game.preferences.soundEnabled}
              hapticsEnabled={game.preferences.hapticsEnabled}
              isWorkoutModule={cogFlow.isWorkoutModule}
              onPauseRequest={() => setPaused(true)}
              onComplete={handleCognitiveGameComplete}
            />
          )}
          {cogFlow.pillar === 'speed' && (
            <SpeedGameView
              key={cogFlow.runKey}
              stage={stage}
              paused={paused}
              soundEnabled={game.preferences.soundEnabled}
              hapticsEnabled={game.preferences.hapticsEnabled}
              isWorkoutModule={cogFlow.isWorkoutModule}
              onPauseRequest={() => setPaused(true)}
              onComplete={handleCognitiveGameComplete}
            />
          )}
          {cogFlow.pillar === 'numerical' && (
            <NumericalGameView
              key={cogFlow.runKey}
              stage={stage}
              soundEnabled={game.preferences.soundEnabled}
              hapticsEnabled={game.preferences.hapticsEnabled}
              isWorkoutModule={cogFlow.isWorkoutModule}
              onPauseRequest={() => setPaused(true)}
              onComplete={handleCognitiveGameComplete}
            />
          )}
        </Suspense>

        <GamePauseModal
          open={paused}
          pillar={cogFlow.pillar}
          soundEnabled={game.preferences.soundEnabled}
          onToggleSound={() =>
            game.updatePreferences({ soundEnabled: !game.preferences.soundEnabled })
          }
          onResume={() => setPaused(false)}
          onQuit={() => {
            setPaused(false);
            setCogFlow({ kind: 'none' });
          }}
        />
      </div>
    );
  }

  if (cogFlow.kind === 'summary') {
    const workout = buildDailyWorkoutPlan(platformProfile);
    const nextMod = cogFlow.summary.isWorkoutModule
      ? workout.modules.find((m) => !m.completed)
      : undefined;

    return (
      <div className="min-h-[100dvh] w-full">
        <CognitiveSummaryScreen
          summary={cogFlow.summary}
          workout={workout}
          streakDays={game.progress.currentDailyStreak}
          nextWorkoutModuleTitle={nextMod ? getGameMeta(nextMod.pillar).title : undefined}
          workoutCompleted={cogFlow.workoutCompleted}
          onContinueNext={nextMod ? () => openGameIntro(nextMod.pillar, true) : undefined}
          onReplay={() =>
            launchCognitiveGame(cogFlow.summary.pillar, Boolean(cogFlow.summary.isWorkoutModule))
          }
          onDone={() => {
            setCogFlow({ kind: 'none' });
            setTab('home');
          }}
        />
      </div>
    );
  }

  const todayWorkout = buildDailyWorkoutPlan(platformProfile);
  const hasPendingWorkout = !todayWorkout.modules.every((m) => m.completed);

  return (
    <div className="min-h-[100dvh] w-full">
      {game.screen !== 'playing' && (
        <TopBar
          preferences={game.preferences}
          progress={game.progress}
          onToggleTheme={handleToggleTheme}
          onOpenSettings={() => game.setSettingsOpen(true)}
          onLogoClick={() => {
            game.exitToHub('play');
            setTab('home');
          }}
        />
      )}

      {game.screen === 'hub' && (
        <>
          <Suspense fallback={<ScreenFallback />}>
            {tab === 'home' && (
              <HomeScreen
                progress={game.progress}
                platformProfile={platformProfile}
                isDailyChallengeDone={game.isDailyCompletedToday}
                onStartDailyWorkout={handleStartDailyWorkout}
                onOpenGame={(pillar) => openGameIntro(pillar, false)}
                onStartDailyGlobal={game.startDaily}
                onOpenGamesTab={() => setTab('games')}
              />
            )}

            {tab === 'games' && (
              <GamesLibraryScreen
                platformProfile={platformProfile}
                onSelectGame={(pillar) => openGameIntro(pillar, false)}
              />
            )}

            {tab === 'compete' && (
              <CompeteScreen
                progress={game.progress}
                onStartWeeklyTournament={game.startWeeklyTournament}
                onStartBlitz={game.startBlitz}
                onStartFriendChallenge={game.startFriendChallenge}
              />
            )}

            {tab === 'progress' && (
              <ProgressScreen
                progress={game.progress}
                platformProfile={platformProfile}
                authUser={game.authUser}
                guestId={game.guestId}
                onSignInWithGoogle={game.signInWithGoogle}
                onSignOut={game.signOut}
                onDeleteAccountData={handleDeleteAccountData}
              />
            )}
          </Suspense>

          <BottomNav
            activeTab={tab}
            hasPendingWorkout={hasPendingWorkout}
            onSelectTab={setTab}
          />
        </>
      )}

      {game.screen === 'playing' && game.currentPuzzle && (
        <Suspense fallback={<ScreenFallback />}>
          <GameplayScreen
            mode={game.mode}
            levelId={game.activeLevelId}
            friendSeed={game.activeFriendSeed}
            referralCode={game.progress.playerReferralCode}
            recycledCount={game.recycledCount}
            puzzles={game.puzzles}
            currentPuzzle={game.currentPuzzle}
            currentIndex={game.currentIndex}
            attempts={game.attempts}
            sessionScore={game.sessionScore}
            currentStreak={game.currentStreak}
            blitzSecondsLeft={game.blitzSecondsLeft}
            feedback={game.feedback}
            reduceMotion={game.preferences.reduceMotion}
            onSelectOption={game.selectOption}
            onAdvance={game.advancePuzzle}
            onExit={() => {
              setActiveVisualLogicPillar(null);
              game.exitToHub();
            }}
            onOpenSettings={() => game.setSettingsOpen(true)}
          />
        </Suspense>
      )}

      {game.screen === 'completion' && game.lastResult && !activeVisualLogicPillar && (
        <Suspense fallback={<ScreenFallback />}>
          <CompletionScreen
            result={game.lastResult}
            progress={game.progress}
            reduceMotion={game.preferences.reduceMotion}
            onNextLevel={(id) => game.startLevel(id, false)}
            onReplay={handleReplayLast}
            onBackToMap={() => {
              game.exitToHub('play');
              setTab('home');
            }}
          />
        </Suspense>
      )}

      <SettingsSheet
        open={game.settingsOpen}
        preferences={game.preferences}
        onUpdatePreferences={game.updatePreferences}
        onResetProgress={() => {
          game.resetProgress();
          clearPlatformProfile();
          setPlatformProfile(createEmptyPlatformProfile());
        }}
        onClose={() => game.setSettingsOpen(false)}
      />
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <OutlierShell />
    </ErrorBoundary>
  );
}

export default App;
