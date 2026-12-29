import type { DifficultyStage } from '../../adaptiveDifficulty';
import type {
  ChallengeCandidate,
  ChallengeGenerator,
  SolverVerificationResult,
} from '../schema';
import { createSeededRng } from '../seededRng';

/**
 * Generator 5: Memory Spatial Grid Recall (mem_spatial_grid@1.0.0)
 */
export const memorySpatialGridGenerator: ChallengeGenerator = {
  generatorId: 'mem_spatial_grid',
  version: '1.0.0',
  pillar: 'memory',
  mechanicFamily: 'spatial_grid_recall',
  supportedStages: [1, 6],

  validateParams() {
    return { valid: true };
  },

  generate(seed: string, stage: DifficultyStage): ChallengeCandidate {
    const rng = createSeededRng(`mem_spatial_grid@1.0.0::${stage}::${seed}`);
    const gridSize = stage <= 2 ? 3 : stage <= 4 ? 4 : 5;
    const totalCells = gridSize * gridSize;
    const targetCount = Math.min(totalCells - 2, 2 + stage);

    const chosen = new Set<number>();
    while (chosen.size < targetCount) {
      chosen.add(rng.nextInt(totalCells));
    }
    const targetCells = Array.from(chosen).sort((a, b) => a - b);
    const revealMs = Math.max(1200, 1500 + targetCount * 280 - stage * 110);

    return {
      pillar: 'memory',
      mechanicFamily: 'spatial_grid_recall',
      templateId: `spatial_grid_${gridSize}x${gridSize}_c${targetCount}`,
      source: 'procedural',
      generatorId: this.generatorId,
      generatorVersion: this.version,
      seed,
      params: { gridSize, targetCount },
      instruction: `Memorize the ${targetCount} highlighted tiles on the ${gridSize}×${gridSize} grid, then tap them back.`,
      payload: { gridSize, targetCells, revealMs },
      solution: {
        canonicalAnswer: targetCells,
        explanation: `Exact ${targetCount}-tile coordinates: ${targetCells.map((c) => `#${c + 1}`).join(', ')}.`,
        solverProof: `distinct_cells=${targetCount}/${totalCells}`,
      },
      assignedStage: stage,
      complexityVector: {
        reasoningSteps: 1,
        elementCount: totalCells,
        memoryLoad: Math.min(6, targetCount - 1),
        timePressure: 2,
        distractorSimilarity: 3,
      },
      estimatedSolveMs: revealMs + targetCount * 900,
      structuralKey: `memory::spatial_grid::${gridSize}x${gridSize}::${targetCount}`,
      parameterSignature: `${gridSize}:${targetCells.join(',')}`,
    };
  },

  verify(candidate: ChallengeCandidate): SolverVerificationResult {
    const { gridSize, targetCells } = candidate.payload as {
      gridSize: number;
      targetCells: number[];
    };
    const total = gridSize * gridSize;
    const valid =
      Array.isArray(targetCells) &&
      targetCells.length >= 3 &&
      new Set(targetCells).size === targetCells.length &&
      targetCells.every((c) => Number.isInteger(c) && c >= 0 && c < total);
    return {
      passed: valid,
      uniqueSolution: valid,
      computedAnswer: targetCells,
      proof: valid ? `verified_spatial_set(${targetCells.length})` : undefined,
      reason: valid ? undefined : 'Invalid targetCells bounds or duplicates',
    };
  },
};

/**
 * Generator 6: Memory Digit Span (mem_digit_span@1.0.0)
 */
