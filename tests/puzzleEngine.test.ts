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
  it('defines 6 Worlds, 12 Chapters, 24 Levels, and 66 unique verified puzzles', () => {
    expect(WORLDS.length).toBe(6);
    expect(CHAPTERS.length).toBe(12);
    expect(LEVELS.length).toBe(24);
    expect(PUZZLES.length).toBe(66);

    for (const level of LEVELS) {
      expect(level.puzzleIds.length).toBe(3);
      for (const pid of level.puzzleIds) {
        expect(getPuzzleById(pid)).toBeDefined();
      }
    }
  });

  it('validates every single puzzle has unique ID, valid answers, proofs, and explanations', () => {
    const ids = new Set<string>();
    for (const puzzle of PUZZLES) {
      expect(ids.has(puzzle.id)).toBe(false);
      ids.add(puzzle.id);

      expect(puzzle.prompt.trim().length).toBeGreaterThan(8);
      expect(puzzle.explanation.trim().length).toBeGreaterThan(15);
      expect(puzzle.options.length).toBeGreaterThanOrEqual(4);
      expect(puzzle.correctOptionIds.length).toBeGreaterThanOrEqual(1);

      const optionIds = new Set(puzzle.options.map((o) => o.id));
      expect(optionIds.size).toBe(puzzle.options.length);

      for (const correctId of puzzle.correctOptionIds) {
        expect(optionIds.has(correctId)).toBe(true);
      }

      for (const opt of puzzle.options) {
        expect(opt.proofLabel).toBeTruthy();
        if (puzzle.family === 'SEE') {
          expect(opt.visual).toBeDefined();
        }
      }
    }
  });

  it('preserves positional order for sequence-rail puzzles during level building', () => {
    const level13 = buildLevelPuzzles('w4-c1-l1');
    const rail = level13.find((p) => p.layout === 'sequence-rail');
    expect(rail).toBeDefined();
    expect(rail!.options.map((o) => o.label)).toEqual(['2', '4', '8', '14', '32']);
  });
});

describe('OUTLIER Validation, Stars, Unlocks, XP & Achievements', () => {
  it('correctly validates right and wrong answers and gives 0 pts for wrong answers', () => {
    for (const puzzle of PUZZLES) {
      for (const opt of puzzle.options) {
        const expected = puzzle.correctOptionIds.includes(opt.id);
        expect(validateAnswer(puzzle, opt.id)).toBe(expected);
      }
    }
    expect(calculatePoints('hard', false, 5, 1000)).toBe(0);
    expect(calculateStars(0, 3)).toBe(0);
    expect(calculateStars(1, 3)).toBe(1);
    expect(calculateStars(2, 3)).toBe(2);
    expect(calculateStars(3, 3)).toBe(3);
  });

  it('unlocks Level 2, clears Chapter 1.1, unlocks World 2, and grants achievements', () => {
    let progress = createEmptyProgress();
    expect(isWorldUnlocked('observation', progress)).toBe(true);
    expect(isWorldUnlocked('connections', progress)).toBe(false);
    expect(isLevelUnlocked('w1-c1-l1', progress)).toBe(true);
    expect(isLevelUnlocked('w1-c1-l2', progress)).toBe(false);

    // Complete Level 1 perfectly (3/3)
    const l1Puzzles = buildLevelPuzzles('w1-c1-l1');
    const l1Attempts = l1Puzzles.map((p) => ({
      puzzleId: p.id,
      family: p.family,
      difficulty: p.difficulty,
      selectedOptionId: p.correctOptionIds[0],
      isCorrect: true,
      pointsEarned: 150,
      elapsedMs: 3000,
    }));

    const out1 = applySessionOutcome(progress, {
      mode: 'journey',
      levelId: 'w1-c1-l1',
      puzzles: l1Puzzles,
      attempts: l1Attempts,
    });
    progress = out1.nextProgress;

    expect(out1.result.starsEarned).toBe(3);
    expect(out1.result.levelUnlockedId).toBe('w1-c1-l2');
    expect(out1.result.newlyUnlockedAchievements).toContain('first-discovery');
    expect(out1.result.newlyUnlockedAchievements).toContain('perfect-run');
    expect(isLevelUnlocked('w1-c1-l2', progress)).toBe(true);
    expect(getTotalStars(progress)).toBe(3);

    // Complete Level 2 (2/3) -> clears Chapter 1.1 and reaches 5 stars (>= 4 unlocks World 2!)
    const l2Puzzles = buildLevelPuzzles('w1-c1-l2');
    const l2Attempts = l2Puzzles.map((p, idx) => ({
      puzzleId: p.id,
      family: p.family,
      difficulty: p.difficulty,
      selectedOptionId: idx < 2 ? p.correctOptionIds[0] : 'wrong',
      isCorrect: idx < 2,
      pointsEarned: idx < 2 ? 130 : 0,
      elapsedMs: 4000,
    }));

    const out2 = applySessionOutcome(progress, {
      mode: 'journey',
      levelId: 'w1-c1-l2',
      puzzles: l2Puzzles,
      attempts: l2Attempts,
    });
    progress = out2.nextProgress;

    expect(out2.result.starsEarned).toBe(2);
    expect(out2.result.chapterClearedTitle).toBe('First Sight');
    expect(isChapterCompleted('w1-c1', progress)).toBe(true);
    expect(isWorldUnlocked('connections', progress)).toBe(true);
    expect(getPlayerRank(progress.xp).level).toBeGreaterThanOrEqual(2);
  });
});

describe('OUTLIER Daily, Blitz & Friend Challenge Modes', () => {
  it('generates deterministic 5-family Daily Challenges for the same calendar key', () => {
    const a = getDailySessionPuzzles('2026-12-27');
    const b = getDailySessionPuzzles('2026-12-27');
    expect(a.length).toBe(5);
    expect(a.map((p) => p.id)).toEqual(b.map((p) => p.id));
    expect(new Set(a.map((p) => p.family)).size).toBe(5);
  });

  it('generates deterministic Friend Challenge sets for the same seed code', () => {
    const a = buildFriendChallengePuzzles('OUT-7K3M');
    const b = buildFriendChallengePuzzles('out-7k3m');
    expect(a.length).toBe(5);
    expect(a.map((p) => p.id)).toEqual(b.map((p) => p.id));
  });

  it('builds a full progressive Blitz queue across the entire catalog', () => {
    const queue = buildBlitzQueue();
    expect(queue.length).toBe(PUZZLES.length);
    expect(queue[0].difficulty).toBe('easy');
  });
});
