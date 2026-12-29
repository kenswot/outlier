import type { DifficultyStage } from '../adaptiveDifficulty';
import type { DeduplicationIndex } from './deduplicationEngine';
import { getGenerator } from './generators';
import type { ChallengeRecord } from './schema';
import { deriveDeterministicSeed } from './seededRng';
import { validateAndBuildChallenge } from './validationPipeline';

export interface GenerationBatchJob {
  jobId: string;
  generatorId: string;
  targetStage: DifficultyStage;
  batchSize: number;
  seedNamespace: string;
  startOffset?: number;
  params?: Record<string, unknown>;
}

export interface GenerationBatchReport {
  jobId: string;
  generatorId: string;
  generatorVersion: string;
  targetStage: DifficultyStage;
  requestedCount: number;
  generatedCount: number;
  approvedCount: number;
  rejectedDupCount: number;
  rejectedValidationCount: number;
  quarantinedCount: number;
  durationMs: number;
  throughputPerSec: number;
  approved: ChallengeRecord[];
  quarantined: ChallengeRecord[];
}

/**
 * Idempotent Background Generation Worker:
 * Uses deterministic seed derivation (seedNamespace + offset) so retries never
 * create duplicate records when run against a DeduplicationIndex or DB UNIQUE(exact_hash).
 */
export function runGenerationBatch(
  job: GenerationBatchJob,
  dedupIndex: DeduplicationIndex
): GenerationBatchReport {
  const gen = getGenerator(job.generatorId);
  if (!gen) {
    throw new Error(`Generator not found: ${job.generatorId}`);
  }
  const paramCheck = gen.validateParams(job.params);
  if (!paramCheck.valid) {
    throw new Error(`Invalid generator params: ${paramCheck.reason}`);
  }

  const startMs = Date.now();
  const offset = job.startOffset ?? 0;
  const approved: ChallengeRecord[] = [];
  const quarantined: ChallengeRecord[] = [];

  let rejectedDupCount = 0;
  let rejectedValidationCount = 0;

  for (let i = 0; i < job.batchSize; i += 1) {
    const seed = deriveDeterministicSeed(job.seedNamespace, offset + i);
    const candidate = gen.generate(seed, job.targetStage, job.params);
    const { record, dedupLevelFlagged } = validateAndBuildChallenge(candidate, dedupIndex);

    if (record.validationStatus === 'approved') {
      approved.push(record);
    } else if (
      record.validationStatus === 'quarantined' ||
      record.validationStatus === 'pending_review'
    ) {
      quarantined.push(record);
    } else if (dedupLevelFlagged !== null) {
      rejectedDupCount += 1;
    } else {
      rejectedValidationCount += 1;
    }
  }

  const durationMs = Math.max(1, Date.now() - startMs);
  const throughputPerSec = Math.round((job.batchSize / durationMs) * 1000);

  return {
    jobId: job.jobId,
    generatorId: gen.generatorId,
    generatorVersion: gen.version,
    targetStage: job.targetStage,
    requestedCount: job.batchSize,
    generatedCount: job.batchSize,
    approvedCount: approved.length,
    rejectedDupCount,
    rejectedValidationCount,
    quarantinedCount: quarantined.length,
    durationMs,
    throughputPerSec,
    approved,
    quarantined,
  };
}
