import { ArrowRight, Clock, Trophy } from 'lucide-react';
import { PILLAR_ICONS } from '../components/games/GameIntroAndSummary';
import { DIFFICULTY_STAGES } from '../engine/adaptiveDifficulty';
import {
  COGNITIVE_GAMES,
  type CognitivePillarId,
  type PlatformProfile,
} from '../types/platform';

interface GamesLibraryScreenProps {
  platformProfile: PlatformProfile;
  onSelectGame: (pillar: CognitivePillarId) => void;
}

export function GamesLibraryScreen({
  platformProfile,
  onSelectGame,
}: GamesLibraryScreenProps) {
  return (
    <main className="mx-auto w-full max-w-lg space-y-5 px-4 pt-3 pb-24">
      <header className="px-1">
        <span
          className="font-mono-num text-[11px] font-bold tracking-[0.14em] uppercase"
          style={{ color: 'var(--accent-primary)' }}
        >
          5 Cognitive Pillars
        </span>
        <h1 className="font-display mt-0.5 text-3xl font-semibold tracking-tight">Games</h1>
        <p className="mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
          Five distinct thinking games—each with its own mechanics, adaptive difficulty, and personal
          records.
        </p>
      </header>

      <section className="space-y-3">
        {COGNITIVE_GAMES.map((game) => {
          const Icon = PILLAR_ICONS[game.id];
          const skill = platformProfile.pillarSkills[game.id];
          return (
            <button
              key={game.id}
              type="button"
              onClick={() => onSelectGame(game.id)}
              className="w-full rounded-3xl p-4 text-left transition-all active:scale-[0.99]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: game.softAccentVar, color: game.accentVar }}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <div>
                    <div
                      className="font-mono-num text-[10px] font-bold tracking-[0.12em] uppercase"
                      style={{ color: game.accentVar }}
                    >
                      {game.pillarLabel}
                    </div>
                    <h2 className="font-display text-xl font-semibold tracking-tight">
                      {game.title}
                    </h2>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {game.whatItTests}
                    </p>
                  </div>
                </div>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              </div>

              <div
                className="mt-3.5 flex flex-wrap items-center justify-between gap-2 pt-3 text-[11px]"
                style={{ borderTop: '1px solid var(--border-subtle)', color: 'var(--ink-muted)' }}
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono-num inline-flex items-center gap-1 font-semibold">
                    <Clock className="h-3 w-3" />
                    {game.typicalDurationLabel}
                  </span>
                  <span className="font-mono-num font-semibold" style={{ color: game.accentVar }}>
                    Stage {skill.stage} · {DIFFICULTY_STAGES[skill.stage].label}
                  </span>
                </div>
                <span className="font-mono-num inline-flex items-center gap-1 font-bold" style={{ color: 'var(--ink-primary)' }}>
                  <Trophy className="h-3 w-3" style={{ color: 'var(--star-gold)' }} />
                  {skill.bestScore > 0 ? `${skill.bestScore} pts` : 'New'}
                </span>
              </div>
            </button>
          );
        })}
      </section>
    </main>
  );
}
