import type { GameMode, Puzzle, WorldId } from '../types/puzzle';
import { computePuzzleStage } from './adaptiveDifficulty';
import {
  selectPersonalizedLevelSet,
  type PlayerPerformanceSignal,
} from './difficultyModel';

export type ExposureScope = 'campaign' | 'daily';

export interface AssignmentRecord {
  assignmentId: string;
  playerId: string;
  idempotencyKey: string;
  mode: GameMode;
  worldId?: WorldId;
  levelId?: string;
  levelNumber?: number;
  dailyKey?: string;
  status: 'active' | 'completed' | 'abandoned';
  puzzleIds: string[];
  difficultyStages: number[];
  currentIndex: number;
  attempts: Array<{
    puzzleId: string;
    selectedOptionId: string;
    isCorrect: boolean;
    responseTimeMs: number;
    pointsEarned: number;
  }>;
  sessionScore: number;
  recycledCount: number;
  exhaustionTier: string;
  createdAt: string;
  completedAt?: string;
}

export interface ExposureRecord {
  playerId: string;
  puzzleId: string;
  scope: ExposureScope;
  worldId?: WorldId;
  levelId?: string;
  sessionId: string;
  assignmentId: string;
  firstServedAt: string;
  lastServedAt: string;
  serveCount: number;
  difficultyStage: number;
  category: string;
}

export interface CompletionRecord {
  completionId: string;
  playerId: string;
  puzzleId: string;
  assignmentId: string;
  sessionId: string;
  levelId?: string;
  worldId?: WorldId;
  scope: ExposureScope;
  attemptStatus: 'answered' | 'abandoned';
  isCorrect: boolean;
  selectedOptionId: string;
  responseTimeMs: number;
  attemptNumber: number;
  difficultyStage: number;
  category: string;
  completedAt: string;
}

export interface PlayerRecord {
  playerId: string;
  isGuest: boolean;
  migratedToUid?: string;
  xp: number;
  skillIndex: number;
  categoryStats: Record<string, { played: number; correct: number }>;
  createdAt: string;
  updatedAt: string;
}

/**
 * Transactional persistence adapter implemented by:
 * 1. FirestoreAssignmentBackend (production Cloud Run + Firestore Enterprise `outlier-db`)
 * 2. InMemoryAssignmentBackend (fast deterministic automated acceptance tests)
 */
export interface TransactionalBackend {
  runTransaction<T>(fn: (tx: TransactionContext) => Promise<T>): Promise<T>;
}

export interface TransactionContext {
  getPlayer(playerId: string): Promise<PlayerRecord | null>;
  savePlayer(player: PlayerRecord): Promise<void>;
  findAssignmentByIdempotency(playerId: string, idempotencyKey: string): Promise<AssignmentRecord | null>;
  findActiveLevelAssignment(playerId: string, levelId: string): Promise<AssignmentRecord | null>;
  getAssignment(assignmentId: string): Promise<AssignmentRecord | null>;
  saveAssignment(assignment: AssignmentRecord): Promise<void>;
  listExposures(playerId: string, scope: ExposureScope): Promise<ExposureRecord[]>;
  saveExposure(exposure: ExposureRecord): Promise<void>;
  listRecentCompletions(playerId: string, limit: number): Promise<CompletionRecord[]>;
  saveCompletion(completion: CompletionRecord): Promise<void>;
  listAllPlayerAssignments(playerId: string): Promise<AssignmentRecord[]>;
}

export interface CreateAssignmentInput {
  playerId: string;
  isGuest: boolean;
  idempotencyKey: string;
  action: 'start' | 'replay' | 'resume';
  mode: GameMode;
  worldId?: WorldId;
  levelId?: string;
  levelNumber?: number;
  dailyKey?: string;
  count: number;
  catalog: readonly Puzzle[];
  dailyPuzzles?: readonly Puzzle[];
}

export class PersonalizedAssignmentService {
  constructor(private readonly backend: TransactionalBackend) {}

  private buildPerformanceSignal(
    player: PlayerRecord | null,
    recent: CompletionRecord[]
  ): PlayerPerformanceSignal {
    const answered = recent.filter((c) => c.attemptStatus === 'answered');
    const abandoned = recent.filter((c) => c.attemptStatus === 'abandoned');
    const recentAccuracy =
      answered.length >= 2
        ? Math.round((answered.filter((c) => c.isCorrect).length / answered.length) * 100)
        : null;
    const avgResponseMs =
      answered.length >= 2
        ? Math.round(answered.reduce((s, c) => s + c.responseTimeMs, 0) / answered.length)
        : null;

    let consecutiveCorrect = 0;
    let recentMistakes = 0;
    for (const c of answered) {
      if (c.isCorrect) consecutiveCorrect += 1;
      else break;
    }
    for (const c of answered.slice(0, 6)) {
      if (!c.isCorrect) recentMistakes += 1;
    }

    return {
      recentAccuracy,
      avgResponseMs,
      consecutiveCorrect,
      recentMistakes,
      abandonmentRate: recent.length > 0 ? abandoned.length / recent.length : 0,
      categoryAccuracy: player?.categoryStats ?? {},
    };
  }

