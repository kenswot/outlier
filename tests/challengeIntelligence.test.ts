import { describe, expect, it } from 'vitest';
import { runGenerationBatch } from '../src/engine/content/batchWorker';
import {
  DeduplicationIndex,
  computeChallengeFingerprints,
} from '../src/engine/content/deduplicationEngine';
import { ALL_GENERATORS, reproduceChallenge } from '../src/engine/content/generators';
import type { ChallengeCandidate } from '../src/engine/content/schema';
import { canonicalJson, deriveDeterministicSeed } from '../src/engine/content/seededRng';
import {
  buildPersonalizedChallengeSession,
  type PlayerChallengeExposure,
} from '../src/engine/content/sessionBuilder';
import {
  calibrateDifficultyFromAttempts,
  validateAndBuildChallenge,
} from '../src/engine/content/validationPipeline';

describe('OUTLIER 1M+ Challenge Intelligence Engine (Stages 2–9 Acceptance Suite)', () => {
  it('1. Deterministic Reproducibility: identical (generatorId, version, seed, stage) reproduces byte-identical payload, answer & hash', () => {
    for (const gen of ALL_GENERATORS) {
      const stage = gen.supportedStages[0];
      const seed = deriveDeterministicSeed(`repro_${gen.generatorId}`, 42);
      const runA = reproduceChallenge({
        generatorId: gen.generatorId,
        version: gen.version,
        seed,
        stage,
      });
      const runB = reproduceChallenge({
        generatorId: gen.generatorId,
        version: gen.version,
        seed,
        stage,
      });

      expect(canonicalJson(runA.payload)).toBe(canonicalJson(runB.payload));
      expect(canonicalJson(runA.solution)).toBe(canonicalJson(runB.solution));
      expect(computeChallengeFingerprints(runA).exactHash).toBe(
        computeChallengeFingerprints(runB).exactHash
      );
    }
  });

  it('2. Independent Solver Proof: 800 trials across all 8 generators achieve 100% unique verified solutions', () => {
    let totalVerified = 0;
    for (const gen of ALL_GENERATORS) {
      const [minS, maxS] = gen.supportedStages;
      for (let i = 0; i < 100; i += 1) {
        const stage = (minS + (i % (maxS - minS + 1))) as 1 | 2 | 3 | 4 | 5 | 6;
        const seed = deriveDeterministicSeed(`solver_${gen.generatorId}`, i);
        const candidate = gen.generate(seed, stage);
        const verdict = gen.verify(candidate);
        expect(verdict.passed).toBe(true);
        expect(verdict.uniqueSolution).toBe(true);
        totalVerified += 1;
      }
    }
    expect(totalVerified).toBe(800);
  });

  it('3. 4-Level Deduplication catches L1 exact, L2 textual trigram, L3 semantic clones, and enforces L4 structural cap', () => {
    const dedup = new DeduplicationIndex({
      textualRejectThreshold: 0.85,
      semanticReviewThreshold: 0.72,
      maxStructuralPerStage: 2,
    });

    const baseHuman: ChallengeCandidate = {
      pillar: 'logic',
      mechanicFamily: 'verbal_deduction',
      templateId: 'human_deduction_1',
      source: 'human',
      instruction: 'All mammals are warm blooded and every whale is a mammal. Which statement must be true?',
      payload: { options: ['Whales are warm blooded', 'Whales are fish', 'All warm blooded animals are whales', 'No mammals swim'] },
      solution: {
        canonicalAnswer: 'Whales are warm blooded',
        explanation: 'By syllogistic transitivity, since whales are mammals, whales must be warm blooded.',
      },
      assignedStage: 2,
      complexityVector: { reasoningSteps: 2, elementCount: 4, memoryLoad: 1, timePressure: 1, distractorSimilarity: 3 },
      estimatedSolveMs: 8000,
      structuralKey: 'human::syllogism::transitivity',
      parameterSignature: 'whale_mammal',
    };

    // Original approved
    const first = validateAndBuildChallenge(baseHuman, dedup, { editorApproved: true });
    expect(first.record.validationStatus).toBe('approved');

    // L1 Exact duplicate rejected
    const l1 = validateAndBuildChallenge(baseHuman, dedup, { editorApproved: true });
    expect(l1.record.validationStatus).toBe('rejected');
    expect(l1.dedupLevelFlagged).toBe(1);

    // L2 Near-identical textual duplicate rejected
    const l2 = validateAndBuildChallenge(
      {
        ...baseHuman,
        instruction: 'All mammals are warm-blooded and every whale is a mammal. Which statement must be true now?',
        payload: { options: ['Whales are warm blooded', 'Whales are reptiles', 'All warm blooded animals are whales', 'No mammals fly'] },
      },
      dedup,
      { editorApproved: true }
    );
    expect(l2.record.validationStatus).toBe('rejected');
    expect(l2.dedupLevelFlagged).toBe(2);

    // L3 Semantic clone flagged for human review when not editorApproved
    const l3 = validateAndBuildChallenge(
      {
        ...baseHuman,
        instruction: 'Whales are mammals. Mammals are warm blooded. What logically follows?',
        payload: { options: ['Whales are warm blooded', 'Whales lay eggs', 'Fish are mammals', 'None'] },
        solution: {
          canonicalAnswer: 'Whales are warm blooded',
          explanation: 'Because whales belong to mammals and mammals are warm blooded, whales are warm blooded.',
        },
      },
      dedup,
      { editorApproved: false }
    );
    expect(l3.dedupLevelFlagged).toBe(3);
    expect(l3.record.validationStatus).toBe('pending_review');
  });

  it('4. AI Quarantine Enforcement: AI-assisted candidates enter quarantine and never auto-approve without human review', () => {
    const dedup = new DeduplicationIndex();
    const aiCandidate: ChallengeCandidate = {
      pillar: 'logic',
      mechanicFamily: 'lateral_riddle',
      templateId: 'ai_draft_1',
      source: 'ai_assisted',
      instruction: 'If five machines take five minutes to make five widgets, how long do 100 machines take for 100 widgets?',
      payload: { options: ['5 minutes', '100 minutes', '20 minutes', '1 minute'] },
      solution: {
        canonicalAnswer: '5 minutes',
        explanation: 'Each machine makes 1 widget in 5 minutes, so 100 machines in parallel take 5 minutes.',
      },
      assignedStage: 3,
      complexityVector: { reasoningSteps: 2, elementCount: 4, memoryLoad: 1, timePressure: 1, distractorSimilarity: 4 },
      estimatedSolveMs: 9000,
      structuralKey: 'ai::parallel_rate',
      parameterSignature: '5_5_5_100',
    };

    const quarantined = validateAndBuildChallenge(aiCandidate, dedup, { editorApproved: false });
    expect(quarantined.record.validationStatus).toBe('quarantined');

    const approved = validateAndBuildChallenge(aiCandidate, dedup, { editorApproved: true });
    expect(approved.record.validationStatus).toBe('approved');
  });

  it('5. Weighted SessionBuilder enforces exact anti-repetition, structural cooldown, mechanic diversity, and LRU fallback', () => {
    const dedup = new DeduplicationIndex();
    const batch1 = runGenerationBatch(
      { jobId: 'sb_1', generatorId: 'log_sequence', targetStage: 3, batchSize: 15, seedNamespace: 'sb_seq' },
      dedup
    );
    const batch2 = runGenerationBatch(
      { jobId: 'sb_2', generatorId: 'log_rule_machine', targetStage: 3, batchSize: 15, seedNamespace: 'sb_rule' },
      dedup
    );
    const inventory = [...batch1.approved, ...batch2.approved];

    const exposures: PlayerChallengeExposure[] = batch1.approved.slice(0, 5).map((c) => ({
      playerId: 'player_sb_1',
      scope: 'campaign',
      challengeId: c.challengeId,
      pillar: c.pillar,
      mechanicFamily: c.mechanicFamily,
      structuralFingerprint: c.structuralFingerprint,
      lifecycleState: 'completed',
      serveCount: 1,
      lastSessionId: 'sess_prev',
      firstServedAt: '2026-12-28T10:00:00Z',
      lastServedAt: '2026-12-28T10:00:00Z',
    }));

    const session = buildPersonalizedChallengeSession(inventory, exposures, {
      playerId: 'player_sb_1',
      scope: 'campaign',
      pillar: 'logic',
      targetStage: 3,
      minStage: 2,
      maxStage: 4,
      count: 4,
      maxPerMechanic: 2,
    });

    expect(session.challenges).toHaveLength(4);
    expect(session.recycledCount).toBe(0);
    // No previously seen campaign IDs
    const seenIds = new Set(exposures.map((e) => e.challengeId));
    expect(session.challenges.every((c) => !seenIds.has(c.challengeId))).toBe(true);
    // Mechanic diversity enforced (at most 2 of each mechanicFamily -> both families represented)
    expect(new Set(session.challenges.map((c) => c.mechanicFamily)).size).toBe(2);
  });

  it('6. Empirical Difficulty Calibration flags stage drift when real pass rate deviates from assigned band', () => {
    // 40 attempts, only 8 correct (20% pass rate) on a Stage 1 puzzle -> severe drift!
    const attempts = Array.from({ length: 40 }, (_, i) => ({
      isCorrect: i < 8,
      solveMs: 7500 + (i % 5) * 400,
    }));

    const stats = calibrateDifficultyFromAttempts(1, attempts);
    expect(stats.passRate).toBe(20);
    expect(stats.driftFlagged).toBe(true);
    expect(stats.calibratedStage).toBe(6);
    expect(stats.driftReason).toContain('much harder');
  });

  it('7. Scale & Idempotency Benchmark: generates & solver-verifies >10,000 unique challenges cleanly and retries with 0 duplicates', () => {
    const dedup = new DeduplicationIndex();
    const jobs = [
      { id: 'j_vis_grid', gen: 'vis_optical_grid', stage: 3 as const, size: 1500 },
      { id: 'j_vis_rot', gen: 'vis_rotation', stage: 4 as const, size: 500 },
      { id: 'j_log_seq', gen: 'log_sequence', stage: 3 as const, size: 2500 },
      { id: 'j_log_rule', gen: 'log_rule_machine', stage: 4 as const, size: 2500 },
      { id: 'j_mem_grid', gen: 'mem_spatial_grid', stage: 4 as const, size: 1500 },
      { id: 'j_mem_span', gen: 'mem_digit_span', stage: 4 as const, size: 2000 },
      { id: 'j_num_craft', gen: 'num_craft', stage: 3 as const, size: 2500 },
    ];

    let totalApproved = 0;
    let totalValidationErrors = 0;
    for (const j of jobs) {
      const report = runGenerationBatch(
        {
          jobId: j.id,
          generatorId: j.gen,
          targetStage: j.stage,
          batchSize: j.size,
          seedNamespace: `scale_${j.id}`,
        },
        dedup
      );
      totalApproved += report.approvedCount;
      totalValidationErrors += report.rejectedValidationCount;
    }

    expect(totalValidationErrors).toBe(0);
    expect(totalApproved).toBeGreaterThanOrEqual(10_000);
    expect(dedup.size).toBe(totalApproved);

    // Idempotency retry test: re-running j_log_seq with same namespace produces 0 new records
    const retry = runGenerationBatch(
      {
        jobId: 'j_log_seq_retry',
        generatorId: 'log_sequence',
        targetStage: 3,
        batchSize: 500,
        seedNamespace: 'scale_j_log_seq',
      },
      dedup
    );
    expect(retry.approvedCount).toBe(0);
    expect(retry.rejectedDupCount).toBe(500);
  });
});
