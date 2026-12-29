import { BottomNav } from './components/BottomNav';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SettingsSheet } from './components/SettingsSheet';
import { TopBar } from './components/TopBar';
import { useOutlierGame } from './hooks/useOutlierGame';
import { AdminScreen } from './screens/AdminScreen';
import { CompeteScreen } from './screens/CompeteScreen';
import { CompletionScreen } from './screens/CompletionScreen';
import { DailyScreen } from './screens/DailyScreen';
import { GameplayScreen } from './screens/GameplayScreen';
import { JourneyMapScreen } from './screens/JourneyMapScreen';
import { MasteryScreen } from './screens/MasteryScreen';

function OutlierShell() {
  const game = useOutlierGame();

  const handleToggleTheme = () => {
    game.updatePreferences({
      theme: game.preferences.theme === 'dark' ? 'light' : 'dark',
    });
  };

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

  return (
    <div className="min-h-[100dvh] w-full">
      {game.screen !== 'playing' && (
        <TopBar
          preferences={game.preferences}
          progress={game.progress}
          onToggleTheme={handleToggleTheme}
          onOpenSettings={() => game.setSettingsOpen(true)}
          onLogoClick={() => game.exitToHub('play')}
        />
      )}

      {game.screen === 'hub' && (
        <>
          {game.activeTab === 'play' && (
            <JourneyMapScreen
              progress={game.progress}
              preferences={game.preferences}
              selectedWorldId={game.selectedWorldId}
              activeCheckpoint={game.activeCheckpoint}
              onSelectWorld={game.setSelectedWorldId}
              onStartLevel={(id) => game.startLevel(id, false)}
              onResumeCheckpoint={game.resumeCheckpoint}
              onDiscardCheckpoint={game.discardCheckpoint}
              onStartSeasonalEvent={game.startSeasonalEvent}
            />
          )}

          {game.activeTab === 'daily' && (
            <DailyScreen
              progress={game.progress}
              dailyKey={game.dailyKey}
              onStartDaily={game.startDaily}
            />
          )}

          {game.activeTab === 'compete' && (
            <CompeteScreen
              progress={game.progress}
              onStartWeeklyTournament={game.startWeeklyTournament}
              onStartBlitz={game.startBlitz}
              onStartFriendChallenge={game.startFriendChallenge}
            />
          )}

          {game.activeTab === 'profile' && (
            <MasteryScreen
              progress={game.progress}
              authUser={game.authUser}
              guestId={game.guestId}
              onSignInWithGoogle={game.signInWithGoogle}
              onSignOut={game.signOut}
            />
          )}

          <BottomNav
            activeTab={game.activeTab}
            hasPendingDaily={!game.isDailyCompletedToday}
            onSelectTab={game.setActiveTab}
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
          onBackToMap={() => game.exitToHub('play')}
        />
      )}

      {game.screen === 'admin' && <AdminScreen onBack={() => game.exitToHub('play')} />}

      <SettingsSheet
        open={game.settingsOpen}
        preferences={game.preferences}
        onUpdatePreferences={game.updatePreferences}
        onResetProgress={game.resetProgress}
        onOpenAdmin={game.openAdmin}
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
