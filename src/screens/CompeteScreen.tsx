import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Flame,
  Link2,
  Play,
  Timer,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { analyticsEngine } from '../engine/analyticsEngine';
import {
  fetchWeeklyLeaderboard,
  type WeeklyLeaderboardResponse,
} from '../engine/backendClient';
import {
  LEAGUE_TIERS,
  getActiveWeeklyTournament,
  getDaysLeftInUtcWeek,
  getLeagueStatus,
  getUtcWeekKey,
} from '../engine/leagueEngine';
import { generateFriendSeed } from '../engine/puzzleEngine';
import type { PlayerProgress } from '../types/puzzle';

interface CompeteScreenProps {
  progress: PlayerProgress;
  onStartWeeklyTournament: () => void;
  onStartBlitz: () => void;
  onStartFriendChallenge: (seed: string) => void;
}

/**
 * Unified Competitive Arena merging Verified Weekly Leaderboards,
 * Weekly Championships, 60-Second Blitz Arcade, and Friend Challenge Deep Links.
 */
export function CompeteScreen({
  progress,
  onStartWeeklyTournament,
  onStartBlitz,
  onStartFriendChallenge,
}: CompeteScreenProps) {
  const [subTab, setSubTab] = useState<'leagues' | 'blitz'>('leagues');
  const [friendSeed, setFriendSeed] = useState<string>(() => generateFriendSeed());
  const [copiedLink, setCopiedLink] = useState(false);
  const [leaderboard, setLeaderboard] = useState<WeeklyLeaderboardResponse | null>(null);
  const [lbLoading, setLbLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchWeeklyLeaderboard()
      .then((data) => {
        if (active) {
          setLeaderboard(data);
          setLbLoading(false);
        }
      })
      .catch(() => {
        if (active) setLbLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const weekKey = getUtcWeekKey();
  const daysLeft = getDaysLeftInUtcWeek();
  const weeklyPts = progress.weeklyLeagueKey === weekKey ? progress.weeklyLeaguePoints : 0;
  const league = getLeagueStatus(weeklyPts);
  const tournament = getActiveWeeklyTournament(weekKey);
  const tournamentDone = progress.completedWeeklyKeys.includes(`${weekKey}:${tournament.id}`);

  const handleCopyFriendLink = async () => {
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    const ref = progress.playerReferralCode || 'OUTLIER';
    const url = `${base}/?challenge=${friendSeed}&ref=${ref}`;
    analyticsEngine.track('share_clicked', { kind: 'friend_challenge', seed: friendSeed });
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Ignore
    }
  };

  return (
    <main className="mx-auto w-full max-w-lg space-y-5 px-4 pt-3 pb-24">
      {/* Crisp 2-Segment Arena Switcher */}
      <div
        role="tablist"
        aria-label="Competitive modes"
        className="grid grid-cols-2 rounded-2xl p-1"
        style={{ backgroundColor: 'var(--bg-stage)' }}
      >
        <button
          id="compete-tab-leagues"
          type="button"
          role="tab"
          aria-selected={subTab === 'leagues'}
          onClick={() => setSubTab('leagues')}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors"
          style={{
            backgroundColor: subTab === 'leagues' ? 'var(--bg-surface)' : 'transparent',
            color: subTab === 'leagues' ? 'var(--ink-primary)' : 'var(--ink-secondary)',
            boxShadow: subTab === 'leagues' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
          }}
        >
          <Trophy className="h-3.5 w-3.5" />
          <span>Leagues &amp; Weekly</span>
        </button>

        <button
          id="compete-tab-blitz"
          type="button"
          role="tab"
          aria-selected={subTab === 'blitz'}
          onClick={() => setSubTab('blitz')}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors"
          style={{
            backgroundColor: subTab === 'blitz' ? 'var(--bg-surface)' : 'transparent',
            color: subTab === 'blitz' ? 'var(--ink-primary)' : 'var(--ink-secondary)',
            boxShadow: subTab === 'blitz' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
          }}
        >
          <Zap className="h-3.5 w-3.5" />
          <span>Blitz &amp; Friends</span>
        </button>
      </div>

      {subTab === 'leagues' ? (
        <>
          {/* Primary Focus: Weekly Championship + League Standing */}
          <section className="outlier-card rounded-3xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span
                  className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase"
                  style={{ color: league.current.color }}
                >
                  {weekKey} · {daysLeft}d left in week
                </span>
                <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">
                  {league.current.name} League
                </h1>
                <p className="mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  Quality Points reward accuracy, stage difficulty &amp; consistency—never raw grind.
                </p>
              </div>
              <span
                className="font-mono-num shrink-0 rounded-xl px-3 py-1.5 text-sm font-bold"
                style={{ backgroundColor: league.current.softBg, color: league.current.color }}
              >
                {league.weeklyPoints} pts
              </span>
            </div>

            <div className="mt-4">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold">
                  {league.next ? `Promotion: ${league.next.name}` : 'Grandmaster Apex'}
                </span>
                <span className="font-mono-num text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {league.next ? `${league.pointsToNext} pts needed` : 'Max Tier'}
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

            {/* Active Weekly Championship CTA */}
            <div
              className="mt-5 rounded-2xl p-4"
              style={{ backgroundColor: 'var(--bg-stage)' }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="font-mono-num text-[10px] font-bold uppercase"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Weekly Championship
                  </span>
                  <div className="font-display text-lg font-semibold">{tournament.title}</div>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    {tournament.description}
                  </p>
                </div>
                <span
                  className="font-mono-num shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold"
                  style={{
                    backgroundColor: tournamentDone
                      ? 'var(--state-correct-soft)'
                      : 'var(--bg-surface)',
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
                className="btn-primary-tactile mt-3.5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold"
              >
                <span>{tournamentDone ? 'Replay Championship' : 'Enter Weekly Championship'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>

          {/* Live Verified Weekly Leaderboard */}
          <section aria-label="Verified Weekly Leaderboard" className="px-1">
            <div className="mb-2.5 flex items-center justify-between">
              <h2
                className="text-[11px] font-bold tracking-[0.12em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                Verified Weekly Standings
              </h2>
              <span className="font-mono-num text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {leaderboard
                  ? `${leaderboard.totalParticipants} active · ${leaderboard.weekKey}`
                  : lbLoading
                    ? 'Loading…'
                    : 'Offline'}
              </span>
            </div>

            <div
              className="divide-y overflow-hidden rounded-2xl border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              {lbLoading ? (
                <div className="px-4 py-5 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Loading verified standings…
                </div>
              ) : !leaderboard || leaderboard.entries.length === 0 ? (
                <div className="px-4 py-5 text-center text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  Complete any cognitive game to post the first verified score this week.
                </div>
              ) : (
                leaderboard.entries.slice(0, 10).map((entry) => (
                  <div
                    key={`${entry.rank}-${entry.handle}`}
                    className="flex items-center justify-between px-4 py-2.5"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: entry.isCurrentUser ? 'var(--accent-primary-soft)' : 'transparent',
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="font-mono-num w-6 text-xs font-bold"
                        style={{
                          color: entry.rank <= 3 ? 'var(--star-gold)' : 'var(--ink-muted)',
                        }}
                      >
                        #{entry.rank}
                      </span>
                      <div>
                        <span className="text-xs font-bold">{entry.handle}</span>
                        {entry.isCurrentUser && (
                          <span
                            className="ml-1.5 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase text-white"
                            style={{ backgroundColor: 'var(--accent-primary)' }}
                          >
                            You
                          </span>
                        )}
                        <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                          {entry.sessions} {entry.sessions === 1 ? 'session' : 'sessions'}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-num text-xs font-bold">
                      {entry.totalScore} pts
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* 7-Tier Outlier League Ladder */}
          <section aria-label="7-Tier League Ladder" className="px-1">
            <div className="mb-2.5 flex items-center justify-between">
              <h2
                className="text-[11px] font-bold tracking-[0.12em] uppercase"
                style={{ color: 'var(--ink-muted)' }}
              >
                7-Tier League Ladder
              </h2>
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                Quality-weighted weekly tiers
              </span>
            </div>

            <div
              className="divide-y overflow-hidden rounded-2xl border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              {LEAGUE_TIERS.map((tier) => {
                const isCurrent = tier.id === league.current.id;
                const reached = weeklyPts >= tier.minWeeklyPoints;
                return (
                  <div
                    key={tier.id}
                    className="flex items-center justify-between px-4 py-2.5"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: isCurrent ? tier.softBg : 'transparent',
                    }}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: tier.color, opacity: reached ? 1 : 0.35 }}
                      />
                      <span className="text-xs font-bold">{tier.name}</span>
                      {isCurrent && (
                        <span
                          className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase text-white"
                          style={{ backgroundColor: tier.color }}
                        >
                          You
                        </span>
                      )}
                    </div>
                    <span className="font-mono-num text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {tier.minWeeklyPoints}+ pts
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      ) : (
        <>
          {/* 60-Second Blitz Arcade */}
          <section className="outlier-card rounded-3xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span
                  className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase"
                  style={{ color: 'var(--world-patterns)' }}
                >
                  Timed Arcade · 60 Seconds
                </span>
                <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">
                  Blitz Mode
                </h1>
                <p className="mt-1 text-xs leading-relaxed sm:text-sm" style={{ color: 'var(--ink-secondary)' }}>
                  Rapid-fire puzzles with progressive difficulty and instant auto-advance.
                </p>
              </div>
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                style={{
                  backgroundColor: 'var(--world-patterns-soft)',
                  color: 'var(--world-patterns)',
                }}
              >
                <Zap className="h-5 w-5 fill-current" />
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--bg-stage)' }}>
                <div className="font-mono-num text-lg font-bold">
                  {progress.blitzBestScore > 0 ? progress.blitzBestScore : '—'}
                </div>
                <div className="text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                  Best Score
                </div>
              </div>
              <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--bg-stage)' }}>
                <div className="font-mono-num text-lg font-bold">
                  {progress.blitzBestSolved > 0 ? progress.blitzBestSolved : '—'}
                </div>
                <div className="text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                  Most Solved
                </div>
              </div>
              <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--bg-stage)' }}>
                <div className="font-mono-num flex items-center justify-center gap-1 text-lg font-bold">
                  <Timer className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                  60s
                </div>
                <div className="text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                  Countdown
                </div>
              </div>
            </div>

            <button
              id="start-blitz-btn"
              type="button"
              onClick={onStartBlitz}
              className="btn-primary-tactile mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-semibold"
            >
              <Zap className="h-4 w-4 fill-current" />
              <span>Start 60-Second Blitz</span>
            </button>
          </section>

          {/* Challenge a Friend (Deep Link) */}
          <section className="outlier-stage rounded-3xl p-4" aria-label="Friend Challenge">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <Users className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                <div>
                  <h2 className="text-sm font-bold tracking-tight">Challenge a Friend</h2>
                  <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    Send a deep link to play the exact same 5-puzzle duel—no account required.
                  </p>
                </div>
              </div>
              <span
                className="font-mono-num shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-bold"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--accent-primary)' }}
              >
                {friendSeed}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                id="copy-friend-link-btn"
                type="button"
                onClick={handleCopyFriendLink}
                className="outlier-tile outlier-tile-interactive inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5" style={{ color: 'var(--state-correct)' }} />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" />
                    <span>Copy Deep Link</span>
                  </>
                )}
              </button>

              <button
                id="play-friend-seed-btn"
                type="button"
                onClick={() => onStartFriendChallenge(friendSeed)}
                className="outlier-tile outlier-tile-interactive inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold"
                style={{ color: 'var(--accent-primary)' }}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Play This Set</span>
              </button>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              <span className="inline-flex items-center gap-1">
                <Flame className="h-3 w-3" />
                Referral: {progress.playerReferralCode}
              </span>
              <button
                type="button"
                onClick={() => setFriendSeed(generateFriendSeed())}
                className="cursor-pointer font-semibold underline"
              >
                New code
              </button>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
