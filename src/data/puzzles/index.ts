import { computePuzzleFingerprint } from '../../engine/contentValidator';
import { ESTIMATED_SOLVE_SEC } from '../../engine/timingConfig';
import type { Difficulty, Puzzle } from '../../types/puzzle';
import { CONNECTIONS_PUZZLES } from './connections';
import { DECEPTION_PUZZLES } from './deception';
import { EXPANSION_PUZZLES } from './expansion';
import { LOGIC_PUZZLES } from './logic';
import { MASTERY_PUZZLES } from './mastery';
import { OBSERVATION_PUZZLES } from './observation';
import { PATTERNS_PUZZLES } from './patterns';

const BASE_POINTS: Record<Difficulty, number> = {
  easy: 100,
  medium: 150,
  hard: 225,
};

function enrichPuzzle(p: Puzzle): Puzzle {
  return {
    ...p,
    category: p.category ?? p.worldId,
    subcategory: p.subcategory ?? p.type,
    estimatedTimeSec: p.estimatedTimeSec ?? ESTIMATED_SOLVE_SEC[p.difficulty],
    scoringConfig: p.scoringConfig ?? {
      basePoints: BASE_POINTS[p.difficulty],
      maxStreakBonus: 100,
      maxSpeedBonus: 50,
    },
    validationStatus: p.validationStatus ?? 'approved',
    fingerprint: p.fingerprint ?? computePuzzleFingerprint(p),
  };
}

export const PUZZLES: Puzzle[] = [
  ...OBSERVATION_PUZZLES,
  ...CONNECTIONS_PUZZLES,
  ...LOGIC_PUZZLES,
  ...PATTERNS_PUZZLES,
  ...DECEPTION_PUZZLES,
  ...MASTERY_PUZZLES,
  ...EXPANSION_PUZZLES,
].map(enrichPuzzle);

const PUZZLE_MAP = new Map<string, Puzzle>(PUZZLES.map((p) => [p.id, p]));

export function getPuzzleById(id: string): Puzzle | undefined {
  return PUZZLE_MAP.get(id);
}