export const memoryDigitSpanGenerator: ChallengeGenerator = {
  generatorId: 'mem_digit_span',
  version: '1.0.0',
  pillar: 'memory',
  mechanicFamily: 'digit_span',
  supportedStages: [1, 6],

  validateParams() {
    return { valid: true };
  },

  generate(seed: string, stage: DifficultyStage): ChallengeCandidate {
    const rng = createSeededRng(`mem_digit_span@1.0.0::${stage}::${seed}`);
    const length = Math.min(9, 3 + stage);
    const reverse = stage >= 3 && rng.nextInt(2) === 0;
    const digits: number[] = [];

    for (let i = 0; i < length; i += 1) {
      let d = rng.nextInt(10);
      if (i >= 2 && digits[i - 1] === d && digits[i - 2] === d) {
        d = (d + 1 + rng.nextInt(9)) % 10;
      }
      digits.push(d);
    }

    const expected = reverse ? [...digits].reverse() : [...digits];
    const revealMs = Math.max(1400, 1000 + length * 450 - stage * 80);

    return {
      pillar: 'memory',
      mechanicFamily: 'digit_span',
      templateId: reverse ? `digit_span_rev_${length}` : `digit_span_fwd_${length}`,
      source: 'procedural',
      generatorId: this.generatorId,
      generatorVersion: this.version,
      seed,
      params: { length, reverse },
      instruction: reverse
        ? `Memorize the ${length} digits, then enter them in REVERSE order.`
        : `Memorize the ${length} digits, then enter them in exact order.`,
      payload: { digits, reverse, revealMs },
      solution: {
        canonicalAnswer: expected,
        explanation: reverse
          ? `Reversing ${digits.join('')} gives ${expected.join('')}.`
          : `The exact sequence is ${expected.join('')}.`,
        solverProof: `digit_span_${reverse ? 'reverse' : 'forward'}=${expected.join('')}`,
      },
      assignedStage: stage,
      complexityVector: {
        reasoningSteps: reverse ? 2 : 1,
        elementCount: length,
        memoryLoad: Math.min(6, length - 2),
        timePressure: 2,
        distractorSimilarity: 2,
      },
      estimatedSolveMs: revealMs + length * 700,
      structuralKey: `memory::digit_span::${reverse ? 'rev' : 'fwd'}::${length}`,
      parameterSignature: `${reverse ? 'R' : 'F'}:${digits.join('')}`,
    };
  },

  verify(candidate: ChallengeCandidate): SolverVerificationResult {
    const { digits, reverse } = candidate.payload as { digits: number[]; reverse: boolean };
    if (!Array.isArray(digits) || digits.length < 4) {
      return { passed: false, uniqueSolution: false, reason: 'Invalid digit span length' };
    }
    const computed = reverse ? [...digits].reverse() : [...digits];
    const expected = candidate.solution.canonicalAnswer as number[];
    const match =
      Array.isArray(expected) &&
      expected.length === computed.length &&
      expected.every((v, i) => v === computed[i]);
    return {
      passed: match,
      uniqueSolution: true,
      computedAnswer: computed,
      proof: `verified_span_${reverse ? 'rev' : 'fwd'}`,
    };
  },
};

const STROOP_PALETTE = [
  { id: 'red', label: 'RED', hex: '#DC2626' },
  { id: 'blue', label: 'BLUE', hex: '#2563EB' },
  { id: 'green', label: 'GREEN', hex: '#059669' },
  { id: 'amber', label: 'GOLD', hex: '#D97706' },
] as const;

const DIRECTIONS = ['left', 'right', 'up', 'down'] as const;

/**
 * Generator 7: Mental Speed Stroop & Directional Flanker (spd_stroop_flanker@1.0.0)
 */
