import type { DifficultyStage } from '../adaptiveDifficulty';
import {
  computeChallengeFingerprints,
  type DeduplicationIndex,
} from './deduplicationEngine';
import { getGenerator } from './generators';
import {
  createEmptyEmpiricalStats,
  type ChallengeCandidate,
  type ChallengeRecord,
  type ChallengeValidationStatus,
  type EmpiricalDifficultyStats,
} from './schema';
import { fnv1a32 } from './seededRng';

export interface ValidationPipelineOptions {
  /** Explicit editorial approval required for human/AI-assisted content */
  editorApproved?: boolean;
  /** Skip registering into dedup index (e.g. dry-run preview) */
  dryRun?: boolean;
}

/**
 * 8-Layer Content Validation Pipeline:
 * L1 Schema -> L2 Deterministic Correctness -> L3 Unique Solution ->
 * L4 Ambiguity Check -> L5 Difficulty Alignment -> L6 4-Level Dedup ->
 * L7 UX Render Bounds -> L8 Editorial / Quarantine Gate.
 */
export function validateAndBuildChallenge(
  candidate: ChallengeCandidate,
  dedupIndex: DeduplicationIndex,
  options: ValidationPipelineOptions = {}
): {
  record: ChallengeRecord;
  dedupLevelFlagged: null | 1 | 2 | 3 | 4;
} {
  const now = new Date().toISOString();
  const fps = computeChallengeFingerprints(candidate);
  const challengeId = `chg_${candidate.pillar.slice(0, 3)}_${fps.exactHash.slice(0, 14)}`;
  const shardKey = fnv1a32(challengeId) % 1000;

  const layersPassed: number[] = [];
  const issues: string[] = [];
  let failedLayer: number | undefined;
  let dedupLevelFlagged: null | 1 | 2 | 3 | 4 = null;
  let relatedChallengeIds: string[] = [];
  let requiresHumanReview = false;

  // Layer 1: Schema validation
  const l1Errors: string[] = [];
  if (!candidate.instruction || candidate.instruction.trim().length < 8) {
    l1Errors.push('Instruction must be >= 8 characters.');
  }
  if (!candidate.solution?.explanation || candidate.solution.explanation.trim().length < 10) {
    l1Errors.push('Explanation must be >= 10 characters.');
  }
  if (candidate.solution?.canonicalAnswer === undefined || candidate.solution?.canonicalAnswer === null) {
    l1Errors.push('canonicalAnswer is required.');
  }
  if (candidate.assignedStage < 1 || candidate.assignedStage > 6) {
    l1Errors.push('assignedStage must be in 1..6.');
  }
  if (l1Errors.length > 0) {
    failedLayer = 1;
    issues.push(...l1Errors);
  } else {
    layersPassed.push(1);
  }

  // Layer 2 & 3: Deterministic Correctness + Unique Solution Proof
  if (!failedLayer) {
    if (candidate.source === 'procedural' && candidate.generatorId) {
      const gen = getGenerator(candidate.generatorId);
      if (!gen) {
        failedLayer = 2;
        issues.push(`Unknown generator ${candidate.generatorId}`);
      } else {
        const res = gen.verify(candidate);
        if (!res.passed) {
          failedLayer = 2;
          issues.push(res.reason || 'Deterministic solver failed verification');
        } else {
          layersPassed.push(2);
          if (!res.uniqueSolution) {
            failedLayer = 3;
            issues.push('Multiple valid solutions detected');
          } else {
            layersPassed.push(3);
          }
        }
      }
    } else {
      // Human / AI-assisted content passes L2/L3 structurally and requires L8 review
      layersPassed.push(2, 3);
    }
  }

  // Layer 4: Ambiguity detection
  if (!failedLayer) {
    const opts = candidate.payload.options;
    if (Array.isArray(opts)) {
      const serialized = opts.map((o) => JSON.stringify(o));
      if (new Set(serialized).size !== serialized.length) {
        failedLayer = 4;
        issues.push('Ambiguity detected: duplicate option values');
      }
    }
    if (!failedLayer) layersPassed.push(4);
  }

  // Layer 5: Difficulty validation
  if (!failedLayer) {
    const cv = candidate.complexityVector;
    const validVec =
      cv.reasoningSteps >= 1 &&
      cv.reasoningSteps <= 6 &&
      cv.elementCount >= 2 &&
      cv.elementCount <= 36;
    if (!validVec) {
      failedLayer = 5;
      issues.push('Complexity vector outside supported bounds');
    } else {
      layersPassed.push(5);
    }
  }

  // Layer 6: 4-Level Duplicate Check
  if (!failedLayer) {
    const dedup = dedupIndex.check(candidate, fps);
    dedupLevelFlagged = dedup.levelFlagged;
    relatedChallengeIds = dedup.relatedChallengeIds;
    if (!dedup.allowed) {
      failedLayer = 6;
      issues.push(dedup.reason || 'Duplicate rejected');
    } else {
      if (dedup.requiresHumanReview) {
        requiresHumanReview = true;
        issues.push(dedup.reason || 'Flagged for similarity review');
      }
      layersPassed.push(6);
    }
  }

  // Layer 7: UX / Render validation
  if (!failedLayer) {
    if (candidate.instruction.length > 220) {
      failedLayer = 7;
      issues.push('Instruction exceeds mobile UX readability limit (220 chars)');
    } else if (!Number.isFinite(candidate.estimatedSolveMs) || candidate.estimatedSolveMs < 500) {
      failedLayer = 7;
      issues.push('Invalid estimatedSolveMs');
    } else {
      layersPassed.push(7);
    }
  }

  // Layer 8: Editorial & AI Quarantine Gate
  let validationStatus: ChallengeValidationStatus = 'rejected';
  if (!failedLayer) {
    if (candidate.source === 'ai_assisted' && !options.editorApproved) {
      // Mandatory AI Quarantine: never auto-approve unreviewed AI content
      validationStatus = 'quarantined';
      issues.push('AI-assisted content quarantined pending independent human review');
    } else if (requiresHumanReview && !options.editorApproved) {
      validationStatus = 'pending_review';
    } else {
      layersPassed.push(8);
      validationStatus = 'approved';
    }
  }

  if (validationStatus === 'approved' && !options.dryRun) {
    dedupIndex.register(challengeId, candidate, fps);
  }

  const record: ChallengeRecord = {
    challengeId,
    schemaVersion: 2,
    pillar: candidate.pillar,
    mechanicFamily: candidate.mechanicFamily,
    templateId: candidate.templateId,
    source: candidate.source,
    shardKey,
    generatorId: candidate.generatorId,
    generatorVersion: candidate.generatorVersion,
    seed: candidate.seed,
    params: candidate.params,
    instruction: candidate.instruction,
    payload: candidate.payload,
    solution: candidate.solution,
    assignedStage: candidate.assignedStage,
    complexityVector: candidate.complexityVector,
    estimatedSolveMs: candidate.estimatedSolveMs,
    empiricalStats: createEmptyEmpiricalStats(),
    exactHash: fps.exactHash,
    normalizedText: fps.normalizedText,
    normalizedTextHash: fps.normalizedTextHash,
    structuralFingerprint: fps.structuralFingerprint,
    parameterSignature: fps.parameterSignature,
    relatedChallengeIds,
    validationStatus,
    validationReport: {
      valid: validationStatus === 'approved',
      layersPassed,
      failedLayer,
      issues,
      validatedAt: now,
    },
    attribution: candidate.attribution,
    locale: candidate.locale ?? 'en',
    createdAt: now,
    updatedAt: now,
  };

  return { record, dedupLevelFlagged };
}

