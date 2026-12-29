import type { Puzzle, ValidationStatus } from '../types/puzzle';

export interface PuzzleValidationIssue {
  puzzleId: string;
  severity: 'error' | 'warning';
  code:
    | 'MISSING_ID'
    | 'DUPLICATE_ID'
    | 'INVALID_PROMPT'
    | 'INVALID_EXPLANATION'
    | 'INVALID_OPTIONS'
    | 'INVALID_CORRECT_ANSWER'
    | 'MISSING_VISUAL'
    | 'EXACT_DUPLICATE'
    | 'NEAR_DUPLICATE';
  message: string;
  relatedPuzzleId?: string;
}

export interface LibraryValidationReport {
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  validCount: number;
  exactDuplicates: number;
  nearDuplicates: number;
  issues: PuzzleValidationIssue[];
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(value: string): Set<string> {
  return new Set(normalizeText(value).split(' ').filter((w) => w.length > 1));
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Computes a deterministic fingerprint combining normalized prompt, premise,
 * option labels (or serialized SVG visual specs), and correct answer labels.
 */
export function computePuzzleFingerprint(puzzle: Puzzle): string {
  const promptPart = normalizeText(puzzle.prompt);
  const premisePart = puzzle.premise ? normalizeText(puzzle.premise) : '';
  const optionsPart = [...puzzle.options]
    .map((o) =>
      o.visual
        ? `v:${JSON.stringify(o.visual)}`
        : `t:${normalizeText(o.label)}`
    )
    .sort()
    .join('|');
  return `${puzzle.family}::${puzzle.layout}::${promptPart}::${premisePart}::${optionsPart}`;
}

/**
 * Semantic structural template signature: strips concrete numbers and specific
 * option values to detect identical reasoning problems disguised with swapped
 * numbers or labels.
 */
export function computeSemanticTemplateSignature(puzzle: Puzzle): string {
  const skeletonPrompt = normalizeText(puzzle.prompt).replace(/\b\d+\b/g, '<N>');
  const skeletonPremise = puzzle.premise
    ? normalizeText(puzzle.premise).replace(/\b\d+\b/g, '<N>')
    : '';
  return `${puzzle.family}::${puzzle.layout}::${puzzle.type}::${skeletonPrompt}::${skeletonPremise}`;
}

export function validateSinglePuzzle(puzzle: Puzzle): PuzzleValidationIssue[] {
  const issues: PuzzleValidationIssue[] = [];
  const id = puzzle.id?.trim() || '(missing)';

  if (!puzzle.id || !puzzle.id.trim()) {
    issues.push({ puzzleId: id, severity: 'error', code: 'MISSING_ID', message: 'Puzzle ID is required.' });
  }
  if (!puzzle.prompt || puzzle.prompt.trim().length < 10) {
    issues.push({
      puzzleId: id,
      severity: 'error',
      code: 'INVALID_PROMPT',
      message: 'Prompt must be at least 10 characters.',
    });
  }
  if (!puzzle.explanation || puzzle.explanation.trim().length < 15) {
    issues.push({
      puzzleId: id,
      severity: 'error',
      code: 'INVALID_EXPLANATION',
      message: 'Explanation must clearly explain the rule (>= 15 chars).',
    });
  }
  if (!Array.isArray(puzzle.options) || puzzle.options.length < 4) {
    issues.push({
      puzzleId: id,
      severity: 'error',
      code: 'INVALID_OPTIONS',
      message: 'Puzzle must define at least 4 options.',
    });
  } else {
    const optIds = new Set(puzzle.options.map((o) => o.id));
    if (optIds.size !== puzzle.options.length) {
      issues.push({
        puzzleId: id,
        severity: 'error',
        code: 'INVALID_OPTIONS',
        message: 'Option IDs within a puzzle must be unique.',
      });
    }
    if (!Array.isArray(puzzle.correctOptionIds) || puzzle.correctOptionIds.length === 0) {
      issues.push({
        puzzleId: id,
        severity: 'error',
        code: 'INVALID_CORRECT_ANSWER',
        message: 'At least one valid correctOptionId is required.',
      });
    } else {
      for (const cid of puzzle.correctOptionIds) {
        if (!optIds.has(cid)) {
          issues.push({
            puzzleId: id,
            severity: 'error',
            code: 'INVALID_CORRECT_ANSWER',
            message: `correctOptionId "${cid}" does not match any option.`,
          });
        }
      }
    }

    if (puzzle.family === 'SEE') {
      const missingVisual = puzzle.options.some((o) => !o.visual);
      if (missingVisual) {
        issues.push({
          puzzleId: id,
          severity: 'error',
          code: 'MISSING_VISUAL',
          message: 'SEE puzzles must include a visual spec on every option.',
        });
      }
    }
  }

  return issues;
}

/**
 * Validates an entire puzzle library, detecting duplicate IDs, exact content
 * fingerprint duplicates, and high-similarity near-duplicates.
 */
export function validatePuzzleLibrary(puzzles: readonly Puzzle[]): LibraryValidationReport {
  const issues: PuzzleValidationIssue[] = [];
  const seenIds = new Set<string>();
  const seenFingerprints = new Map<string, string>();
  const tokenIndex: Array<{ id: string; family: string; tokens: Set<string> }> = [];

  let approved = 0;
  let pending = 0;
  let rejected = 0;
  let validCount = 0;
  let exactDuplicates = 0;
  let nearDuplicates = 0;

  for (const puzzle of puzzles) {
    const status: ValidationStatus = puzzle.validationStatus ?? 'approved';
    if (status === 'approved') approved += 1;
    else if (status === 'pending') pending += 1;
    else rejected += 1;

    const singleIssues = validateSinglePuzzle(puzzle);
    issues.push(...singleIssues);

    let hasError = singleIssues.some((i) => i.severity === 'error');

    if (seenIds.has(puzzle.id)) {
      hasError = true;
      issues.push({
        puzzleId: puzzle.id,
        severity: 'error',
        code: 'DUPLICATE_ID',
        message: `Duplicate puzzle ID "${puzzle.id}".`,
      });
    } else {
      seenIds.add(puzzle.id);
    }

    const fp = computePuzzleFingerprint(puzzle);
    const existingFpOwner = seenFingerprints.get(fp);
    if (existingFpOwner) {
      hasError = true;
      exactDuplicates += 1;
      issues.push({
        puzzleId: puzzle.id,
        severity: 'error',
        code: 'EXACT_DUPLICATE',
        message: `Exact duplicate of puzzle "${existingFpOwner}".`,
        relatedPuzzleId: existingFpOwner,
      });
    } else {
      seenFingerprints.set(fp, puzzle.id);
    }

    // Near-duplicate text similarity check for non-visual puzzles
    if (puzzle.family !== 'SEE') {
      const combined = `${puzzle.prompt} ${puzzle.premise ?? ''} ${puzzle.options.map((o) => o.label).join(' ')}`;
      const tokens = tokenize(combined);
      for (const prev of tokenIndex) {
        if (prev.family === puzzle.family && jaccardSimilarity(tokens, prev.tokens) >= 0.85) {
          nearDuplicates += 1;
          issues.push({
            puzzleId: puzzle.id,
            severity: 'warning',
            code: 'NEAR_DUPLICATE',
            message: `High text similarity (>=85%) with "${prev.id}" — review before approval.`,
            relatedPuzzleId: prev.id,
          });
          break;
        }
      }
      tokenIndex.push({ id: puzzle.id, family: puzzle.family, tokens });
    }

    if (!hasError) {
      validCount += 1;
    }
  }

  return {
    total: puzzles.length,
    approved,
    pending,
    rejected,
    validCount,
    exactDuplicates,
    nearDuplicates,
    issues,
  };
}
