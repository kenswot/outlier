import { useCallback, useEffect, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  CognitiveSummaryScreen,
  GameIntroScreen,
  GamePauseModal,
} from './components/games/GameIntroAndSummary';
import { MemoryGameView } from './components/games/MemoryGameView';
import { NumericalGameView } from './components/games/NumericalGameView';
import { SpeedGameView } from './components/games/SpeedGameView';
import { SettingsSheet } from './components/SettingsSheet';
import { TopBar } from './components/TopBar';
import {
  deleteAccountDataOnBackend,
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
import { CompeteScreen } from './screens/CompeteScreen';
import { CompletionScreen } from './screens/CompletionScreen';
import { GamesLibraryScreen } from './screens/GamesLibraryScreen';
import { GameplayScreen } from './screens/GameplayScreen';
import { HomeScreen } from './screens/HomeScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import {
  getGameMeta,
  type CognitivePillarId,
  type CognitiveSessionSummary,
  type PlatformProfile,
  type PlatformTab,
} from './types/platform';

type CognitiveFlow =
  | { kind: 'none' }
  | { kind: 'intro'; pillar: CognitivePillarId; isWorkoutModule: boolean }
  | { kind: 'playing'; pillar: 'memory' | 'speed' | 'numerical'; isWorkoutModule: boolean; runKey: number }
  | { kind: 'summary'; summary: CognitiveSessionSummary; workoutCompleted: boolean };

function OutlierShell() {
  const game = useOutlierGame();
  const [tab, setTab] = useState<PlatformTab>('home');
  const [platformProfile, setPlatformProfile] = useState<PlatformProfile>(() =>
    loadPlatformProfile()
  );
  const [cogFlow, setCogFlow] = useState<CognitiveFlow>({ kind: 'none' });
  const [paused, setPaused] = useState(false);
  const [activeVisualLogicWorkoutPillar, setActiveVisualLogicWorkoutPillar] =
    useState<CognitivePillarId | null>(null);

  // Sync platform profile persistence
  useEffect(() => {
    savePlatformProfile(platformProfile);
  }, [platformProfile]);

  const handleCompleteOnboarding = useCallback(
    (interests: CognitivePillarId[], calibrationScore: number) => {
      setPlatformProfile((prev) => {
        const next: PlatformProfile = {
          ...prev,
          onboardingCompleted: true,
          selectedInterests: interests,
        };
        next.todayWorkout = buildDailyWorkoutPlan(next);
        return next;
      });
      if (calibrationScore > 0) {
        // Keep seamless entry into Home
      }
      setTab('home');
    },
    []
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
        setActiveVisualLogicWorkoutPillar(isWorkoutModule ? 'visual' : null);
        setCogFlow({ kind: 'none' });
        game.startLevel('w1-c1-l1', false);
        return;
      }
      if (pillar === 'logic') {
        setActiveVisualLogicWorkoutPillar(isWorkoutModule ? 'logic' : null);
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
        game.progress.currentDailyStreak
      );
      setPlatformProfile(nextProfile);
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
    },
    [platformProfile, game.progress.currentDailyStreak]
  );

  // When Visual or Logic puzzle session finishes, also update the 5-pillar Cognitive Profile
  useEffect(() => {
    if (game.screen === 'completion' && game.lastResult && game.lastResult.mode === 'journey') {
      const res = game.lastResult;
      const pillar: CognitivePillarId =
        activeVisualLogicWorkoutPillar ??
        (res.levelId?.startsWith('w1') ? 'visual' : 'logic');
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
          isWorkoutModule: Boolean(activeVisualLogicWorkoutPillar),
        };
        const { nextProfile } = applyCognitiveSessionOutcome(
          platformProfile,
          summary,
          game.progress.currentDailyStreak
        );
        setPlatformProfile(nextProfile);
        setActiveVisualLogicWorkoutPillar(null);
      }
    }
  }, [game.screen, game.lastResult, activeVisualLogicWorkoutPillar, platformProfile, game.progress.currentDailyStreak]);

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

  // Show zero-friction Onboarding for brand-new players
  if (!platformProfile.onboardingCompleted && game.screen === 'hub' && cogFlow.kind === 'none') {
    return (
      <div className="min-h-[100dvh] w-full">
        <OnboardingScreen onComplete={handleCompleteOnboarding} />
      </div>
    );
  }

  // Dedicated Cognitive Game Flow (Intro / Playing / Summary)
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
          nextWorkoutModuleTitle={nextMod ? getGameMeta(nextMod.pillar).title : undefined}
          workoutCompleted={cogFlow.workoutCompleted}
          onContinueNext={
            nextMod ? () => openGameIntro(nextMod.pillar, true) : undefined
          }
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

          <BottomNav
            activeTab={tab}
            hasPendingWorkout={hasPendingWorkout}
            onSelectTab={setTab}
          />
        </>
      )}

      {game.screen === 'playing' && game.currentPuzzle && (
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
          onExit={() => game.exitToHub()}
          onOpenSettings={() => game.setSettingsOpen(true)}
        />
      )}

      {game.screen === 'completion' && game.lastResult && (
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
      )}

      {/* Admin button intentionally omitted from consumer Settings for security */}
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
