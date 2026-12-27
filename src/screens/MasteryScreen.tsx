import { useState } from 'react';
import {
  Award,
  Brain,
  Check,
  Compass,
  Crown,
  Eye,
  Flame,
  Hash,
  Link2,
  Play,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENTS, getPlayerRank } from '../data/achievements';
import { LEVELS } from '../data/worlds';
import { getTotalStars } from '../engine/progressionEngine';
import { generateFriendSeed } from '../engine/puzzleEngine';
import type { AchievementDefinition, PlayerProgress, PuzzleFamily } from '../types/puzzle';

interface MasteryScreenProps {
  progress: PlayerProgress;
  onStartFriendChallenge: (seed: string) => void;
}

const ACHIEVEMENT_ICONS: Record<AchievementDefinition['iconName'], typeof Award> = {
  sparkles: Sparkles,
  eye: Eye,
  hash: Hash,
  brain: Brain,
  award: Award,
  flame: Flame,
  zap: Zap,
  compass: Compass,
  crown: Crown,
};

const FAMILY_LABELS: Array<{ family: PuzzleFamily; label: string; colorVar: string }> = [
  { family: 'SEE', label: 'Observation', colorVar: 'var(--world-observation)' },
  { family: 'THINK', label: 'Connections', colorVar: 'var(--world-connections)' },
  { family: 'LOGIC', label: 'Logic', colorVar: 'var(--world-logic)' },
  { family: 'CRACK', label: 'Patterns', colorVar: 'var(--world-patterns)' },
  { family: 'TWIST', label: 'Deception', colorVar: 'var(--world-deception)' },
];

export function MasteryScreen({ progress, onStartFriendChallenge }: MasteryScreenProps) {
  const [friendSeed, setFriendSeed] = useState<string>(() => generateFriendSeed());
  const [copiedLink, setCopiedLink] = useState(false);

  const rank = getPlayerRank(progress.xp);
  const totalStars = getTotalStars(progress);
  const maxStars = LEVELS.length * 3;
  const accuracy =
    progress.totalPuzzlesPlayed > 0
      ? Math.round((progress.totalPuzzlesSolved / progress.totalPuzzlesPlayed) * 100)
      : null;

  const handleCopyFriendLink = async () => {
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    const url = `${base}/?challenge=${friendSeed}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <main className="mx-auto w-full max-w-lg space-y-5 px-4 pt-3 pb-24">
      {/* Player Rank & XP Card */}
      <section className="outlier-card rounded-3xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase"
              style={{ color: 'var(--accent-primary)' }}
            >
              Rank Level {rank.level}
            </span>
            <h1 className="font-display mt-0.5 text-3xl font-semibold tracking-tight">
              {rank.title}
            </h1>
          </div>
          <div className="text-right">
            <div className="font-mono-num text-xl font-bold">{progress.xp} XP</div>
            <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {rank.nextLevelXp ? `${rank.nextLevelXp - progress.xp} XP to Lv.${rank.level + 1}` : 'Max Rank'}
            </div>
          </div>
        </div>

        <div
          className="mt-3.5 h-2 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${rank.progressPct}%`, backgroundColor: 'var(--accent-primary)' }}
          />
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 pt-3 text-center" style={{ borderTop: '1px solid var(--border-subtle)' }}>
          <div>
            <div className="font-mono-num flex items-center justify-center gap-1 text-lg font-bold">
              <Star className="h-4 w-4 fill-current" style={{ color: 'var(--star-gold)' }} />
              {totalStars}
              <span className="text-xs font-normal" style={{ color: 'var(--ink-muted)' }}>
                /{maxStars}
              </span>
            </div>
            <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
              Total Stars
            </div>
          </div>
          <div>
            <div className="font-mono-num text-lg font-bold">
              {accuracy !== null ? `${accuracy}%` : '—'}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
              Accuracy
            </div>
          </div>
          <div>
            <div className="font-mono-num text-lg font-bold">{progress.totalPuzzlesSolved}</div>
            <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
              Solved
            </div>
          </div>
        </div>
      </section>

      {/* Friend Challenge Link Generator (Deterministic Seed) */}
      <section className="outlier-stage rounded-3xl p-4" aria-label="Friend Challenge">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold tracking-tight">Friend Challenge Link</h2>
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              Share a seed code so a friend plays the exact same 5-puzzle set.
            </p>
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
                <span>Copy Link</span>
              </>
            )}
          </button>

          <button
            id="play-friend-seed-btn"
            type="button"
            onClick={() => onStartFriendChallenge(friendSeed)}
            className="btn-primary-tactile inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Play Set</span>
          </button>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[11px]" style={{ color: 'var(--ink-muted)' }}>
          <span>Local seed link · Online leaderboards planned</span>
          <button
            type="button"
            onClick={() => setFriendSeed(generateFriendSeed())}
            className="cursor-pointer font-semibold underline"
          >
            New code
          </button>
        </div>
      </section>

      {/* Achievements */}
      <section aria-label="Achievements">
        <div className="mb-2.5 flex items-center justify-between px-1">
          <h2
            className="text-[11px] font-bold tracking-[0.12em] uppercase"
            style={{ color: 'var(--ink-muted)' }}
          >
            Achievements
          </h2>
          <span className="font-mono-num text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
            {progress.unlockedAchievements.length}/{ACHIEVEMENTS.length}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = progress.unlockedAchievements.includes(ach.id);
            const Icon = ACHIEVEMENT_ICONS[ach.iconName];

            return (
              <div
                key={ach.id}
                className="flex items-start gap-3 rounded-2xl border p-3.5"
                style={{
                  backgroundColor: unlocked ? 'var(--bg-surface)' : 'var(--bg-stage)',
                  borderColor: unlocked ? 'var(--state-correct-border)' : 'var(--border-subtle)',
                  opacity: unlocked ? 1 : 0.72,
                }}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: unlocked
                      ? 'var(--state-correct-soft)'
                      : 'var(--bg-surface-subtle)',
                    color: unlocked ? 'var(--state-correct)' : 'var(--ink-muted)',
                  }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold">{ach.title}</span>
                    <span
                      className="font-mono-num text-[10px] font-semibold"
                      style={{ color: unlocked ? 'var(--state-correct)' : 'var(--ink-muted)' }}
                    >
                      +{ach.xpBonus} XP
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug" style={{ color: 'var(--ink-secondary)' }}>
                    {ach.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Family Performance Breakdown */}
      <section className="outlier-card rounded-3xl p-4" aria-label="Performance by discipline">
        <h2
          className="mb-3 text-[11px] font-bold tracking-[0.12em] uppercase"
          style={{ color: 'var(--ink-muted)' }}
        >
          Discipline Accuracy
        </h2>
        <div className="space-y-2.5">
          {FAMILY_LABELS.map(({ family, label, colorVar }) => {
            const stats = progress.familyStats[family];
            const pct = stats.played > 0 ? Math.round((stats.correct / stats.played) * 100) : 0;

            return (
              <div key={family}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold">{label}</span>
                  <span className="font-mono-num" style={{ color: 'var(--ink-secondary)' }}>
                    {stats.played > 0 ? `${pct}% (${stats.correct}/${stats.played})` : 'Not played'}
                  </span>
                </div>
                <div
                  className="h-1.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: colorVar }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