const TARGET_PASS_BANDS: Record<DifficultyStage, [number, number]> = {
  1: [82, 95],
  2: [72, 85],
  3: [60, 75],
  4: [48, 64],
  5: [36, 52],
  6: [24, 42],
};

/**
 * Empirical Difficulty Calibration: evaluates real player attempts once sample
 * size >= 30, computes observed pass rate & median solve time, and flags drift
 * if observed pass rate deviates significantly from the assigned stage band.
 */
export function calibrateDifficultyFromAttempts(
  assignedStage: DifficultyStage,
  attempts: Array<{ isCorrect: boolean; solveMs: number }>
): EmpiricalDifficultyStats {
  const count = attempts.length;
  const completions = attempts.filter((a) => a.isCorrect).length;
  if (count < 30) {
    return {
      attempts: count,
      completions,
      passRate: null,
      medianSolveMs: null,
      calibratedStage: null,
      driftFlagged: false,
    };
  }

  const passRate = Math.round((completions / count) * 100);
  const sortedMs = attempts.map((a) => a.solveMs).sort((a, b) => a - b);
  const medianSolveMs = sortedMs[Math.floor(sortedMs.length / 2)];

  const [bandMin, bandMax] = TARGET_PASS_BANDS[assignedStage];
  const driftTooHard = passRate < bandMin - 18;
  const driftTooEasy = passRate > bandMax + 18;
  const driftFlagged = driftTooHard || driftTooEasy;

  let calibratedStage: DifficultyStage = assignedStage;
  if (passRate >= 84) calibratedStage = 1;
  else if (passRate >= 74) calibratedStage = 2;
  else if (passRate >= 62) calibratedStage = 3;
  else if (passRate >= 50) calibratedStage = 4;
  else if (passRate >= 38) calibratedStage = 5;
  else calibratedStage = 6;

  return {
    attempts: count,
    completions,
    passRate,
    medianSolveMs,
    calibratedStage,
    driftFlagged,
    driftReason: driftTooHard
      ? `Observed pass rate ${passRate}% is much harder than Stage ${assignedStage} band (${bandMin}–${bandMax}%)`
      : driftTooEasy
        ? `Observed pass rate ${passRate}% is much easier than Stage ${assignedStage} band (${bandMin}–${bandMax}%)`
        : undefined,
  };
}
