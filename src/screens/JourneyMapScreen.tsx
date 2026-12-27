import { ArrowRight, Check, Lock, Play, RotateCcw, Sparkles, Star, X } from 'lucide-react';
import { HeroSpecimen } from '../components/HeroSpecimen';
import { getActiveSeasonalEvent } from '../data/seasons';
import { CHAPTERS, LEVELS, WORLDS, getLevelById } from '../data/worlds';
import {
  getNextPlayableLevel,
  getTotalStars,
  getWorldSummary,
  isChapterCompleted,
  isLevelUnlocked,
} from '../engine/progressionEngine';
import type { ActiveSessionCheckpoint } from '../engine/storage';
import type { PlayerPreferences, PlayerProgress, WorldId } from '../types/puzzle';

interface JourneyMapScreenProps {
  progress: PlayerProgress;
  preferences: PlayerPreferences;
  selectedWorldId: WorldId;
  activeCheckpoint: ActiveSessionCheckpoint | null;
  onSelectWorld: (worldId: WorldId) => void;
  onStartLevel: (levelId: string) => void;
  onResumeCheckpoint: () => void;
  onDiscardCheckpoint: () => void;
  onStartSeasonalEvent: () => void;
}

export function JourneyMapScreen({
  progress,
  preferences,
  selectedWorldId,
  activeCheckpoint,
  onSelectWorld,
  onStartLevel,
  onResumeCheckpoint,
  onDiscardCheckpoint,
  onStartSeasonalEvent,
}: JourneyMapScreenProps) {
  const nextPlayableId = getNextPlayableLevel(progress);
  const nextPlayableLevel = getLevelById(nextPlayableId) ?? LEVELS[0];
  const activeSummary = getWorldSummary(selectedWorldId, progress);
  const totalStars = getTotalStars(progress);
  const isNewPlayer = progress.totalPuzzlesPlayed === 0 && !activeCheckpoint;

  const seasonal = getActiveSeasonalEvent();
  const seasonalDone = progress.completedSeasonalIds.includes(seasonal.id);

  const worldPlayableLevel =
    activeSummary.levels.find(
      (l) => isLevelUnlocked(l.id, progress) && (progress.levelRecords[l.id]?.stars ?? 0) === 0
    ) ?? activeSummary.levels[0];

  const checkpointLevel = activeCheckpoint?.levelId
    ? getLevelById(activeCheckpoint.levelId)
    : undefined;

  return (
    <main className="mx-auto w-full max-w-lg px-4 pt-2 pb-24">
      {/* Mid-Session Resume Banner (Recovery State) */}
      {activeCheckpoint && (
        <section
          id="resume-session-banner"
          className="mb-4 flex items-center justify-between gap-3 rounded-2xl border p-3.5"
          style={{
            backgroundColor: 'var(--accent-primary-soft)',
            borderColor: 'var(--accent-primary)',
          }}
        >
          <div className="min-w-0">
            <div
              className="font-mono-num text-[10px] font-bold tracking-wider uppercase"
              style={{ color: 'var(--accent-primary)' }}
            >
              In-Progress Run Saved
            </div>
            <div className="truncate text-sm font-bold">
              {checkpointLevel
                ? `Level ${checkpointLevel.number}: ${checkpointLevel.title}`
                : activeCheckpoint.mode === 'daily'
                  ? 'Daily Outlier'
                  : 'Active Run'}{' '}
              · Puzzle {activeCheckpoint.currentIndex + 1}/{activeCheckpoint.puzzleIds.length}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              id="resume-session-btn"
              type="button"
              onClick={onResumeCheckpoint}
              className="btn-primary-tactile inline-flex cursor-pointer items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Resume</span>
            </button>
            <button
              id="discard-session-btn"
              type="button"
              onClick={onDiscardCheckpoint}
              aria-label="Discard saved run"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl"
              style={{ color: 'var(--ink-secondary)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* First-Time Onboarding Spark */}
      {isNewPlayer && (
        <div className="mb-4">
          <HeroSpecimen
            soundEnabled={preferences.soundEnabled}
            hapticsEnabled={preferences.hapticsEnabled}
            reduceMotion={preferences.reduceMotion}
            onStartDaily={() => onStartLevel(nextPlayableLevel.id)}
          />
        </div>
      )}

      {/* 6-World Selector Strip */}
      <section aria-label="Game Worlds" className="mb-4">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {WORLDS.map((w) => {
            const summary = getWorldSummary(w.id, progress);
            const selected = w.id === selectedWorldId;

            return (
              <button
                key={w.id}
                id={`world-pill-${w.id}`}
                type="button"
                onClick={() => onSelectWorld(w.id)}
                className="flex shrink-0 cursor-pointer items-center gap-2 rounded-2xl border px-3.5 py-2 text-left transition-all"
                style={{
                  backgroundColor: selected ? w.softVar : 'var(--bg-surface)',
                  borderColor: selected ? w.accentVar : 'var(--border-subtle)',
                  opacity: summary.unlocked || selected ? 1 : 0.65,
                }}
              >
                <span
                  className="font-mono-num flex h-6 w-6 items-center justify-center rounded-lg text-xs font-bold"
                  style={{
                    backgroundColor: selected ? w.accentVar : 'var(--bg-surface-subtle)',
                    color: selected ? '#FFFFFF' : 'var(--ink-secondary)',
                  }}
                >
                  {summary.unlocked ? w.index : <Lock className="h-3 w-3" />}
                </span>
                <div>
                  <div
                    className="text-xs font-bold tracking-tight"
                    style={{ color: selected ? w.accentVar : 'var(--ink-primary)' }}
                  >
                    {w.name}
                  </div>
                  <div className="font-mono-num text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                    {summary.unlocked
                      ? `${summary.starsEarned}/${summary.starsMax} ★`
                      : `${w.unlockStarsRequired} ★`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active World Header + Single Primary CTA */}
      <section
        className="outlier-card mb-5 rounded-3xl p-5"
        style={{
          borderColor: activeSummary.unlocked ? activeSummary.world.accentVar : 'var(--border-subtle)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className="font-mono-num text-[11px] font-bold tracking-[0.12em] uppercase"
              style={{ color: activeSummary.world.accentVar }}
            >
              World {activeSummary.world.index} · {activeSummary.world.subtitle}
            </span>
            <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">
              {activeSummary.world.name}
            </h1>
            <p className="mt-1 text-xs leading-relaxed sm:text-sm" style={{ color: 'var(--ink-secondary)' }}>
              {activeSummary.world.description}
            </p>
          </div>
          <div
            className="flex shrink-0 flex-col items-end rounded-2xl px-3 py-2"
            style={{ backgroundColor: activeSummary.world.softVar }}
          >
            <div className="flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-current" style={{ color: 'var(--star-gold)' }} />
              <span className="font-mono-num text-sm font-bold" style={{ color: activeSummary.world.accentVar }}>
                {activeSummary.starsEarned}/{activeSummary.starsMax}
              </span>
            </div>
            <span className="text-[10px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              {activeSummary.completedLevels}/{activeSummary.totalLevels} levels
            </span>
          </div>
        </div>

        <div
          className="mt-4 h-1.5 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${Math.round((activeSummary.starsEarned / activeSummary.starsMax) * 100)}%`,
              backgroundColor: activeSummary.world.accentVar,
            }}
          />
        </div>

        <div className="mt-4">
          {activeSummary.unlocked && worldPlayableLevel ? (
            <button
              id="journey-continue-btn"
              type="button"
              onClick={() => onStartLevel(worldPlayableLevel.id)}
              className="btn-primary-tactile inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>
                {progress.levelRecords[worldPlayableLevel.id]?.stars
                  ? `Replay Level ${worldPlayableLevel.number}: ${worldPlayableLevel.title}`
                  : `Play Level ${worldPlayableLevel.number}: ${worldPlayableLevel.title}`}
              </span>
            </button>
          ) : (
            <div
              className="flex items-center justify-between gap-3 rounded-2xl px-4 py-3"
              style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
            >
              <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                <Lock className="h-4 w-4 shrink-0" />
                <span>
                  Earn {Math.max(0, activeSummary.world.unlockStarsRequired - totalStars)} more ★ or
                  complete World {activeSummary.world.index - 1}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onStartLevel(nextPlayableLevel.id)}
                className="shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold text-white"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                Level {nextPlayableLevel.number}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Winding Chapter & Level Progression Map */}
      <section aria-label="Chapters and Levels" className="space-y-5">
        {CHAPTERS.filter((c) => c.worldId === selectedWorldId).map((chapter) => {
          const chapterDone = isChapterCompleted(chapter.id, progress);
          const chapterLevels = chapter.levelIds
            .map((id) => getLevelById(id))
            .filter((l): l is NonNullable<typeof l> => Boolean(l));

          return (
            <div key={chapter.id} className="outlier-stage rounded-3xl p-4 sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <span
                    className="font-mono-num text-[10px] font-bold tracking-[0.12em] uppercase"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Chapter {activeSummary.world.index}.{chapter.index}
                  </span>
                  <h2 className="font-display text-lg font-semibold tracking-tight">
                    {chapter.title}
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    {chapter.subtitle}
                  </p>
                </div>

                {chapterDone ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--state-correct-soft)',
                      color: 'var(--state-correct)',
                    }}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    Cleared
                  </span>
                ) : (
                  <span
                    className="font-mono-num inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    <Sparkles className="h-3 w-3" />+{chapter.chapterBonusXp} XP
                  </span>
                )}
              </div>

              <div className="relative space-y-3">
                {chapterLevels.map((level, idx) => {
                  const unlocked = isLevelUnlocked(level.id, progress);
                  const rec = progress.levelRecords[level.id];
                  const stars = rec?.stars ?? 0;
                  const isCurrent = level.id === nextPlayableId;
                  const offsetRight = idx % 2 === 1;

                  return (
                    <div
                      key={level.id}
                      className={`relative flex ${offsetRight ? 'justify-end' : 'justify-start'}`}
                    >
                      <button
                        id={`level-node-${level.number}`}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onStartLevel(level.id)}
                        className={[
                          'outlier-tile flex w-[96%] items-center justify-between gap-2.5 rounded-2xl p-3 text-left sm:w-[88%] sm:p-3.5',
                          unlocked ? 'outlier-tile-interactive cursor-pointer' : 'cursor-not-allowed opacity-60',
                        ].join(' ')}
                        style={
                          isCurrent
                            ? {
                                borderColor: activeSummary.world.accentVar,
                                boxShadow: `0 0 0 2px ${activeSummary.world.softVar}, var(--shadow-tile)`,
                              }
                            : undefined
                        }
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className="font-mono-num flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold"
                            style={{
                              backgroundColor: !unlocked
                                ? 'var(--bg-surface-subtle)'
                                : stars > 0
                                  ? 'var(--state-correct-soft)'
                                  : activeSummary.world.softVar,
                              color: !unlocked
                                ? 'var(--ink-muted)'
                                : stars > 0
                                  ? 'var(--state-correct)'
                                  : activeSummary.world.accentVar,
                            }}
                          >
                            {unlocked ? level.number : <Lock className="h-4 w-4" />}
                          </span>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-bold tracking-tight">
                                {level.title}
                              </span>
                              {isCurrent && (
                                <span
                                  className="rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wider uppercase text-white"
                                  style={{ backgroundColor: activeSummary.world.accentVar }}
                                >
                                  Next
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs" style={{ color: 'var(--ink-secondary)' }}>
                              {level.subtitle}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5" aria-label={`${stars} of 3 stars`}>
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`h-4 w-4 ${s <= stars ? 'fill-current' : ''}`}
                              style={{
                                color: s <= stars ? 'var(--star-gold)' : 'var(--border-strong)',
                              }}
                            />
                          ))}
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      {/* Compact Active Seasonal Showcase Strip */}
      <section className="mt-5" aria-label="Seasonal Showcase">
        <button
          id="play-seasonal-event-btn"
          type="button"
          onClick={onStartSeasonalEvent}
          className="outlier-tile outlier-tile-interactive flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl p-4 text-left"
          style={{ borderColor: seasonal.accentVar }}
        >
          <div className="min-w-0">
            <span
              className="font-mono-num inline-flex items-center gap-1 text-[10px] font-bold tracking-[0.12em] uppercase"
              style={{ color: seasonal.accentVar }}
            >
              <Sparkles className="h-3 w-3" />
              {seasonal.themeTag}
            </span>
            <div className="font-display text-lg font-semibold">{seasonal.title}</div>
            <p className="truncate text-xs" style={{ color: 'var(--ink-secondary)' }}>
              {seasonal.subtitle} · {seasonalDone ? 'Completed' : `+${seasonal.bonusXp} XP`}
            </p>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0" style={{ color: seasonal.accentVar }} />
        </button>
      </section>
    </main>
  );
}
