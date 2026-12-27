import { ArrowRight, Calendar, Check, Clock, Flame, Sparkles, Trophy } from 'lucide-react';
import { getActiveSeasonalEvent } from '../data/seasons';
import {
  getActiveWeeklyTournament,
  getDaysLeftInUtcWeek,
  getLeagueStatus,
  getTimeUntilUtcDailyReset,
  getUtcWeekKey,
} from '../engine/leagueEngine';
import {
  formatDuration,
  getDailyChallengeNumber,
  getRecentDailyKeys,
} from '../engine/puzzleEngine';
import type { PlayerProgress } from '../types/puzzle';

interface DailyScreenProps {
  progress: PlayerProgress;
  dailyKey: string;
  onStartDaily: () => void;
  onStartWeeklyTournament: () => void;
  onStartSeasonalEvent: () => void;
}

export function DailyScreen({
  progress,
  dailyKey,
  onStartDaily,
  onStartWeeklyTournament,
  onStartSeasonalEvent,
}: DailyScreenProps) {
  const dailyNumber = getDailyChallengeNumber(dailyKey);
  const todayRecord = progress.dailyRecords[dailyKey];
  const recentKeys = getRecentDailyKeys(14);
  const resetIn = getTimeUntilUtcDailyReset();

  const weekKey = getUtcWeekKey();
  const daysLeftWeek = getDaysLeftInUtcWeek();
  const weeklyPts = progress.weeklyLeagueKey === weekKey ? progress.weeklyLeaguePoints : 0;
  const league = getLeagueStatus(weeklyPts);
  const tournament = getActiveWeeklyTournament(weekKey);
  const tournamentDone = progress.completedWeeklyKeys.includes(`${weekKey}:${tournament.id}`);

  const seasonal = getActiveSeasonalEvent();
  const seasonalDone = progress.completedSeasonalIds.includes(seasonal.id);

  return (
    <main className="mx-auto w-full max-w-lg space-y-4 px-4 pt-3 pb-24">
      {/* Daily Outlier UTC Hero Card */}
      <section className="outlier-card rounded-3xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase"
                style={{ color: 'var(--accent-primary)' }}
              >
                Daily Outlier · #{dailyNumber}
              </span>
              <span
                className="font-mono-num inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                style={{ backgroundColor: 'var(--bg-surface-subtle)', color: 'var(--ink-secondary)' }}
              >
                <Clock className="h-3 w-3" />
                {resetIn} UTC
              </span>
            </div>
            <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">
              Today’s Five
            </h1>
            <p className="mt-1 text-xs leading-relaxed sm:text-sm" style={{ color: 'var(--ink-secondary)' }}>
              Identical globally on {dailyKey} UTC—one curated puzzle from each core discipline.
            </p>
          </div>
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: todayRecord
                ? 'var(--state-correct-soft)'
                : 'var(--accent-primary-soft)',
              color: todayRecord ? 'var(--state-correct)' : 'var(--accent-primary)',
            }}
          >
            {todayRecord ? <Check className="h-5 w-5 stroke-[2.5]" /> : <Calendar className="h-5 w-5" />}
          </span>
        </div>

        {todayRecord && (
          <div
            className="mt-3.5 grid grid-cols-3 gap-2 rounded-2xl p-3 text-center"
            style={{ backgroundColor: 'var(--bg-stage)' }}
          >
            <div>
              <div className="font-mono-num text-base font-bold">{todayRecord.score}</div>
              <div className="text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                Best Score
              </div>
            </div>
            <div>
              <div className="font-mono-num text-base font-bold">
                {todayRecord.correctCount}/{todayRecord.totalCount}
              </div>
              <div className="text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                Solved
              </div>
            </div>
            <div>
              <div className="font-mono-num text-base font-bold">
                {formatDuration(todayRecord.timeMs)}
              </div>
              <div className="text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                Best Pace
              </div>
            </div>
          </div>
        )}

        <button
          id="play-daily-btn"
          type="button"
          onClick={onStartDaily}
          className="btn-primary-tactile mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-semibold"
        >
          <span>{todayRecord ? 'Replay Today’s Daily' : 'Play Today’s Daily'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>

      {/* Weekly Outlier League & Rotating Championship */}
      <section className="outlier-card rounded-3xl p-5" aria-label="Outlier Weekly League">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className="font-mono-num text-[10px] font-bold tracking-[0.14em] uppercase"
              style={{ color: league.current.color }}
            >
              Outlier League · {weekKey} · {daysLeftWeek}d left
            </span>
            <div className="mt-1 flex items-center gap-2">
              <h2 className="font-display text-2xl font-semibold tracking-tight">
                {league.current.name} League
              </h2>
              <span
                className="font-mono-num rounded-lg px-2 py-0.5 text-xs font-bold"
                style={{ backgroundColor: league.current.softBg, color: league.current.color }}
              >
                {league.weeklyPoints} pts
              </span>
            </div>
          </div>
          <Trophy className="h-6 w-6 shrink-0" style={{ color: league.current.color }} />
        </div>

        <p className="mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
          Quality Points reward accuracy, difficulty stage &amp; consistency—not raw grind.
        </p>

        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              {league.next ? `Next tier: ${league.next.name}` : 'Grandmaster Apex'}
            </span>
            <span className="font-mono-num" style={{ color: 'var(--ink-muted)' }}>
              {league.next ? `${league.pointsToNext} pts to promote` : 'Top Tier'}
            </span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${league.progressPct}%`, backgroundColor: league.current.color }}
            />
          </div>
        </div>

        {/* Active Weekly Championship */}
        <div
          className="mt-4 rounded-2xl border p-3.5"
          style={{ backgroundColor: 'var(--bg-stage)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="font-mono-num text-[10px] font-bold uppercase" style={{ color: 'var(--ink-muted)' }}>
                This Week’s Championship
              </span>
              <div className="text-sm font-bold">{tournament.title}</div>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                {tournament.description}
              </p>
            </div>
            <span
              className="font-mono-num shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold"
              style={{
                backgroundColor: tournamentDone ? 'var(--state-correct-soft)' : 'var(--bg-surface)',
                color: tournamentDone ? 'var(--state-correct)' : 'var(--ink-primary)',
              }}
            >
              {tournamentDone ? 'Cleared' : `+${tournament.bonusLeaguePoints} pts`}
            </span>
          </div>
          <button
            id="play-weekly-tournament-btn"
            type="button"
            onClick={onStartWeeklyTournament}
            className="outlier-tile outlier-tile-interactive mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold"
          >
            <span>{tournamentDone ? 'Replay Championship' : 'Enter Weekly Championship'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Seasonal Live-Ops Event Card */}
      <section
        className="outlier-card rounded-3xl p-4"
        style={{ borderColor: seasonal.accentVar }}
        aria-label="Seasonal Event"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className="font-mono-num inline-flex items-center gap-1 text-[10px] font-bold tracking-[0.12em] uppercase"
              style={{ color: seasonal.accentVar }}
            >
              <Sparkles className="h-3 w-3" />
              {seasonal.themeTag}
            </span>
            <h2 className="font-display mt-0.5 text-xl font-semibold">{seasonal.title}</h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
              {seasonal.description}
            </p>
          </div>
          <span
            className="font-mono-num shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold"
            style={{
              backgroundColor: seasonalDone ? 'var(--state-correct-soft)' : seasonal.softVar,
              color: seasonalDone ? 'var(--state-correct)' : seasonal.accentVar,
            }}
          >
            {seasonalDone ? 'Completed' : `+${seasonal.bonusXp} XP`}
          </span>
        </div>

        <button
          id="play-seasonal-event-btn"
          type="button"
          onClick={onStartSeasonalEvent}
          className="outlier-tile outlier-tile-interactive mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold"
        >
          <span>{seasonalDone ? 'Replay Seasonal Pack' : 'Play Seasonal Showcase (4 Puzzles)'}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </section>

      {/* Streak & 14-Day UTC Calendar History */}
      <section className="outlier-stage rounded-3xl p-4" aria-label="14-day UTC history">
        <div className="mb-3 flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <Flame className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            <span className="font-mono-num text-xs font-bold">
              {progress.currentDailyStreak}d streak · Best {progress.longestDailyStreak}d
            </span>
          </div>
          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            Last 14 UTC days
          </span>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {recentKeys.map((key) => {
            const done = Boolean(progress.dailyRecords[key]);
            const isToday = key === dailyKey;
            const dayNum = Number(key.slice(-2));

            return (
              <div
                key={key}
                title={`${key} UTC${done ? ' · Completed' : ''}`}
                className="font-mono-num flex aspect-square flex-col items-center justify-center rounded-xl text-xs font-bold"
                style={{
                  backgroundColor: done ? 'var(--state-correct)' : 'var(--bg-surface)',
                  color: done ? 'var(--state-correct-ink)' : 'var(--ink-secondary)',
                  border: isToday
                    ? '2px solid var(--accent-primary)'
                    : '1px solid var(--border-subtle)',
                }}
              >
                {dayNum}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