export const speedStroopFlankerGenerator: ChallengeGenerator = {
  generatorId: 'spd_stroop_flanker',
  version: '1.0.0',
  pillar: 'speed',
  mechanicFamily: 'stroop_and_flanker',
  supportedStages: [1, 6],

  validateParams() {
    return { valid: true };
  },

  generate(seed: string, stage: DifficultyStage): ChallengeCandidate {
    const rng = createSeededRng(`spd_stroop_flanker@1.0.0::${stage}::${seed}`);
    const useFlanker = stage >= 3 && rng.nextInt(3) === 0;

    if (useFlanker) {
      const center = rng.pick(DIRECTIONS);
      const incongruent = rng.nextInt(100) < 40 + stage * 8;
      const flanker = incongruent
        ? rng.pick(DIRECTIONS.filter((d) => d !== center))
        : center;

      return {
        pillar: 'speed',
        mechanicFamily: 'stroop_and_flanker',
        templateId: incongruent ? 'flanker_incongruent' : 'flanker_congruent',
        source: 'procedural',
        generatorId: this.generatorId,
        generatorVersion: this.version,
        seed,
        params: { kind: 'flanker', center, flanker },
        instruction: 'Tap the direction of the CENTER arrow — ignore the outer arrows.',
        payload: { kind: 'flanker', arrows: [flanker, flanker, center, flanker, flanker] },
        solution: {
          canonicalAnswer: center,
          explanation: `The center arrow points ${center.toUpperCase()}.`,
          solverProof: `center_arrow=${center}`,
        },
        assignedStage: stage,
        complexityVector: {
          reasoningSteps: 1,
          elementCount: 5,
          memoryLoad: 1,
          timePressure: 5,
          distractorSimilarity: incongruent ? 5 : 2,
        },
        estimatedSolveMs: 1100,
        structuralKey: `speed::flanker::${incongruent ? 'inc' : 'cong'}`,
        parameterSignature: `F:${center}:${flanker}`,
      };
    }

    const incongruentPct = Math.min(85, 35 + stage * 9);
    const isIncongruent = rng.nextInt(100) < incongruentPct;
    const wordColor = rng.pick(STROOP_PALETTE);
    const inkColor = isIncongruent
      ? rng.pick(STROOP_PALETTE.filter((c) => c.id !== wordColor.id))
      : wordColor;
    const rule = stage >= 4 && rng.nextInt(100) < 30 ? 'word-meaning' : 'ink-color';
    const answer = rule === 'ink-color' ? inkColor.id : wordColor.id;

    return {
      pillar: 'speed',
      mechanicFamily: 'stroop_and_flanker',
      templateId: `stroop_${rule}_${isIncongruent ? 'inc' : 'cong'}`,
      source: 'procedural',
      generatorId: this.generatorId,
      generatorVersion: this.version,
      seed,
      params: { kind: 'stroop', rule, word: wordColor.id, ink: inkColor.id },
      instruction:
        rule === 'ink-color'
          ? 'Tap the INK COLOR of the word (ignore what the word says).'
          : 'Tap the WORD MEANING (ignore the ink color).',
      payload: {
        kind: 'stroop',
        rule,
        wordLabel: wordColor.label,
        wordId: wordColor.id,
        inkId: inkColor.id,
        inkHex: inkColor.hex,
      },
      solution: {
        canonicalAnswer: answer,
        explanation:
          rule === 'ink-color'
            ? `The ink color is ${inkColor.label}.`
            : `The word reads ${wordColor.label}.`,
        solverProof: `stroop_${rule}=${answer}`,
      },
      assignedStage: stage,
      complexityVector: {
        reasoningSteps: rule === 'word-meaning' ? 2 : 1,
        elementCount: 4,
        memoryLoad: 1,
        timePressure: 5,
        distractorSimilarity: isIncongruent ? 5 : 2,
      },
      estimatedSolveMs: 1200,
      structuralKey: `speed::stroop::${rule}::${isIncongruent ? 'inc' : 'cong'}`,
      parameterSignature: `S:${rule}:${wordColor.id}:${inkColor.id}`,
    };
  },

  verify(candidate: ChallengeCandidate): SolverVerificationResult {
    const p = candidate.payload as Record<string, unknown>;
    if (p.kind === 'flanker') {
      const arrows = p.arrows as string[];
      const computed = arrows?.[2];
      return {
        passed: computed === candidate.solution.canonicalAnswer,
        uniqueSolution: true,
        computedAnswer: computed,
        proof: `verified_flanker=${computed}`,
      };
    }
    const computed = p.rule === 'ink-color' ? p.inkId : p.wordId;
    return {
      passed: computed === candidate.solution.canonicalAnswer,
      uniqueSolution: true,
      computedAnswer: computed,
      proof: `verified_stroop=${String(computed)}`,
    };
  },
};

