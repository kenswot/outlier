import type { DifficultyStage } from './adaptiveDifficulty';
import { secureRandomInt, secureShuffle } from './difficultyModel';

export interface ExpressionDuelChallenge {
  id: string;
  kind: 'expression-duel';
  stage: DifficultyStage;
  leftExpr: string;
  rightExpr: string;
  leftValue: number;
  rightValue: number;
  correctSide: 'left' | 'right';
  explanation: string;
}

export interface TargetBuilderChallenge {
  id: string;
  kind: 'target-builder';
  stage: DifficultyStage;
  target: number;
  tiles: number[]; // 5 tiles; guaranteed subset of 2 or 3 tiles sums to target
  requiredCount: number; // exact number of tiles to pick (2 or 3)
  sampleSolution: number[];
  explanation: string;
}

export type NumericalChallenge = ExpressionDuelChallenge | TargetBuilderChallenge;

function makeExpr(stage: DifficultyStage): { expr: string; value: number } {
  const mode = secureRandomInt(stage <= 2 ? 2 : 3);
  if (mode === 0) {
    // Addition / Subtraction
    const max = stage <= 1 ? 25 : stage <= 3 ? 65 : 140;
    const a = 8 + secureRandomInt(max);
    const b = 6 + secureRandomInt(Math.max(10, Math.floor(max * 0.7)));
    if (secureRandomInt(2) === 0) {
      return { expr: `${a} + ${b}`, value: a + b };
    }
    const hi = Math.max(a, b) + 5;
    const lo = Math.min(a, b);
    return { expr: `${hi} − ${lo}`, value: hi - lo };
  }
  if (mode === 1) {
    // Multiplication
    const a = 3 + secureRandomInt(stage <= 2 ? 8 : stage <= 4 ? 14 : 21);
    const b = 3 + secureRandomInt(stage <= 2 ? 7 : 11);
    return { expr: `${a} × ${b}`, value: a * b };
  }
  // Two-step mental arithmetic: (a × b) ± c
  const a = 4 + secureRandomInt(stage <= 4 ? 11 : 16);
  const b = 3 + secureRandomInt(8);
  const c = 3 + secureRandomInt(18);
  const add = secureRandomInt(2) === 0;
  return {
    expr: add ? `${a} × ${b} + ${c}` : `${a} × ${b} − ${c}`,
    value: add ? a * b + c : a * b - c,
  };
}

export function generateExpressionDuel(
  stage: DifficultyStage,
  index: number
): ExpressionDuelChallenge {
  let left = makeExpr(stage);
  let right = makeExpr(stage);
  let attempts = 0;

  // Ensure values are strictly unequal and competitively close (not trivially 10 vs 200)
  while (
    attempts < 25 &&
    (left.value === right.value || Math.abs(left.value - right.value) > Math.max(25, 45 - stage * 5))
  ) {
    right = makeExpr(stage);
    attempts += 1;
  }

  if (left.value === right.value) {
    right = { expr: `${right.expr} + 3`, value: right.value + 3 };
  }

  const correctSide: 'left' | 'right' = left.value > right.value ? 'left' : 'right';
  return {
    id: `num-duel-${Date.now().toString(36)}-${index}`,
    kind: 'expression-duel',
    stage,
    leftExpr: left.expr,
    rightExpr: right.expr,
    leftValue: left.value,
    rightValue: right.value,
    correctSide,
    explanation: `${left.expr} = ${left.value}, while ${right.expr} = ${right.value}.`,
  };
}

export function generateTargetBuilder(
  stage: DifficultyStage,
  index: number
): TargetBuilderChallenge {
  const requiredCount = stage <= 2 ? 2 : 3;
  const maxVal = stage <= 1 ? 18 : stage <= 3 ? 32 : 55;
  const chosen: number[] = [];

  for (let i = 0; i < requiredCount; i += 1) {
    chosen.push(4 + secureRandomInt(maxVal));
  }
  const target = chosen.reduce((s, n) => s + n, 0);

  const distractors: number[] = [];
  while (distractors.length < 5 - requiredCount) {
    const candidate = 3 + secureRandomInt(maxVal + 6);
    if (!chosen.includes(candidate) && !distractors.includes(candidate)) {
      distractors.push(candidate);
    }
  }

  const tiles = secureShuffle([...chosen, ...distractors]);

  return {
    id: `num-tgt-${Date.now().toString(36)}-${index}`,
    kind: 'target-builder',
    stage,
    target,
    tiles,
    requiredCount,
    sampleSolution: chosen,
    explanation: `${chosen.join(' + ')} = ${target}.`,
  };
}

export function validateTargetBuilderSelection(
  challenge: TargetBuilderChallenge,
  selectedIndices: number[]
): boolean {
  if (selectedIndices.length !== challenge.requiredCount) return false;
  const unique = new Set(selectedIndices);
  if (unique.size !== challenge.requiredCount) return false;
  let sum = 0;
  for (const idx of unique) {
    if (idx < 0 || idx >= challenge.tiles.length) return false;
    sum += challenge.tiles[idx];
  }
  return sum === challenge.target;
}

export function buildNumericalSession(stage: DifficultyStage, rounds = 6): NumericalChallenge[] {
  const list: NumericalChallenge[] = [];
  for (let i = 0; i < rounds; i += 1) {
    const rStage = Math.min(6, stage + (i >= 4 ? 1 : 0)) as DifficultyStage;
    if (i % 2 === 0) {
      list.push(generateExpressionDuel(rStage, i));
    } else {
      list.push(generateTargetBuilder(rStage, i));
    }
  }
  return list;
}

export function scoreNumericalRound(
  stage: DifficultyStage,
  isCorrect: boolean,
  elapsedMs: number
): number {
  if (!isCorrect) return 0;
  const fastBonus = elapsedMs < 4500 ? 40 : elapsedMs < 8000 ? 20 : 5;
  return 90 + stage * 20 + fastBonus;
}
