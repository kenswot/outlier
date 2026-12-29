import type { DifficultyStage } from '../../adaptiveDifficulty';
import type { ChallengeCandidate, ChallengeGenerator } from '../schema';
import {
  memoryDigitSpanGenerator,
  memorySpatialGridGenerator,
  numericalCraftGenerator,
  speedStroopFlankerGenerator,
} from './cognitiveGenerators';
import { logicRuleMachineGenerator, logicSequenceGenerator } from './logicGenerators';
import { visualOpticalGridGenerator, visualRotationGenerator } from './visualGenerators';

export const ALL_GENERATORS: readonly ChallengeGenerator[] = [
  visualOpticalGridGenerator,
  visualRotationGenerator,
  logicSequenceGenerator,
  logicRuleMachineGenerator,
  memorySpatialGridGenerator,
  memoryDigitSpanGenerator,
  speedStroopFlankerGenerator,
  numericalCraftGenerator,
];

export const GENERATOR_REGISTRY = new Map<string, ChallengeGenerator>(
  ALL_GENERATORS.map((g) => [g.generatorId, g])
);

export function getGenerator(generatorId: string): ChallengeGenerator | undefined {
  return GENERATOR_REGISTRY.get(generatorId);
}

/**
 * Deterministically reproduces any procedural challenge from its stored
 * (generatorId, version, seed, stage, params) provenance.
 */
export function reproduceChallenge(params: {
  generatorId: string;
  version: string;
  seed: string;
  stage: DifficultyStage;
  generatorParams?: Record<string, unknown>;
}): ChallengeCandidate {
  const gen = GENERATOR_REGISTRY.get(params.generatorId);
  if (!gen) {
    throw new Error(`Unknown generatorId: ${params.generatorId}`);
  }
  if (gen.version !== params.version) {
    throw new Error(
      `Generator version mismatch for ${params.generatorId}: expected ${gen.version}, got ${params.version}`
    );
  }
  const paramCheck = gen.validateParams(params.generatorParams);
  if (!paramCheck.valid) {
    throw new Error(`Invalid generator params: ${paramCheck.reason}`);
  }
  return gen.generate(params.seed, params.stage, params.generatorParams);
}
