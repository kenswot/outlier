import { describe, expect, it } from 'vitest';
import { PUZZLES } from '../src/data/puzzles';
import { getActiveSeasonalEvent } from '../src/data/seasons';
import {
  computeAdaptiveSkill,
  computeIntelligenceProfile,
  computePuzzleStage,
} from '../src/engine/adaptiveDifficulty';
import {
  LEAGUE_TIERS,
  calculateLeagueQualityPoints,
  getActiveWeeklyTournament,
  getFirstSevenDaysMilestones,
  getLeagueStatus,
  getUtcDailyKey,
  getUtcWeekKey,
} from '../src/engine/leagueEngine';
import { applySessionOutcome, createEmptyProgress } from '../src/engine/progressionEngine';
import {
  buildSeasonalEventPuzzles,
  buildWeeklyTournamentPuzzles,
} from '../src/engine/puzzleEngine';

describe('OUTLIER Adaptive Difficulty & Intelligence Profile', () => {
  it('classifies all 102 puzzles into objective Stages 1..6', () => {
    const stages = new Set<number>();
    for (const p of PUZZLES) {
      const stage = computePuzzleStage(p);
      expect(stage).toBeGreaterThanOrEqual(1);
      expect(stage).toBeLessThanOrEqual(6);
      stages.add(stage);
    }
    expect(stages.size).toBeGreaterThanOrEqual(5);
  });

  it('adapts skill index upward on high accuracy and computes 7-dimension Intelligence Profile', () => {
    let progress = createEmptyProgress();
    const initial = computeAdaptiveSkill(progress);
    expect(initial.adaptationStatus).toBe('calibrating');

    const sample = PUZZLES.slice(0, 6);
    const out = applySessionOutcome(progress, {
      sessionId: 'sess-adapt-1',
      mode: 'journey',
      levelId: 'w1-c1-l1',
      puzzles: sample,
      attempts: sample.map((p) => ({
        puzzleId: p.id,
        family: p.family,
        difficulty: p.difficulty,
        selectedOptionId: p.correctOptionIds[0],
        isCorrect: true,
        pointsEarned: 150,
        elapsedMs: 3500,
      })),
    });
    progress = out.nextProgress;

    const adapted = computeAdaptiveSkill(progress);
    expect(adapted.adaptationStatus).toBe('stepping-up');
    expect(adapted.recentAccuracy).toBe(100);

    const profile = computeIntelligenceProfile(progress);
    expect(profile.dimensions.length).toBe(7);
    expect(profile.overallIndex).toBeGreaterThan(0);
    expect(profile.strengths.length).toBeGreaterThan(0);
  });
});

describe('OUTLIER 7-Tier Leagues, Weekly Championships & Seasonal Live-Ops', () => {
  it('defines 7 League tiers (Bronze -> Grandmaster) and rewards accuracy & difficulty over raw grind', () => {
    expect(LEAGUE_TIERS.map((t) => t.id)).toEqual([
      'bronze',
      'silver',
      'gold',
      'platinum',
      'diamond',
      'master',
      'grandmaster',
    ]);

    const hardSet = PUZZLES.filter((p) => p.difficulty === 'hard').slice(0, 3);
    const easySet = PUZZLES.filter((p) => p.difficulty === 'easy').slice(0, 3);

    const hardPerfect = calculateLeagueQualityPoints(
      hardSet,
      hardSet.map((p) => ({
        puzzleId: p.id,
        family: p.family,
        difficulty: p.difficulty,
        selectedOptionId: p.correctOptionIds[0],
        isCorrect: true,
        pointsEarned: 225,
        elapsedMs: 4000,
      }))
    );

    const easyPerfect = calculateLeagueQualityPoints(
      easySet,
      easySet.map((p) => ({
        puzzleId: p.id,
        family: p.family,
        difficulty: p.difficulty,
        selectedOptionId: p.correctOptionIds[0],
        isCorrect: true,
        pointsEarned: 100,
        elapsedMs: 4000,
      }))
    );

    expect(hardPerfect).toBeGreaterThan(easyPerfect);
    expect(getLeagueStatus(0).current.id).toBe('bronze');
    expect(getLeagueStatus(400).current.id).toBe('silver');
    expect(getLeagueStatus(5000).current.id).toBe('grandmaster');
  });

  it('produces consistent UTC daily/weekly keys, active Weekly Tournament, Seasonal Pack, and 7-day milestones', () => {
    const d = new Date('2026-12-27T21:00:00Z');
    expect(getUtcDailyKey(d)).toBe('2026-12-27');
    const wk = getUtcWeekKey(d);
    expect(wk).toMatch(/^2026-W\d{2}$/);

    const tourney = getActiveWeeklyTournament(wk);
    const tourneyPuzzles = buildWeeklyTournamentPuzzles(wk, tourney.focusWorldId, tourney.puzzleCount, PUZZLES);
    expect(tourneyPuzzles.length).toBe(5);

    const seasonal = getActiveSeasonalEvent(d);
    const seasonalPuzzles = buildSeasonalEventPuzzles(seasonal.puzzleIds, PUZZLES);
    expect(seasonalPuzzles.length).toBe(4);

    const milestones = getFirstSevenDaysMilestones(createEmptyProgress());
    expect(milestones.length).toBe(7);
  });
});