/**
 * Generator 8: Numerical Intelligence Craft (num_craft@1.0.0)
 * Produces deterministic Expression Duels, Target Builders, and Equation Balance puzzles.
 */
export const numericalCraftGenerator: ChallengeGenerator = {
  generatorId: 'num_craft',
  version: '1.0.0',
  pillar: 'numerical',
  mechanicFamily: 'mental_arithmetic',
  supportedStages: [1, 6],

  validateParams() {
    return { valid: true };
  },

  generate(seed: string, stage: DifficultyStage): ChallengeCandidate {
    const rng = createSeededRng(`num_craft@1.0.0::${stage}::${seed}`);
    const kind = rng.pick(['expression_duel', 'target_builder', 'equation_balance'] as const);

    if (kind === 'expression_duel') {
      const a1 = rng.nextRange(4, 10 + stage * 4);
      const b1 = rng.nextRange(3, 7 + stage * 2);
      const a2 = rng.nextRange(4, 10 + stage * 4);
      const b2 = rng.nextRange(3, 7 + stage * 2);
      const leftVal = a1 * b1;
      let rightVal = a2 * b2;
      let rightExpr = `${a2} × ${b2}`;
      if (rightVal === leftVal) {
        rightVal += 3;
        rightExpr = `${a2} × ${b2} + 3`;
      }
      const correctSide = leftVal > rightVal ? 'left' : 'right';

      return {
        pillar: 'numerical',
        mechanicFamily: 'mental_arithmetic',
        templateId: 'num_expression_duel',
        source: 'procedural',
        generatorId: this.generatorId,
        generatorVersion: this.version,
        seed,
        params: { kind, a1, b1, a2, b2 },
        instruction: 'Tap the expression with the larger value.',
        payload: { kind, leftExpr: `${a1} × ${b1}`, rightExpr, leftVal, rightVal },
        solution: {
          canonicalAnswer: correctSide,
          explanation: `${a1} × ${b1} = ${leftVal}, while ${rightExpr} = ${rightVal}.`,
          solverProof: `compare(${leftVal},${rightVal})=${correctSide}`,
        },
        assignedStage: stage,
        complexityVector: {
          reasoningSteps: 2,
          elementCount: 4,
          memoryLoad: 2,
          timePressure: 2,
          distractorSimilarity: Math.abs(leftVal - rightVal) <= 10 ? 5 : 3,
        },
        estimatedSolveMs: 4500 + stage * 700,
        structuralKey: `numerical::expression_duel::stage${stage}`,
        parameterSignature: `D:${a1}x${b1}:${rightExpr}`,
      };
    }

    if (kind === 'equation_balance') {
      const a = rng.nextRange(3, 12 + stage * 3);
      const b = rng.nextRange(3, 9 + stage * 2);
      const op = rng.pick(['+', '-', '×'] as const);
      const result = op === '+' ? a + b : op === '-' ? a - b : a * b;
      // Ensure operator is unique (e.g. avoid 2 + 2 == 2 * 2)
      const candidates = (['+', '-', '×'] as const).filter(
        (cand) => (cand === '+' ? a + b : cand === '-' ? a - b : a * b) === result
      );
      const safeA = candidates.length > 1 ? a + 1 : a;
      const safeRes = op === '+' ? safeA + b : op === '-' ? safeA - b : safeA * b;

      return {
        pillar: 'numerical',
        mechanicFamily: 'mental_arithmetic',
        templateId: `num_eq_balance_${op}`,
        source: 'procedural',
        generatorId: this.generatorId,
        generatorVersion: this.version,
        seed,
        params: { kind, a: safeA, b, op },
        instruction: `Choose the operator that balances: ${safeA} ? ${b} = ${safeRes}`,
        payload: { kind, a: safeA, b, result: safeRes, options: ['+', '-', '×'] },
        solution: {
          canonicalAnswer: op,
          explanation: `${safeA} ${op} ${b} = ${safeRes}.`,
          solverProof: `${safeA}${op}${b}=${safeRes}`,
        },
        assignedStage: stage,
        complexityVector: {
          reasoningSteps: 1,
          elementCount: 3,
          memoryLoad: 1,
          timePressure: 2,
          distractorSimilarity: 3,
        },
        estimatedSolveMs: 3800 + stage * 500,
        structuralKey: `numerical::equation_balance::${op}`,
        parameterSignature: `B:${safeA}:${b}:${op}`,
      };
    }

    // Target Builder
    const requiredCount = stage <= 2 ? 2 : 3;
    const maxTile = 12 + stage * 7;
    const chosen: number[] = Array.from({ length: requiredCount }, () => rng.nextRange(4, maxTile));
    const target = chosen.reduce((s, n) => s + n, 0);
    const distractors: number[] = [];
    while (distractors.length < 5 - requiredCount) {
      const c = rng.nextRange(3, maxTile + 6);
      if (!chosen.includes(c) && !distractors.includes(c)) distractors.push(c);
    }
    const tiles = rng.shuffle([...chosen, ...distractors]);

    return {
      pillar: 'numerical',
      mechanicFamily: 'mental_arithmetic',
      templateId: `num_target_builder_${requiredCount}tiles`,
      source: 'procedural',
      generatorId: this.generatorId,
      generatorVersion: this.version,
      seed,
      params: { kind, requiredCount, target },
      instruction: `Pick ${requiredCount} tiles that sum to ${target}.`,
      payload: { kind, target, requiredCount, tiles },
      solution: {
        canonicalAnswer: chosen,
        explanation: `${chosen.join(' + ')} = ${target}.`,
        solverProof: `subset_sum(${chosen.join('+')})=${target}`,
      },
      assignedStage: stage,
      complexityVector: {
        reasoningSteps: requiredCount,
        elementCount: 5,
        memoryLoad: 2,
        timePressure: 2,
        distractorSimilarity: 4,
      },
      estimatedSolveMs: 6000 + requiredCount * 1500,
      structuralKey: `numerical::target_builder::${requiredCount}tiles`,
      parameterSignature: `T:${target}:${tiles.join(',')}`,
    };
  },

  verify(candidate: ChallengeCandidate): SolverVerificationResult {
    const p = candidate.payload as Record<string, unknown>;
    if (p.kind === 'expression_duel') {
      const lv = Number(p.leftVal);
      const rv = Number(p.rightVal);
      if (lv === rv) return { passed: false, uniqueSolution: false, reason: 'Equal values' };
      const computed = lv > rv ? 'left' : 'right';
      return {
        passed: computed === candidate.solution.canonicalAnswer,
        uniqueSolution: true,
        computedAnswer: computed,
        proof: `verified_duel=${computed}`,
      };
    }
    if (p.kind === 'equation_balance') {
      const a = Number(p.a);
      const b = Number(p.b);
      const res = Number(p.result);
      const matches = (['+', '-', '×'] as const).filter(
        (op) => (op === '+' ? a + b : op === '-' ? a - b : a * b) === res
      );
      const ok = matches.length === 1 && matches[0] === candidate.solution.canonicalAnswer;
      return {
        passed: ok,
        uniqueSolution: matches.length === 1,
        computedAnswer: matches[0],
        proof: ok ? `verified_balance=${matches[0]}` : undefined,
      };
    }
    const { target, requiredCount, tiles } = p as {
      target: number;
      requiredCount: number;
      tiles: number[];
    };
    const chosen = candidate.solution.canonicalAnswer as number[];
    const sum = Array.isArray(chosen) ? chosen.reduce((s, n) => s + n, 0) : NaN;
    const pool = [...tiles];
    let allPresent = Array.isArray(chosen) && chosen.length === requiredCount;
    if (allPresent) {
      for (const v of chosen) {
        const idx = pool.indexOf(v);
        if (idx < 0) {
          allPresent = false;
          break;
        }
        pool.splice(idx, 1);
      }
    }
    const ok = allPresent && sum === target;
    return {
      passed: ok,
      uniqueSolution: true,
      computedAnswer: chosen,
      proof: ok ? `verified_subset_sum=${target}` : undefined,
    };
  },
};
