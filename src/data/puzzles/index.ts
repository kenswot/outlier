import type { Puzzle } from '../../types/puzzle';
import { CONNECTIONS_PUZZLES } from './connections';
import { DECEPTION_PUZZLES } from './deception';
import { LOGIC_PUZZLES } from './logic';
import { MASTERY_PUZZLES } from './mastery';
import { OBSERVATION_PUZZLES } from './observation';
import { PATTERNS_PUZZLES } from './patterns';

export const PUZZLES: Puzzle[] = [
  ...OBSERVATION_PUZZLES,
  ...CONNECTIONS_PUZZLES,
  ...LOGIC_PUZZLES,
  ...PATTERNS_PUZZLES,
  ...DECEPTION_PUZZLES,
  ...MASTERY_PUZZLES,
];

const PUZZLE_MAP = new Map<string, Puzzle>(PUZZLES.map((p) => [p.id, p]));

export function getPuzzleById(id: string): Puzzle | undefined {
  return PUZZLE_MAP.get(id);
}
