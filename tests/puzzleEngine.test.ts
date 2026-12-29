import { describe, expect, it } from 'vitest';
import { getPlayerRank } from '../src/data/achievements';
import { PUZZLES, getPuzzleById } from '../src/data/puzzles';
import { CHAPTERS, LEVELS, WORLDS } from '../src/data/worlds';
import {
  applySessionOutcome,
  calculateStars,
  createEmptyProgress,
  getTotalStars,
  isChapterCompleted,
  isLevelUnlocked,
  isWorldUnlocked,
} from '../src/engine/progressionEngine';
import {
  buildBlitzQueue,
  buildFriendChallengePuzzles,
  buildLevelPuzzles,
  calculatePoints,
  getDailySessionPuzzles,
  validateAnswer,
} from '../src/engine/puzzleEngine';

describe('OUTLIER 6-World Catalog & Progression Integrity', () => {
  it('defines 6 Worlds, 12 Chapters, 24 Levels, and 102 unique verified puzzles', () => {
    expect(WORLDS.length).toBe(6);
    expect(CHAPTERS.length).toBe(12);
    expect(LEVELS.length).toBe(24);
    expect(PUZZLES.length).toBe(102);

    for (const level of LEVELS) {
      expect(level.puzzleIds.length).toBe(3);
      for (const pid of level.puzzleIds) {
        expect(getPuzzleById(pid)).toBeDefined();
      }
    }
  });

  it('preserves positional order for sequence-rail puzzles during level building', () => {
    const level13 = buildLevelPuzzles('w4-c1-l1', {}, { catalog: PUZZLES }).puzzles;
    expect(level13.length).toBeGreaterThan(0);
    const rails = level13.filter((p) => p.layout === 'sequence-rail');
    for (const rail of rails) {
      const canonical = getPuzzleById(rail.id)!;
      expect(rail.options.map((o) => o.label)).toEqual(canonical.options.map((o) => o.label));
    }
  });

  it('correctly validates answers, stars, unlocks, XP, and achievements', () => {
    for (const puzzle of PUZZLES) {
      for (const opt of puzzle.options) {
        expect(validateAnswer(puzzle, opt.id)).toBe(puzzle.correctOptionIds.includes(opt.id));
      }
    }
    expect(calculatePoints('hard', false, 5, 1000)).toBe(0);
    expect(calculateStars(0, 3)).toBe(0);
    expect(calculateStars(3, 3)).toBe(3);

    let progress = createEmptyProgress();
    expect(isWorldUnlocked('observation', progress)).toBe(true);
    expect(isWorldUnlocked('connections', progress)).toBe(false);
    expect(isLevelUnlocked('w1-c1-l1', progress)).toBe(true);
    expect(isLevelUnlocked('w1-c1-l2', progress)).toBe(false);

    const l1 = buildLevelPuzzles('w1-c1-l1', progress.encounterHistory, { catalog: PUZZLES }).puzzles;
    const out1 = applySessionOutcome(progress, {
      sessionId: 'test-s1',
      mode: 'journey',
      levelId: 'w1-c1-l1',
      puzzles: l1,
      attempts: l1.map((p) => ({
        puzzleId: p.id,
        family: p.family,
        difficulty: p.difficulty,
        selectedOptionId: p.correctOptionIds[0],
        isCorrect: true,
        pointsEarned: 150,
        elapsedMs: 3000,
      })),
    });
    progress = out1.nextProgress;
    expect(out1.result.starsEarned).toBe(3);
    expect(isLevelUnlocked('w1-c1-l2', progress)).toBe(true);
    expect(getTotalStars(progress)).toBe(3);

    const l2 = buildLevelPuzzles('w1-c1-l2', progress.encounterHistory, { catalog: PUZZLES }).puzzles;
    const out2 = applySessionOutcome(progress, {
      sessionId: 'test-s2',
      mode: 'journey',
      levelId: 'w1-c1-l2',
      puzzles: l2,
      attempts: l2.map((p, idx) => ({
        puzzleId: p.id,
        family: p.family,
        difficulty: p.difficulty,
        selectedOptionId: idx < 2 ? p.correctOptionIds[0] : 'wrong',
        isCorrect: idx < 2,
        pointsEarned: idx < 2 ? 130 : 0,
        elapsedMs: 4000,
      })),
    });
    progress = out2.nextProgress;
    expect(isChapterCompleted('w1-c1', progress)).toBe(true);
    expect(isWorldUnlocked('connections', progress)).toBe(true);
    expect(getPlayerRank(progress.xp).level).toBeGreaterThanOrEqual(2);
  });

  it('builds deterministic Daily, Friend Challenge, and progressive Blitz queues', () => {
    const a = getDailySessionPuzzles('2026-12-27', PUZZLES);
    const b = getDailySessionPuzzles('2026-12-27', PUZZLES);
    expect(a.map((p) => p.id)).toEqual(b.map((p) => p.id));

    const f1 = buildFriendChallengePuzzles('OUT-7K3M', PUZZLES);
    const f2 = buildFriendChallengePuzzles('out-7k3m', PUZZLES);
    expect(f1.map((p) => p.id)).toEqual(f2.map((p) => p.id));

    const blitz = buildBlitzQueue({}, PUZZLES);
    expect(blitz.length).toBe(PUZZLES.length);
    expect(blitz[0].difficulty).toBe('easy');
  });
});