  /**
   * Atomically creates or returns an idempotent personalized question assignment.
   * - Idempotent on (playerId, idempotencyKey)
   * - Prevents concurrent competing active assignments for the same level
   * - Isolates Daily Challenge scope ('daily') from Campaign exposure history ('campaign')
   */
  async createOrGetAssignment(input: CreateAssignmentInput): Promise<AssignmentRecord> {
    return this.backend.runTransaction(async (tx) => {
      const now = new Date().toISOString();

      // 1. Idempotency check (retry-safe & concurrency-safe)
      const byKey = await tx.findAssignmentByIdempotency(input.playerId, input.idempotencyKey);
      if (byKey) return byKey;

      // Ensure player record exists
      let player = await tx.getPlayer(input.playerId);
      if (!player) {
        player = {
          playerId: input.playerId,
          isGuest: input.isGuest,
          xp: 0,
          skillIndex: 1.5,
          categoryStats: {},
          createdAt: now,
          updatedAt: now,
        };
        await tx.savePlayer(player);
      }

      // 2. For Journey start/resume: return existing active assignment for this level if present
      if (input.mode === 'journey' && input.levelId) {
        const existingActive = await tx.findActiveLevelAssignment(input.playerId, input.levelId);
        if (existingActive) {
          if (input.action === 'resume' || input.action === 'start') {
            return existingActive;
          }
          // On explicit 'replay', close any prior unfinished assignment before issuing a fresh one
          if (input.action === 'replay') {
            await tx.saveAssignment({ ...existingActive, status: 'abandoned' });
          }
        }
      }

      const scope: ExposureScope = input.mode === 'daily' ? 'daily' : 'campaign';
      const assignmentId = `asgn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

      let chosenPuzzles: Puzzle[] = [];
      let stages: number[] = [];
      let recycledCount = 0;
      let exhaustionTier = 'daily-shared';

      if (input.mode === 'daily' && input.dailyPuzzles) {
        // Shared global Daily Outlier — identical for all players, isolated from campaign scope
        chosenPuzzles = [...input.dailyPuzzles];
        stages = chosenPuzzles.map((p) => computePuzzleStage(p));
      } else {
        const exposures = await tx.listExposures(input.playerId, 'campaign');
        const exposedSet = new Set(exposures.map((e) => e.puzzleId));
        const exposureTimestamps = new Map(
          exposures.map((e) => [e.puzzleId, Date.parse(e.lastServedAt)])
        );

        const recentCompletions = await tx.listRecentCompletions(input.playerId, 15);
        const recentPuzzleIds = new Set(recentCompletions.slice(0, 6).map((c) => c.puzzleId));
        const perf = this.buildPerformanceSignal(player, recentCompletions);

        const selection = selectPersonalizedLevelSet({
          catalog: input.catalog,
          exposedCampaignIds: exposedSet,
          exposureTimestamps,
          recentAssignmentPuzzleIds: recentPuzzleIds,
          worldId: input.worldId ?? 'observation',
          levelNumber: input.levelNumber ?? 1,
          count: input.count,
          performance: perf,
        });

        chosenPuzzles = selection.puzzles;
        stages = selection.stages;
        recycledCount = selection.recycledCount;
        exhaustionTier = selection.exhaustionTier;
      }

      const assignment: AssignmentRecord = {
        assignmentId,
        playerId: input.playerId,
        idempotencyKey: input.idempotencyKey,
        mode: input.mode,
        worldId: input.worldId,
        levelId: input.levelId,
        levelNumber: input.levelNumber,
        dailyKey: input.dailyKey,
        status: 'active',
        puzzleIds: chosenPuzzles.map((p) => p.id),
        difficultyStages: stages,
        currentIndex: 0,
        attempts: [],
        sessionScore: 0,
        recycledCount,
        exhaustionTier,
        createdAt: now,
      };

      await tx.saveAssignment(assignment);

      // Atomically record question exposures under the appropriate scope ('campaign' vs 'daily')
      const existingExposures = await tx.listExposures(input.playerId, scope);
      const expMap = new Map(existingExposures.map((e) => [e.puzzleId, e]));

      for (let i = 0; i < chosenPuzzles.length; i += 1) {
        const p = chosenPuzzles[i];
        const prev = expMap.get(p.id);
        await tx.saveExposure({
          playerId: input.playerId,
          puzzleId: p.id,
          scope,
          worldId: input.worldId ?? p.worldId,
          levelId: input.levelId,
          sessionId: assignmentId,
          assignmentId,
          firstServedAt: prev?.firstServedAt ?? now,
          lastServedAt: now,
          serveCount: (prev?.serveCount ?? 0) + 1,
          difficultyStage: stages[i],
          category: p.family,
        });
      }

      return assignment;
    });
  }

  async recordAttempt(input: {
    playerId: string;
    assignmentId: string;
    puzzleId: string;
    selectedOptionId: string;
    isCorrect: boolean;
    responseTimeMs: number;
    pointsEarned: number;
    difficultyStage: number;
    category: string;
    attemptStatus?: 'answered' | 'abandoned';
  }): Promise<AssignmentRecord | null> {
    return this.backend.runTransaction(async (tx) => {
      const assignment = await tx.getAssignment(input.assignmentId);
      if (!assignment || assignment.playerId !== input.playerId) return null;

      const now = new Date().toISOString();
      const scope: ExposureScope = assignment.mode === 'daily' ? 'daily' : 'campaign';
      const attemptNumber = assignment.attempts.filter((a) => a.puzzleId === input.puzzleId).length + 1;

      await tx.saveCompletion({
        completionId: `cmp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        playerId: input.playerId,
        puzzleId: input.puzzleId,
        assignmentId: assignment.assignmentId,
        sessionId: assignment.assignmentId,
        levelId: assignment.levelId,
        worldId: assignment.worldId,
        scope,
        attemptStatus: input.attemptStatus ?? 'answered',
        isCorrect: input.isCorrect,
        selectedOptionId: input.selectedOptionId,
        responseTimeMs: input.responseTimeMs,
        attemptNumber,
        difficultyStage: input.difficultyStage,
        category: input.category,
        completedAt: now,
      });

      const nextAttempts = [
        ...assignment.attempts,
        {
          puzzleId: input.puzzleId,
          selectedOptionId: input.selectedOptionId,
          isCorrect: input.isCorrect,
          responseTimeMs: input.responseTimeMs,
          pointsEarned: input.pointsEarned,
        },
      ];
      const nextIndex = Math.min(assignment.puzzleIds.length, assignment.currentIndex + 1);
      const isDone = nextIndex >= assignment.puzzleIds.length;

      const updated: AssignmentRecord = {
        ...assignment,
        attempts: nextAttempts,
        currentIndex: nextIndex,
        sessionScore: assignment.sessionScore + input.pointsEarned,
        status: isDone ? 'completed' : 'active',
        completedAt: isDone ? now : undefined,
      };
      await tx.saveAssignment(updated);

      // Update player category stats for adaptive difficulty
      const player = await tx.getPlayer(input.playerId);
      if (player) {
        const cat = player.categoryStats[input.category] ?? { played: 0, correct: 0 };
        player.categoryStats[input.category] = {
          played: cat.played + 1,
          correct: cat.correct + (input.isCorrect ? 1 : 0),
        };
        player.updatedAt = now;
        await tx.savePlayer(player);
      }

      return updated;
    });
  }

  /**
   * Atomically migrates a guest player's entire exposure history, completion
   * records, assignments, and category stats into an authenticated account UID.
   */
  async migrateGuestToAccount(params: {
    guestPlayerId: string;
    authenticatedUid: string;
  }): Promise<{ migratedExposures: number; migratedAssignments: number }> {
    const { guestPlayerId, authenticatedUid } = params;
    if (guestPlayerId === authenticatedUid) {
      return { migratedExposures: 0, migratedAssignments: 0 };
    }

    return this.backend.runTransaction(async (tx) => {
      const now = new Date().toISOString();
      const guest = await tx.getPlayer(guestPlayerId);
      let target = await tx.getPlayer(authenticatedUid);

      if (!target) {
        target = {
          playerId: authenticatedUid,
          isGuest: false,
          xp: guest?.xp ?? 0,
          skillIndex: guest?.skillIndex ?? 1.5,
          categoryStats: { ...(guest?.categoryStats ?? {}) },
          createdAt: now,
          updatedAt: now,
        };
      } else if (guest) {
        target.xp = Math.max(target.xp, guest.xp);
        for (const [cat, stats] of Object.entries(guest.categoryStats)) {
          const prev = target.categoryStats[cat] ?? { played: 0, correct: 0 };
          target.categoryStats[cat] = {
            played: prev.played + stats.played,
            correct: prev.correct + stats.correct,
          };
        }
        target.updatedAt = now;
      }
      await tx.savePlayer(target);

      // Merge campaign & daily exposures without losing earliest firstServedAt
      let migratedExposures = 0;
      for (const scope of ['campaign', 'daily'] as ExposureScope[]) {
        const guestExps = await tx.listExposures(guestPlayerId, scope);
        const targetExps = await tx.listExposures(authenticatedUid, scope);
        const targetMap = new Map(targetExps.map((e) => [e.puzzleId, e]));

        for (const gExp of guestExps) {
          const tExp = targetMap.get(gExp.puzzleId);
          await tx.saveExposure({
            ...gExp,
            playerId: authenticatedUid,
            firstServedAt:
              tExp && tExp.firstServedAt < gExp.firstServedAt
                ? tExp.firstServedAt
                : gExp.firstServedAt,
            lastServedAt:
              tExp && tExp.lastServedAt > gExp.lastServedAt
                ? tExp.lastServedAt
                : gExp.lastServedAt,
            serveCount: (tExp?.serveCount ?? 0) + gExp.serveCount,
          });
          migratedExposures += 1;
        }
      }

      // Re-home assignments
      const guestAssignments = await tx.listAllPlayerAssignments(guestPlayerId);
      for (const asgn of guestAssignments) {
        await tx.saveAssignment({
          ...asgn,
          playerId: authenticatedUid,
        });
      }

      if (guest) {
        await tx.savePlayer({
          ...guest,
          migratedToUid: authenticatedUid,
          updatedAt: now,
        });
      }

      return {
        migratedExposures,
        migratedAssignments: guestAssignments.length,
      };
    });
  }
}

