import { BottomNav } from './components/BottomNav';
import { SettingsSheet } from './components/SettingsSheet';
import { TopBar } from './components/TopBar';
import { useOutlierGame } from './hooks/useOutlierGame';
import { AdminScreen } from './screens/AdminScreen';
import { BlitzScreen } from './screens/BlitzScreen';
import { CompletionScreen } from './screens/CompletionScreen';
import { DailyScreen } from './screens/DailyScreen';
import { GameplayScreen } from './screens/GameplayScreen';
import { JourneyMapScreen } from './screens/JourneyMapScreen';
import { MasteryScreen } from './screens/MasteryScreen';

export function App() {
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
      game.exitToHub('journey');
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
          onLogoClick={() => game.exitToHub('journey')}
        />
      )}

      {game.screen === 'hub' && (
        <>
          {game.activeTab === 'journey' && (
            <JourneyMapScreen
              progress={game.progress}
              preferences={game.preferences}
              selectedWorldId={game.selectedWorldId}
              onSelectWorld={game.setSelectedWorldId}
              onStartLevel={(id) => game.startLevel(id, false)}
            />
          )}

          {game.activeTab === 'daily' && (
            <DailyScreen
              progress={game.progress}
              dailyKey={game.dailyKey}
              onStartDaily={game.startDaily}
              onStartWeeklyTournament={game.startWeeklyTournament}
              onStartSeasonalEvent={game.startSeasonalEvent}
            />
          )}

          {game.activeTab === 'blitz' && (
            <BlitzScreen progress={game.progress} onStartBlitz={game.startBlitz} />
          )}

          {game.activeTab === 'mastery' && (
            <MasteryScreen
              progress={game.progress}
              onStartFriendChallenge={game.startFriendChallenge}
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
          onBackToMap={() => game.exitToHub('journey')}
        />
      )}

      {game.screen === 'admin' && <AdminScreen onBack={() => game.exitToHub('journey')} />}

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

export default App;
