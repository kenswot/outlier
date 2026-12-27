import type { WorldId } from '../types/puzzle';

export interface SeasonalEventDefinition {
  id: string;
  seasonNumber: number;
  title: string;
  themeTag: string;
  subtitle: string;
  description: string;
  startsAtUtc: string;
  endsAtUtc: string;
  accentVar: string;
  softVar: string;
  puzzleIds: string[];
  rewardTitle: string;
  bonusXp: number;
}

export interface WeeklyTournamentDefinition {
  id: string;
  title: string;
  subtitle: string;
  focusWorldId?: WorldId;
  description: string;
  bonusLeaguePoints: number;
  puzzleCount: number;
}

export const WEEKLY_TOURNAMENTS: WeeklyTournamentDefinition[] = [
  {
    id: 'observation-championship',
    title: 'Observation Championship',
    subtitle: 'Visual Precision Week',
    focusWorldId: 'observation',
    description: 'Five high-precision visual perception & spatial anomaly puzzles. Accuracy and speed earn bonus League Points.',
    bonusLeaguePoints: 180,
    puzzleCount: 5,
  },
  {
    id: 'logic-tournament',
    title: 'Logic Tournament',
    subtitle: 'Pure Deduction Week',
    focusWorldId: 'logic',
    description: 'Five strict constraint and elimination challenges. Every clean deduction multiplies your League standing.',
    bonusLeaguePoints: 200,
    puzzleCount: 5,
  },
  {
    id: 'pattern-masters',
    title: 'Pattern Masters',
    subtitle: 'Sequence & Math Week',
    focusWorldId: 'patterns',
    description: 'Five mathematical rails, ratios, and hidden invariants for sharp quantitative thinkers.',
    bonusLeaguePoints: 200,
    puzzleCount: 5,
  },
  {
    id: 'the-impossible-week',
    title: 'The Impossible Week',
    subtitle: 'Deception & Apex Mix',
    focusWorldId: 'deception',
    description: 'Our sharpest lateral twists and Mastery puzzles. Question every assumption.',
    bonusLeaguePoints: 250,
    puzzleCount: 5,
  },
  {
    id: 'five-day-challenge',
    title: 'Five-Discipline Cup',
    subtitle: 'All-World Gauntlet',
    description: 'One puzzle from each core discipline in a single ranked championship run.',
    bonusLeaguePoints: 220,
    puzzleCount: 5,
  },
];

/**
 * Data-driven Seasonal Live-Ops Events — new monthly packs and limited-time
 * worlds plug in here without rewriting the game engine.
 */
export const SEASONAL_EVENTS: SeasonalEventDefinition[] = [
  {
    id: 'season-01-solstice-optics',
    seasonNumber: 1,
    title: 'Solstice Optics',
    themeTag: 'Season 1 · Monthly Special',
    subtitle: 'Symmetry, Angles & Hidden Light',
    description: 'A curated 4-puzzle seasonal showcase celebrating geometry, palindromes, and winter math invariants.',
    startsAtUtc: '2026-12-01T00:00:00Z',
    endsAtUtc: '2027-01-31T23:59:59Z',
    accentVar: 'var(--world-mastery)',
    softVar: 'var(--world-mastery-soft)',
    puzzleIds: ['obs-16', 'con-02', 'pat-12', 'dec-10'],
    rewardTitle: 'Solstice Spotter',
    bonusXp: 140,
  },
];

export function getActiveSeasonalEvent(now: Date = new Date()): SeasonalEventDefinition {
  const ts = now.getTime();
  const active = SEASONAL_EVENTS.find(
    (e) => ts >= Date.parse(e.startsAtUtc) && ts <= Date.parse(e.endsAtUtc)
  );
  return active ?? SEASONAL_EVENTS[0];
}
