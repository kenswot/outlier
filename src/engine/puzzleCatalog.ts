import { PUZZLES as BUILTIN_PUZZLES } from '../data/puzzles';
import type { Difficulty, Puzzle, ValidationStatus, WorldId } from '../types/puzzle';
import {
  computePuzzleFingerprint,
  validatePuzzleLibrary,
  validateSinglePuzzle,
  type PuzzleValidationIssue,
} from './contentValidator';
import { ESTIMATED_SOLVE_SEC } from './timingConfig';

const CUSTOM_PUZZLES_KEY = 'outlier.custom_puzzles.v1';
const STATUS_OVERRIDES_KEY = 'outlier.status_overrides.v1';

export interface BulkImportSummary {
  imported: number;
  rejected: number;
  duplicates: number;
  issues: PuzzleValidationIssue[];
}

/**
 * Indexed puzzle catalog service supporting O(1) lookups, filtered slice queries
 * (ready to be backed by PostgreSQL/Supabase at 5,000+ puzzles without loading
 * the entire library into the mobile UI), and internal admin CRUD + bulk imports.
 */
class PuzzleCatalogService {
  private loadCustomPuzzles(): Puzzle[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(CUSTOM_PUZZLES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Puzzle[]) : [];
    } catch {
      return [];
    }
  }

  private saveCustomPuzzles(puzzles: Puzzle[]): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CUSTOM_PUZZLES_KEY, JSON.stringify(puzzles));
    } catch {
      // Ignore storage errors
    }
  }

  private loadStatusOverrides(): Record<string, ValidationStatus> {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem(STATUS_OVERRIDES_KEY);
      if (!raw) return {};
      return JSON.parse(raw) as Record<string, ValidationStatus>;
    } catch {
      return {};
    }
  }

  private saveStatusOverrides(map: Record<string, ValidationStatus>): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STATUS_OVERRIDES_KEY, JSON.stringify(map));
    } catch {
      // Ignore
    }
  }

  getAllPuzzles(): Puzzle[] {
    const overrides = this.loadStatusOverrides();
    const custom = this.loadCustomPuzzles();
    const merged = [...BUILTIN_PUZZLES, ...custom].map((p) => ({
      ...p,
      validationStatus: overrides[p.id] ?? p.validationStatus ?? 'approved',
      fingerprint: p.fingerprint ?? computePuzzleFingerprint(p),
    }));
    return merged;
  }

  getApprovedPuzzles(): Puzzle[] {
    return this.getAllPuzzles().filter((p) => (p.validationStatus ?? 'approved') === 'approved');
  }

  getById(id: string): Puzzle | undefined {
    return this.getAllPuzzles().find((p) => p.id === id);
  }

  queryIndex(filter: {
    worldId?: WorldId;
    difficulty?: Difficulty;
    status?: ValidationStatus;
    search?: string;
    limit?: number;
    offset?: number;
  }): { items: Puzzle[]; total: number } {
    const all = this.getAllPuzzles();
    const q = filter.search?.trim().toLowerCase() ?? '';
    const filtered = all.filter((p) => {
      if (filter.worldId && p.worldId !== filter.worldId) return false;
      if (filter.difficulty && p.difficulty !== filter.difficulty) return false;
      if (filter.status && (p.validationStatus ?? 'approved') !== filter.status) return false;
      if (q) {
        const hay = `${p.id} ${p.prompt} ${p.ruleTag} ${p.type} ${p.options.map((o) => o.label).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const start = filter.offset ?? 0;
    const end = filter.limit ? start + filter.limit : filtered.length;
    return { items: filtered.slice(start, end), total: filtered.length };
  }

  setValidationStatus(puzzleId: string, status: ValidationStatus): void {
    const overrides = this.loadStatusOverrides();
    overrides[puzzleId] = status;
    this.saveStatusOverrides(overrides);
  }

  addPuzzle(candidate: Puzzle): { ok: boolean; issues: PuzzleValidationIssue[] } {
    const existing = this.getAllPuzzles();
    const enriched: Puzzle = {
      ...candidate,
      category: candidate.category ?? candidate.worldId,
      subcategory: candidate.subcategory ?? candidate.type,
      estimatedTimeSec: candidate.estimatedTimeSec ?? ESTIMATED_SOLVE_SEC[candidate.difficulty],
      validationStatus: candidate.validationStatus ?? 'pending',
      fingerprint: computePuzzleFingerprint(candidate),
    };

    const issues = validateSinglePuzzle(enriched);
    if (existing.some((p) => p.id === enriched.id)) {
      issues.push({
        puzzleId: enriched.id,
        severity: 'error',
        code: 'DUPLICATE_ID',
        message: `Puzzle ID "${enriched.id}" already exists.`,
      });
    }
    const dup = existing.find((p) => (p.fingerprint ?? computePuzzleFingerprint(p)) === enriched.fingerprint);
    if (dup) {
      issues.push({
        puzzleId: enriched.id,
        severity: 'error',
        code: 'EXACT_DUPLICATE',
        message: `Duplicate content matches existing puzzle "${dup.id}".`,
        relatedPuzzleId: dup.id,
      });
    }

    if (issues.some((i) => i.severity === 'error')) {
      return { ok: false, issues };
    }

    const custom = this.loadCustomPuzzles();
    this.saveCustomPuzzles([...custom, enriched]);
    return { ok: true, issues };
  }

  /**
   * Bulk import structured JSON (array of Puzzle) or CSV
   * CSV columns: id,worldId,family,difficulty,layout,type,ruleTag,prompt,optA,optB,optC,optD,correctId,explanation
   */
  bulkImport(rawText: string, format: 'json' | 'csv'): BulkImportSummary {
    const candidates: Puzzle[] = [];
    const parseIssues: PuzzleValidationIssue[] = [];

    if (format === 'json') {
      try {
        const parsed = JSON.parse(rawText);
        if (Array.isArray(parsed)) {
          candidates.push(...(parsed as Puzzle[]));
        } else {
          parseIssues.push({
            puzzleId: 'import',
            severity: 'error',
            code: 'INVALID_OPTIONS',
            message: 'JSON root must be an array of puzzle objects.',
          });
        }
      } catch {
        parseIssues.push({
          puzzleId: 'import',
          severity: 'error',
          code: 'INVALID_OPTIONS',
          message: 'Invalid JSON syntax.',
        });
      }
    } else {
      const lines = rawText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const dataLines = lines[0]?.toLowerCase().startsWith('id,') ? lines.slice(1) : lines;
      for (const line of dataLines) {
        const cols = line.split(',').map((c) => c.trim());
        if (cols.length < 14) {
          parseIssues.push({
            puzzleId: cols[0] || 'csv-row',
            severity: 'error',
            code: 'INVALID_OPTIONS',
            message: 'CSV row requires 14 columns.',
          });
          continue;
        }
        const [id, worldId, family, difficulty, layout, type, ruleTag, prompt, a, b, c, d, correctId, explanation] =
          cols;
        candidates.push({
          id,
          worldId: worldId as WorldId,
          family: family as Puzzle['family'],
          difficulty: difficulty as Difficulty,
          layout: layout as Puzzle['layout'],
          type,
          ruleTag,
          prompt,
          options: [
            { id: 'a', label: a, proofLabel: a },
            { id: 'b', label: b, proofLabel: b },
            { id: 'c', label: c, proofLabel: c },
            { id: 'd', label: d, proofLabel: d },
          ],
          correctOptionIds: [correctId],
          explanation,
          validationStatus: 'pending',
        });
      }
    }

    let imported = 0;
    let rejected = parseIssues.length;
    let duplicates = 0;
    const issues = [...parseIssues];

    for (const cand of candidates) {
      const res = this.addPuzzle(cand);
      if (res.ok) {
        imported += 1;
      } else {
        rejected += 1;
        if (res.issues.some((i) => i.code === 'EXACT_DUPLICATE' || i.code === 'DUPLICATE_ID')) {
          duplicates += 1;
        }
      }
      issues.push(...res.issues);
    }

    return { imported, rejected, duplicates, issues };
  }

  getValidationReport() {
    return validatePuzzleLibrary(this.getAllPuzzles());
  }
}

export const puzzleCatalog = new PuzzleCatalogService();
