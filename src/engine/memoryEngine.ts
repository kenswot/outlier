import type { DifficultyStage } from './adaptiveDifficulty';
import { secureRandomInt } from './difficultyModel';

export type MemoryChallengeKind = 'spatial-grid' | 'digit-span-forward' | 'digit-span-reverse';

export interface SpatialGridChallenge {
  id: string;
  kind: 'spatial-grid';
  stage: DifficultyStage;
  gridSize: number; // 3, 4, or 5
  targetCells: number[]; // distinct cell indices 0..(gridSize*gridSize - 1)
  revealMs: number;
  instruction: string;
}

export interface DigitSpanChallenge {
  id: string;
  kind: 'digit-span-forward' | 'digit-span-reverse';
  stage: DifficultyStage;
  digits: number[]; // displayed sequence
  expected: number[]; // forward or reversed sequence to input
  revealMs: number;
  instruction: string;
}

export type MemoryChallenge = SpatialGridChallenge | DigitSpanChallenge;

export function generateSpatialGridChallenge(
  stage: DifficultyStage,
  roundIndex: number
): SpatialGridChallenge {
  const gridSize = stage <= 2 ? 3 : stage <= 4 ? 4 : 5;
  const totalCells = gridSize * gridSize;
  const baseCount = stage === 1 ? 3 : stage === 2 ? 4 : stage === 3 ? 5 : stage === 4 ? 6 : stage === 5 ? 7 : 8;
  const count = Math.min(totalCells - 2, baseCount + (roundIndex >= 3 ? 1 : 0));

  const chosen = new Set<number>();
  while (chosen.size < count) {
    chosen.add(secureRandomInt(totalCells));
  }
  const targetCells = Array.from(chosen).sort((a, b) => a - b);
  const revealMs = Math.max(1200, 1500 + count * 280 - stage * 120);

  return {
    id: `mem-grid-${Date.now().toString(36)}-${roundIndex}`,
    kind: 'spatial-grid',
    stage,
    gridSize,
    targetCells,
    revealMs,
    instruction: `Memorize the ${count} highlighted tiles, then tap them back.`,
  };
}

export function generateDigitSpanChallenge(
  stage: DifficultyStage,
  roundIndex: number,
  reverse = false
): DigitSpanChallenge {
  const baseLen = stage <= 1 ? 4 : stage === 2 ? 5 : stage === 3 ? 5 : stage === 4 ? 6 : stage === 5 ? 7 : 8;
  const len = Math.min(9, baseLen + (roundIndex >= 4 ? 1 : 0));

  const digits: number[] = [];
  for (let i = 0; i < len; i += 1) {
    let d = secureRandomInt(10);
    // Avoid immediate triple repeats for fairness
    if (i >= 2 && digits[i - 1] === d && digits[i - 2] === d) {
      d = (d + 1 + secureRandomInt(9)) % 10;
    }
    digits.push(d);
  }

  const expected = reverse ? [...digits].reverse() : [...digits];
  const revealMs = Math.max(1400, 1000 + len * 460 - stage * 80);

  return {
    id: `mem-digit-${Date.now().toString(36)}-${roundIndex}`,
    kind: reverse ? 'digit-span-reverse' : 'digit-span-forward',
    stage,
    digits,
    expected,
    revealMs,
    instruction: reverse
      ? `Memorize the ${len} digits, then enter them in REVERSE order.`
      : `Memorize the ${len} digits, then enter them in exact order.`,
  };
}

/**
 * Generates a balanced 5-round Memory session mixing Spatial Grid Recall and
 * Forward/Reverse Digit Span scaled to the player's current stage.
 */
export function buildMemorySession(stage: DifficultyStage, rounds = 5): MemoryChallenge[] {
  const list: MemoryChallenge[] = [];
  for (let i = 0; i < rounds; i += 1) {
    const rStage = Math.min(6, stage + (i >= 3 ? 1 : 0)) as DifficultyStage;
    if (i % 2 === 0) {
      list.push(generateSpatialGridChallenge(rStage, i));
    } else {
      const useReverse = rStage >= 3 && i >= 3;
      list.push(generateDigitSpanChallenge(rStage, i, useReverse));
    }
  }
  return list;
}

export function scoreMemoryRound(challenge: MemoryChallenge, isCorrect: boolean): number {
  if (!isCorrect) return 0;
  const span =
    challenge.kind === 'spatial-grid' ? challenge.targetCells.length : challenge.digits.length;
  const reverseBonus = challenge.kind === 'digit-span-reverse' ? 40 : 0;
  return 80 + span * 25 + challenge.stage * 15 + reverseBonus;
}
