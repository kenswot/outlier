import type { DifficultyStage } from '../../adaptiveDifficulty';
import type {
  ChallengeCandidate,
  ChallengeGenerator,
  SolverVerificationResult,
} from '../schema';
import { createSeededRng } from '../seededRng';

type SequenceRuleType = 'arithmetic' | 'second_order' | 'geometric' | 'alternating' | 'fibonacci_offset';

/**
 * Generator 3: Logical Number Sequence (log_sequence@1.0.0)
 * Generates deterministic sequences with provably unique next terms and
 * independent mathematical verification.
 */
export const logicSequenceGenerator: ChallengeGenerator = {
  generatorId: 'log_sequence',
  version: '1.0.0',
  pillar: 'logic',
  mechanicFamily: 'number_sequence',
  supportedStages: [1, 6],

  validateParams() {
    return { valid: true };
  },

  generate(seed: string, stage: DifficultyStage): ChallengeCandidate {
    const rng = createSeededRng(`log_sequence@1.0.0::${stage}::${seed}`);
    const rules: SequenceRuleType[] =
      stage <= 1
        ? ['arithmetic']
        : stage <= 2
          ? ['arithmetic', 'second_order']
          : stage <= 4
            ? ['second_order', 'geometric', 'alternating']
            : ['second_order', 'alternating', 'fibonacci_offset'];

    const rule = rng.pick(rules);
    let terms: number[] = [];
    let nextTerm = 0;
    let explanation = '';
    let ruleMeta: Record<string, number | string> = { rule };

    if (rule === 'arithmetic') {
      const start = rng.nextRange(2, 35);
      const step = rng.nextRange(3, 14) * (rng.nextInt(3) === 0 ? -1 : 1);
      terms = Array.from({ length: 5 }, (_, i) => start + i * step);
      nextTerm = start + 5 * step;
      explanation = `Each term changes by ${step >= 0 ? `+${step}` : step}, so ${terms[4]} ${step >= 0 ? '+' : '−'} ${Math.abs(step)} = ${nextTerm}.`;
      ruleMeta = { rule, start, step };
    } else if (rule === 'second_order') {
      const start = rng.nextRange(1, 20);
      const d1 = rng.nextRange(2, 8);
      const dd = rng.nextRange(2, 6);
      terms = [start];
      for (let i = 0; i < 4; i += 1) {
        terms.push(terms[terms.length - 1] + d1 + i * dd);
      }
      nextTerm = terms[terms.length - 1] + d1 + 4 * dd;
      explanation = `Differences increase by +${dd} each step (+${d1}, +${d1 + dd}, +${d1 + 2 * dd}, +${d1 + 3 * dd}, +${d1 + 4 * dd}), giving ${nextTerm}.`;
      ruleMeta = { rule, start, d1, dd };
    } else if (rule === 'geometric') {
      const start = rng.nextRange(2, 7);
      const ratio = rng.nextRange(2, 3);
      terms = Array.from({ length: 5 }, (_, i) => start * ratio ** i);
      nextTerm = start * ratio ** 5;
      explanation = `Each term is multiplied by ${ratio}, so ${terms[4]} × ${ratio} = ${nextTerm}.`;
      ruleMeta = { rule, start, ratio };
    } else if (rule === 'alternating') {
      const start = rng.nextRange(6, 30);
      const a = rng.nextRange(4, 15);
      const b = -rng.nextRange(2, 9);
      terms = [start];
      for (let i = 0; i < 4; i += 1) {
        terms.push(terms[terms.length - 1] + (i % 2 === 0 ? a : b));
      }
      nextTerm = terms[terms.length - 1] + b;
      explanation = `Alternating steps: +${a}, then ${b}. Next step is ${b}, giving ${nextTerm}.`;
      ruleMeta = { rule, start, a, b };
    } else {
      const a = rng.nextRange(1, 9);
      const b = rng.nextRange(2, 11);
      const k = rng.nextRange(1, 4);
      terms = [a, b];
      for (let i = 2; i < 5; i += 1) {
        terms.push(terms[i - 1] + terms[i - 2] + k);
      }
      nextTerm = terms[4] + terms[3] + k;
      explanation = `Each term equals the sum of the two previous terms plus ${k}: ${terms[3]} + ${terms[4]} + ${k} = ${nextTerm}.`;
      ruleMeta = { rule, a, b, k };
    }

    // Build 3 unique plausible distractors
    const distSet = new Set<number>([nextTerm]);
    const offsets = [-6, -4, -3, -2, -1, 1, 2, 3, 4, 6, 8, -8];
    const distractors: number[] = [];
    for (const off of rng.shuffle(offsets)) {
      if (distractors.length >= 3) break;
      const cand = nextTerm + off;
      if (!distSet.has(cand)) {
        distSet.add(cand);
        distractors.push(cand);
      }
    }

    const options = rng.shuffle([nextTerm, ...distractors]);
    const correctIndex = options.indexOf(nextTerm);

    return {
      pillar: 'logic',
      mechanicFamily: 'number_sequence',
      templateId: `sequence_${rule}`,
      source: 'procedural',
      generatorId: this.generatorId,
      generatorVersion: this.version,
      seed,
      params: ruleMeta,
      instruction: `Find the next number in the sequence: ${terms.join(', ')}, ?`,
      payload: { terms, options, ruleMeta },
      solution: {
        canonicalAnswer: nextTerm,
        explanation,
        solverProof: `recomputed_${rule}=${nextTerm}`,
      },
      assignedStage: stage,
      complexityVector: {
        reasoningSteps: rule === 'arithmetic' ? 1 : rule === 'fibonacci_offset' ? 3 : 2,
        elementCount: terms.length + options.length,
        memoryLoad: 2,
        timePressure: 1,
        distractorSimilarity: 4,
      },
      estimatedSolveMs: 6000 + stage * 1100,
      structuralKey: `logic::sequence::${rule}`,
      parameterSignature: `${rule}:${terms.join(',')}:${correctIndex}`,
    };
  },

  verify(candidate: ChallengeCandidate): SolverVerificationResult {
    const terms = candidate.payload.terms as number[] | undefined;
    const options = candidate.payload.options as number[] | undefined;
    const meta = candidate.payload.ruleMeta as Record<string, number | string> | undefined;
    if (!Array.isArray(terms) || terms.length !== 5 || !Array.isArray(options) || !meta) {
      return { passed: false, uniqueSolution: false, reason: 'Invalid sequence payload' };
    }
    if (new Set(options).size !== options.length) {
      return { passed: false, uniqueSolution: false, reason: 'Duplicate options detected' };
    }

    let computed = NaN;
    if (meta.rule === 'arithmetic') {
      const step = terms[1] - terms[0];
      const ok = terms.every((t, i) => i === 0 || t - terms[i - 1] === step);
      if (ok) computed = terms[4] + step;
    } else if (meta.rule === 'second_order') {
      const diffs = [terms[1] - terms[0], terms[2] - terms[1], terms[3] - terms[2], terms[4] - terms[3]];
      const dd = diffs[1] - diffs[0];
      if (diffs[2] - diffs[1] === dd && diffs[3] - diffs[2] === dd) {
        computed = terms[4] + diffs[3] + dd;
      }
    } else if (meta.rule === 'geometric') {
      const ratio = terms[1] / terms[0];
      const ok = Number.isInteger(ratio) && terms.every((t, i) => i === 0 || t === terms[i - 1] * ratio);
      if (ok) computed = terms[4] * ratio;
    } else if (meta.rule === 'alternating') {
      const a = terms[1] - terms[0];
      const b = terms[2] - terms[1];
      if (terms[3] - terms[2] === a && terms[4] - terms[3] === b) {
        computed = terms[4] + b;
      }
    } else if (meta.rule === 'fibonacci_offset') {
      const k = Number(meta.k);
      if (
        terms[2] === terms[0] + terms[1] + k &&
        terms[3] === terms[1] + terms[2] + k &&
        terms[4] === terms[2] + terms[3] + k
      ) {
        computed = terms[3] + terms[4] + k;
      }
    }

    const inOptions = options.filter((o) => o === computed).length === 1;
    const passed = Number.isFinite(computed) && inOptions && computed === candidate.solution.canonicalAnswer;
    return {
      passed,
      uniqueSolution: inOptions,
      computedAnswer: computed,
      proof: `verified_${String(meta.rule)}=${computed}`,
      reason: passed ? undefined : 'Sequence solver mismatch',
    };
  },
};

