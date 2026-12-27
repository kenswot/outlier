import { SettingsSheet } from './components/SettingsSheet';
import { TopBar } from './components/TopBar';
import { useOutlierGame } from './hooks/useOutlierGame';
import { GameplayScreen } from './screens/GameplayScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ResultsScreen } from './screens/ResultsScreen';

export function App() {
  const game = useOutlierGame();

  const handleToggleTheme = () => {
    game.updatePreferences({
      theme: game.preferences.theme === 'dark' ? 'light' : 'dark',
    });
  };

  return (
    <div className="min-h-[100dvh] w-full">
      {game.screen !== 'playing' && (
        <TopBar
          preferences={game.preferences}
          dailyStreak={game.progress.currentDailyStreak}
          onToggleTheme={handleToggleTheme}
          onOpenSettings={() => game.setSettingsOpen(true)}
          onLogoClick={game.goHome}
        />
      )}

      {game.screen === 'home' && (
        <HomeScreen
          progress={game.progress}
          preferences={game.preferences}
          dailyKey={game.dailyKey}
          isDailyCompletedToday={game.isDailyCompletedToday}
          onStartMode={game.startSession}
        />
      )}

      {game.screen === 'playing' && game.currentPuzzle && (
        <GameplayScreen
          mode={game.mode}
          puzzles={game.puzzles}
          currentPuzzle={game.currentPuzzle}
          currentIndex={game.currentIndex}
          attempts={game.attempts}
          sessionScore={game.sessionScore}
          currentStreak={game.currentStreak}
          feedback={game.feedback}
          reduceMotion={game.preferences.reduceMotion}
          onSelectOption={game.selectOption}
          onAdvance={game.advancePuzzle}
          onExit={game.goHome}
          onOpenSettings={() => game.setSettingsOpen(true)}
        />
      )}

      {game.screen === 'results' && game.lastResult && (
        <ResultsScreen
          result={game.lastResult}
          reduceMotion={game.preferences.reduceMotion}
          onReplay={game.startSession}
          onGoHome={game.goHome}
        />
      )}

      <SettingsSheet
        open={game.settingsOpen}
        preferences={game.preferences}
        onUpdatePreferences={game.updatePreferences}
        onResetProgress={game.resetProgress}
        onClose={() => game.setSettingsOpen(false)}
      />
    </div>
  );
}

export default App;
