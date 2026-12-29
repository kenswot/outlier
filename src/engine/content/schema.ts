import type { DifficultyStage } from '../adaptiveDifficulty';
import type { CognitivePillarId } from '../../types/platform';

export type ContentSource = 'procedural' | 'human' | 'ai_assisted';

export type ChallengeValidationStatus =
  | 'draft'
  | 'quarantined'
  | 'pending_review'
  | 'approved'
  | 'disabled'
  | 'rejected';

export type ExposureLifecycleState =
  | 'assigned'
  | 'viewed'
  | 'started'
  | 'completed'
  | 'failed'
  | 'abandoned'
  | 'replayed';

export interface ComplexityVector {
  reasoningSteps: number; // 1..6
  elementCount: number; // 2..36
  memoryLoad: number; // 0..6
  timePressure: number; // 0..6
  distractorSimilarity: number; // 1..6
}

export interface EmpiricalDifficultyStats {
  attempts: number;
  completions: number;
  passRate: number | null; // null until attempts >= 30
  medianSolveMs: number | null;
  calibratedStage: DifficultyStage | null;
  driftFlagged: boolean;
  driftReason?: string;
}

export interface ChallengeSolution {
  canonicalAnswer: unknown;
  acceptedAnswers?: unknown[];
  explanation: string;
  solverProof?: string;
}

export interface ChallengeValidationReport {
  valid: boolean;
  layersPassed: number[];
  failedLayer?: number;
  issues: string[];
  validatedAt: string;
}

/**
 * Canonical Challenge Record v2 — unified across procedural, human-authored,
 * and AI-assisted content sources, designed for 1,000,000+ indexed inventory.
 */
export interface ChallengeRecord {
  challengeId: string;
  schemaVersion: 2;
  pillar: CognitivePillarId;
  mechanicFamily: string;
  templateId: string;
  source: ContentSource;
  shardKey: number; // 0..999 for O(1) randomized bucket sampling

  // Deterministic reproducibility
  generatorId?: string;
  generatorVersion?: string;
  seed?: string;
  params?: Record<string, unknown>;

  // Playable content
  instruction: string;
  payload: Record<string, unknown>;
  solution: ChallengeSolution;

  // Difficulty
  assignedStage: DifficultyStage;
  complexityVector: ComplexityVector;
  estimatedSolveMs: number;
  empiricalStats: EmpiricalDifficultyStats;

  // 4-Level Deduplication Fingerprints
  exactHash: string;
  normalizedText: string;
  normalizedTextHash: string;
  structuralFingerprint: string;
  parameterSignature: string;
  relatedChallengeIds: string[];

  // Governance
  validationStatus: ChallengeValidationStatus;
  validationReport: ChallengeValidationReport;
  attribution?: {
    author: string;
    license: string;
    reviewedBy?: string;
  };
  locale: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChallengeCandidate {
  pillar: CognitivePillarId;
  mechanicFamily: string;
  templateId: string;
  source: ContentSource;
  generatorId?: string;
  generatorVersion?: string;
  seed?: string;
  params?: Record<string, unknown>;
  instruction: string;
  payload: Record<string, unknown>;
  solution: ChallengeSolution;
  assignedStage: DifficultyStage;
  complexityVector: ComplexityVector;
  estimatedSolveMs: number;
  structuralKey: string;
  parameterSignature: string;
  attribution?: {
    author: string;
    license: string;
    reviewedBy?: string;
  };
  locale?: string;
}

export interface SolverVerificationResult {
  passed: boolean;
  uniqueSolution: boolean;
  computedAnswer?: unknown;
  proof?: string;
  reason?: string;
}

export interface ChallengeGenerator {
  readonly generatorId: string;
  readonly version: string;
  readonly pillar: CognitivePillarId;
  readonly mechanicFamily: string;
  readonly supportedStages: readonly [DifficultyStage, DifficultyStage];
  validateParams(params?: Record<string, unknown>): { valid: boolean; reason?: string };
  generate(seed: string, stage: DifficultyStage, params?: Record<string, unknown>): ChallengeCandidate;
  verify(candidate: ChallengeCandidate): SolverVerificationResult;
}

export function createEmptyEmpiricalStats(): EmpiricalDifficultyStats {
  return {
    attempts: 0,
    completions: 0,
    passRate: null,
    medianSolveMs: null,
    calibratedStage: null,
    driftFlagged: false,
  };
}