/**
 * Generator 4: Logical Rule-Induction Machine (log_rule_machine@1.0.0)
 * Presents 3 (Input -> Output) pairs and asks the player to deduce f(query).
 */
export const logicRuleMachineGenerator: ChallengeGenerator = {
  generatorId: 'log_rule_machine',
  version: '1.0.0',
  pillar: 'logic',
  mechanicFamily: 'rule_induction',
  supportedStages: [2, 6],

  validateParams() {
    return { valid: true };
  },

  generate(seed: string, stage: DifficultyStage): ChallengeCandidate {
    const rng = createSeededRng(`log_rule_machine@1.0.0::${stage}::${seed}`);
    const mode = stage <= 3 ? 'linear' : rng.pick(['linear', 'quadratic'] as const);
    const a = rng.nextRange(2, stage <= 3 ? 5 : 7);
    const b = rng.nextRange(1, 12) * (rng.nextInt(3) === 0 ? -1 : 1);

    const evalFn = (x: number) => (mode === 'linear' ? a * x + b : x * x + b);
    const inputs = rng.shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, 4);
    const examples = inputs.slice(0, 3).map((x) => ({ input: x, output: evalFn(x) }));
    const query = inputs[3];
    const answer = evalFn(query);

    const distractors: number[] = [];
    const seen = new Set<number>([answer]);
    for (const delta of rng.shuffle([-5, -3, -2, -1, 1, 2, 3, 5, 7])) {
      if (distractors.length >= 3) break;
      if (!seen.has(answer + delta)) {
        seen.add(answer + delta);
        distractors.push(answer + delta);
      }
    }
    const options = rng.shuffle([answer, ...distractors]);
    const formulaText =
      mode === 'linear'
        ? `f(x) = ${a}x ${b >= 0 ? `+ ${b}` : `− ${Math.abs(b)}`}`
        : `f(x) = x² ${b >= 0 ? `+ ${b}` : `− ${Math.abs(b)}`}`;

    return {
      pillar: 'logic',
      mechanicFamily: 'rule_induction',
      templateId: `rule_machine_${mode}`,
      source: 'procedural',
      generatorId: this.generatorId,
      generatorVersion: this.version,
      seed,
      params: { mode, a, b },
      instruction: `Deduce the hidden rule from the examples and compute the output for ${query}.`,
      payload: { examples, query, options, mode, a, b },
      solution: {
        canonicalAnswer: answer,
        explanation: `The rule is ${formulaText}. Applying it to ${query} gives ${answer}.`,
        solverProof: `${formulaText}; f(${query})=${answer}`,
      },
      assignedStage: stage,
      complexityVector: {
        reasoningSteps: mode === 'quadratic' ? 3 : 2,
        elementCount: 8,
        memoryLoad: 2,
        timePressure: 1,
        distractorSimilarity: 4,
      },
      estimatedSolveMs: 8500 + stage * 1000,
      structuralKey: `logic::rule_machine::${mode}`,
      parameterSignature: `${mode}:${a}:${b}:${query}`,
    };
  },

  verify(candidate: ChallengeCandidate): SolverVerificationResult {
    const { examples, query, options, mode, a, b } = candidate.payload as {
      examples: Array<{ input: number; output: number }>;
      query: number;
      options: number[];
      mode: 'linear' | 'quadratic';
      a: number;
      b: number;
    };
    if (!Array.isArray(examples) || examples.length !== 3 || !Array.isArray(options)) {
      return { passed: false, uniqueSolution: false, reason: 'Invalid rule machine payload' };
    }
    const evalFn = (x: number) => (mode === 'linear' ? a * x + b : x * x + b);
    const allMatch = examples.every((ex) => evalFn(ex.input) === ex.output);
    const computed = evalFn(query);
    const uniqueInOpts = options.filter((o) => o === computed).length === 1;
    const passed = allMatch && uniqueInOpts && computed === candidate.solution.canonicalAnswer;
    return {
      passed,
      uniqueSolution: uniqueInOpts,
      computedAnswer: computed,
      proof: `verified_${mode}_f(${query})=${computed}`,
    };
  },
};
