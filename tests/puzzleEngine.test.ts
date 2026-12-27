import { describe, expect, it } from 'vitest';
import { PUZZLES } from '../src/data/puzzles';
import {
  applySessionToProgress,
  buildSessionPuzzles,
  buildSessionResult,
  buildShareSummary,
  calculatePoints,
  createEmptyProgress,
  getDailySessionPuzzles,
  validateAnswer,
} from '../src/engine/puzzleEngine';

describe('OUTLIER Puzzle Catalog Integrity', () => {
  it('contains at least 15 curated puzzles across SEE, THINK, and CRACK with varied layouts', () => {
    expect(PUZZLES.length).toBeGreaterThanOrEqual(15);

    const byFamily = {
      SEE: PUZZLES.filter((p) => p.family === 'SEE'),
      THINK: PUZZLES.filter((p) => p.family === 'THINK'),
      CRACK: PUZZLES.filter((p) => p.family === 'CRACK'),
    };

    expect(byFamily.SEE.length).toBeGreaterThanOrEqual(5);
    expect(byFamily.THINK.length).toBeGreaterThanOrEqual(5);
    expect(byFamily.CRACK.length).toBeGreaterThanOrEqual(5);

    const layouts = new Set(PUZZLES.map((p) => p.layout));
    expect(layouts.has('optical-3x3')).toBe(true);
    expect(layouts.has('word-stack')).toBe(true);
    expect(layouts.has('sequence-rail')).toBe(true);
    expect(layouts.has('grid-2x2')).toBe(true);
  });

  it('has unique IDs, valid correct options, proofs, explanations, and SEE visuals on every puzzle', () => {
    const ids = new Set<string>();
    for (const puzzle of PUZZLES) {
      expect(ids.has(puzzle.id)).toBe(false);
      ids.add(puzzle.id);

      expect(puzzle.prompt.trim().length).toBeGreaterThan(10);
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

  it('preserves positional order for sequence-rail puzzles during session creation', () => {
    const crackRun = buildSessionPuzzles('CRACK');
    const sequencePuzzles = crackRun.filter((p) => p.layout === 'sequence-rail');
    expect(sequencePuzzles.length).toBeGreaterThanOrEqual(2);

    for (const seq of sequencePuzzles) {
      const original = PUZZLES.find((p) => p.id === seq.id)!;
      expect(seq.options.map((o) => o.id)).toEqual(original.options.map((o) => o.id));
    }
  });
});

describe('OUTLIER Validation & Scoring Engine', () => {
  it('correctly validates right and wrong answers across every puzzle', () => {
    for (const puzzle of PUZZLES) {
      for (const opt of puzzle.options) {
        const expected = puzzle.correctOptionIds.includes(opt.id);
        expect(validateAnswer(puzzle, opt.id)).toBe(expected);
      }
      expect(validateAnswer(puzzle, '')).toBe(false);
      expect(validateAnswer(puzzle, 'nonexistent')).toBe(false);
    }
  });

  it('awards 0 points for wrong answers regardless of difficulty or streak', () => {
    expect(calculatePoints('easy', false, 3, 1000)).toBe(0);
    expect(calculatePoints('medium', false, 5, 2000)).toBe(0);
    expect(calculatePoints('hard', false, 10, 500)).toBe(0);
  });

  it('scales points fairly by difficulty, streak, and speed', () => {
    const easySlow = calculatePoints('easy', true, 0, 20000);
    const medSlow = calculatePoints('medium', true, 0, 20000);
    const hardFastStreak = calculatePoints('hard', true, 2, 3000);

    expect(easySlow).toBe(100);
    expect(medSlow).toBe(150);
    expect(hardFastStreak).toBe(225 + 50 + 50);
  });
});

describe('OUTLIER Sessions, Daily Determinism & Progress', () => {
  it('generates identical Daily Challenges for the same date key and spans all 3 families', () => {
    const first = getDailySessionPuzzles('2026-12-27');
    const second = getDailySessionPuzzles('2026-12-27');

    expect(first.length).toBe(5);
    expect(first.map((p) => p.id)).toEqual(second.map((p) => p.id));
    expect(first.map((p) => p.options.map((o) => o.id))).toEqual(
      second.map((p) => p.options.map((o) => o.id))
    );

    const families = new Set(first.map((p) => p.family));
    expect(families.has('SEE')).toBe(true);
    expect(families.has('THINK')).toBe(true);
    expect(families.has('CRACK')).toBe(true);
  });

  it('builds family practice runs containing only puzzles from that family', () => {
    const seeRun = buildSessionPuzzles('SEE');
    expect(seeRun.length).toBe(6);
    expect(seeRun.every((p) => p.family === 'SEE')).toBe(true);
  });

  it('accurately computes session results, updates daily streak, and formats share text', () => {
    const result = buildSessionResult(
      'daily',
      [
        {
          puzzleId: 'see-01',
          family: 'SEE',
          difficulty: 'easy',
          selectedOptionId: 'f',
          isCorrect: true,
          pointsEarned: 150,
          elapsedMs: 3200,
        },
        {
          puzzleId: 'think-01',
          family: 'THINK',
          difficulty: 'easy',
          selectedOptionId: 'a',
          isCorrect: false,
          pointsEarned: 0,
          elapsedMs: 5100,
        },
      ],
      '2026-12-27'
    );

    expect(result.totalScore).toBe(150);
    expect(result.correctCount).toBe(1);
    expect(result.accuracy).toBe(50);

    const progress = applySessionToProgress(createEmptyProgress(), result);
    expect(progress.totalPuzzlesSolved).toBe(1);
    expect(progress.totalPuzzlesPlayed).toBe(2);
    expect(progress.currentDailyStreak).toBe(1);
    expect(progress.solvedPuzzleIds).toEqual(['see-01']);

    const share = buildShareSummary(result);
    expect(share).toContain('OUTLIER Daily');
    expect(share).toContain('🟩🟥');
    expect(share).toContain('150 pts');
  });
});