/**
 * Serialized in-memory transactional backend for unit & concurrency tests.
 * Uses an async mutex queue so simultaneous runTransaction() calls execute
 * strictly atomically (matching Firestore / PostgreSQL serializable transactions).
 */
export class InMemoryTransactionalBackend implements TransactionalBackend {
  private players = new Map<string, PlayerRecord>();
  private assignments = new Map<string, AssignmentRecord>();
  private exposures = new Map<string, ExposureRecord>();
  private completions: CompletionRecord[] = [];
  private lock: Promise<void> = Promise.resolve();

  async runTransaction<T>(fn: (tx: TransactionContext) => Promise<T>): Promise<T> {
    let release!: () => void;
    const prev = this.lock;
    this.lock = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;

    const tx: TransactionContext = {
      getPlayer: async (playerId) => {
        const p = this.players.get(playerId);
        return p ? structuredClone(p) : null;
      },
      savePlayer: async (player) => {
        this.players.set(player.playerId, structuredClone(player));
      },
      findAssignmentByIdempotency: async (playerId, key) => {
        for (const a of this.assignments.values()) {
          if (a.playerId === playerId && a.idempotencyKey === key) return structuredClone(a);
        }
        return null;
      },
      findActiveLevelAssignment: async (playerId, levelId) => {
        for (const a of this.assignments.values()) {
          if (a.playerId === playerId && a.levelId === levelId && a.status === 'active') {
            return structuredClone(a);
          }
        }
        return null;
      },
      getAssignment: async (id) => {
        const a = this.assignments.get(id);
        return a ? structuredClone(a) : null;
      },
      saveAssignment: async (a) => {
        this.assignments.set(a.assignmentId, structuredClone(a));
      },
      listExposures: async (playerId, scope) => {
        return Array.from(this.exposures.values())
          .filter((e) => e.playerId === playerId && e.scope === scope)
          .map((e) => structuredClone(e));
      },
      saveExposure: async (e) => {
        this.exposures.set(`${e.playerId}::${e.scope}::${e.puzzleId}`, structuredClone(e));
      },
      listRecentCompletions: async (playerId, limit) => {
        return this.completions
          .filter((c) => c.playerId === playerId)
          .slice(-limit)
          .reverse()
          .map((c) => structuredClone(c));
      },
      saveCompletion: async (c) => {
        this.completions.push(structuredClone(c));
      },
      listAllPlayerAssignments: async (playerId) => {
        return Array.from(this.assignments.values())
          .filter((a) => a.playerId === playerId)
          .map((a) => structuredClone(a));
      },
    };

    try {
      return await fn(tx);
    } finally {
      release();
    }
  }
}
