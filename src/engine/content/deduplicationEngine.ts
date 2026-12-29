import type { ChallengeCandidate } from './schema';
import { canonicalJson, stableHash128 } from './seededRng';

export interface DeduplicationFingerprints {
  exactHash: string;
  normalizedText: string;
  normalizedTextHash: string;
  structuralFingerprint: string;
  parameterSignature: string;
}

export interface DeduplicationResult {
  allowed: boolean;
  levelFlagged: null | 1 | 2 | 3 | 4;
  requiresHumanReview: boolean;
  similarityScore: number;
  relatedChallengeIds: string[];
  reason?: string;
}

export function normalizeChallengeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractTrigrams(normalized: string): Set<string> {
  const padded = `  ${normalized}  `;
  const set = new Set<string>();
  for (let i = 0; i <= padded.length - 3; i += 1) {
    set.add(padded.slice(i, i + 3));
  }
  return set;
}

export function trigramSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  let inter = 0;
  for (const g of a) {
    if (b.has(g)) inter += 1;
  }
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

/**
 * Lightweight deterministic semantic token vector (TF cosine similarity) for
 * catching differently-worded text clones when external embedding APIs are absent.
 */
export function semanticCosineSimilarity(aNorm: string, bNorm: string): number {
  const stopWords = new Set(['the', 'is', 'in', 'of', 'to', 'a', 'an', 'and', 'or', 'for', 'that', 'this', 'with', 'are', 'be', 'must', 'all', 'every', 'which', 'what']);
  const stem = (w: string) =>
    w.length > 4 && w.endsWith('ies')
      ? `${w.slice(0, -3)}y`
      : w.length > 3 && w.endsWith('s') && !w.endsWith('ss')
        ? w.slice(0, -1)
        : w;
  const tokenize = (s: string) =>
    s
      .replace(/\b\d+\b/g, '<num>')
      .split(' ')
      .filter((t) => t.length > 1 && !stopWords.has(t))
      .map(stem);

  const tokensA = tokenize(aNorm);
  const tokensB = tokenize(bNorm);

  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const mapA = new Map<string, number>();
  const mapB = new Map<string, number>();
  for (const t of tokensA) mapA.set(t, (mapA.get(t) ?? 0) + 1);
  for (const t of tokensB) mapB.set(t, (mapB.get(t) ?? 0) + 1);

  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (const [k, v] of mapA) {
    magA += v * v;
    const vb = mapB.get(k);
    if (vb) dot += v * vb;
  }
  for (const v of mapB.values()) magB += v * v;
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

export function computeChallengeFingerprints(
  candidate: ChallengeCandidate
): DeduplicationFingerprints {
  const exactHash = stableHash128(
    canonicalJson({
      pillar: candidate.pillar,
      mechanicFamily: candidate.mechanicFamily,
      payload: candidate.payload,
      canonicalAnswer: candidate.solution.canonicalAnswer,
    })
  );

  const normalizedText = normalizeChallengeText(
    `${candidate.instruction} ${candidate.solution.explanation}`
  );
  const normalizedTextHash = stableHash128(`${candidate.pillar}::${normalizedText}`);
  const structuralFingerprint = stableHash128(
    `${candidate.pillar}::${candidate.mechanicFamily}::${candidate.structuralKey}`
  );

  return {
    exactHash,
    normalizedText,
    normalizedTextHash,
    structuralFingerprint,
    parameterSignature: candidate.parameterSignature,
  };
}

/**
 * In-memory 4-level deduplication index (mirrors PostgreSQL unique/trigram/
 * structural/pgvector indexes for fast batch worker and test execution).
 */
export class DeduplicationIndex {
  private readonly exactHashes = new Map<string, string>(); // exactHash -> challengeId
  private readonly structuralCounts = new Map<string, string[]>(); // structuralKey -> challengeIds
  private readonly textualItems: Array<{
    challengeId: string;
    pillar: string;
    normalizedText: string;
    trigrams: Set<string>;
  }> = [];

  constructor(
    private readonly config: {
      textualRejectThreshold?: number;
      semanticReviewThreshold?: number;
      maxStructuralPerStage?: number;
    } = {}
  ) {}

  get size(): number {
    return this.exactHashes.size;
  }

  check(candidate: ChallengeCandidate, fps: DeduplicationFingerprints): DeduplicationResult {
    // Level 1: Exact Hash (Hard Reject across ALL sources)
    const exactHit = this.exactHashes.get(fps.exactHash);
    if (exactHit) {
      return {
        allowed: false,
        levelFlagged: 1,
        requiresHumanReview: false,
        similarityScore: 1,
        relatedChallengeIds: [exactHit],
        reason: `L1 exact duplicate of ${exactHit}`,
      };
    }

    // Level 2 & 3: Textual Trigram & Semantic Similarity (applied to human & AI-assisted text challenges)
    if (candidate.source !== 'procedural') {
      const trigramThreshold = this.config.textualRejectThreshold ?? 0.88;
      const semanticThreshold = this.config.semanticReviewThreshold ?? 0.85;
      const candTrigrams = extractTrigrams(fps.normalizedText);

      for (const existing of this.textualItems) {
        if (existing.pillar !== candidate.pillar) continue;
        const trig = trigramSimilarity(candTrigrams, existing.trigrams);
        if (trig >= trigramThreshold) {
          return {
            allowed: false,
            levelFlagged: 2,
            requiresHumanReview: false,
            similarityScore: Number(trig.toFixed(3)),
            relatedChallengeIds: [existing.challengeId],
            reason: `L2 textual duplicate (${Math.round(trig * 100)}% trigram overlap with ${existing.challengeId})`,
          };
        }
        const sem = semanticCosineSimilarity(fps.normalizedText, existing.normalizedText);
        if (sem >= semanticThreshold) {
          return {
            allowed: true,
            levelFlagged: 3,
            requiresHumanReview: true,
            similarityScore: Number(sem.toFixed(3)),
            relatedChallengeIds: [existing.challengeId],
            reason: `L3 semantic near-duplicate (${Math.round(sem * 100)}% similarity with ${existing.challengeId})`,
          };
        }
      }
    }

    // Level 4: Structural Fingerprint density guard (allows controlled progression, caps runaway bloat)
    const structBucketKey = `${fps.structuralFingerprint}::s${candidate.assignedStage}`;
    const existingStruct = this.structuralCounts.get(structBucketKey) ?? [];
    const maxStruct = this.config.maxStructuralPerStage ?? 50000;
    if (existingStruct.length >= maxStruct) {
      return {
        allowed: false,
        levelFlagged: 4,
        requiresHumanReview: false,
        similarityScore: 1,
        relatedChallengeIds: existingStruct.slice(0, 3),
        reason: `L4 structural template cap reached (${maxStruct}) for ${candidate.templateId}`,
      };
    }

    return {
      allowed: true,
      levelFlagged: null,
      requiresHumanReview: false,
      similarityScore: 0,
      relatedChallengeIds: existingStruct.slice(-2),
    };
  }

  register(challengeId: string, candidate: ChallengeCandidate, fps: DeduplicationFingerprints): void {
    this.exactHashes.set(fps.exactHash, challengeId);
    const structBucketKey = `${fps.structuralFingerprint}::s${candidate.assignedStage}`;
    const list = this.structuralCounts.get(structBucketKey) ?? [];
    list.push(challengeId);
    this.structuralCounts.set(structBucketKey, list);

    if (candidate.source !== 'procedural') {
      this.textualItems.push({
        challengeId,
        pillar: candidate.pillar,
        normalizedText: fps.normalizedText,
        trigrams: extractTrigrams(fps.normalizedText),
      });
    }
  }
}
