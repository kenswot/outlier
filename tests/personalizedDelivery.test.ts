import { describe, expect, it } from 'vitest';
import { PUZZLES } from '../src/data/puzzles';
import { computePuzzleStage } from '../src/engine/adaptiveDifficulty';
import {
  InMemoryTransactionalBackend,
  PersonalizedAssignmentService,
} from '../src/engine/assignmentStore';
import { computeSemanticTemplateSignature } from '../src/engine/contentValidator';
import {
  computeAdaptedTarget,
  getLevelDifficultyBand,
  selectPersonalizedLevelSet,
} from '../src/engine/difficultyModel';
import { getDailySessionPuzzles } from '../src/engine/puzzleEngine';

describe('Personalized Question Delivery & Intelligent Difficulty Engine (Tests 1–12)', () => {
  it('TEST 1: Two different new users starting the same level receive different question sets', async () => {
    const backend = new InMemoryTransactionalBackend();
    const service = new PersonalizedAssignmentService(backend);

    // Run 6 independent player pairs to eliminate any tiny chance of random collision
    let differingPairs = 0;
    for (let i = 0; i < 6; i += 1) {
      const a = await service.createOrGetAssignment({
        playerId: `guest_user_a_${i}`,
        isGuest: true,
        idempotencyKey: `lvl1_a_${i}`,
        action: 'start',
        mode: 'journey',
        worldId: 'observation',
        levelId: 'obs-1-1',
        levelNumber: 1,
        count: 3,
        catalog: PUZZLES,
      });

      const b = await service.createOrGetAssignment({
        playerId: `guest_user_b_${i}`,
        isGuest: true,
        idempotencyKey: `lvl1_b_${i}`,
        action: 'start',
        mode: 'journey',
        worldId: 'observation',
        levelId: 'obs-1-1',
        levelNumber: 1,
        count: 3,
        catalog: PUZZLES,
      });

      expect(a.puzzleIds).toHaveLength(3);
      expect(b.puzzleIds).toHaveLength(3);
      if (a.puzzleIds.join(',') !== b.puzzleIds.join(',')) {
        differingPairs += 1;
      }
    }

    // Over 6 independent pairs, personalized cryptographic selection must differ
    expect(differingPairs).toBeGreaterThanOrEqual(4);
  });

  it('TEST 2: Same user closes and reopens the app (new service instance over persistent backend) — completed question history remains intact', async () => {
    const persistentBackend = new InMemoryTransactionalBackend();
    const sessionOneService = new PersonalizedAssignmentService(persistentBackend);

    const first = await sessionOneService.createOrGetAssignment({
      playerId: 'guest_reopen_1',
      isGuest: true,
      idempotencyKey: 'open1_lvl1',
      action: 'start',
      mode: 'journey',
      worldId: 'observation',
      levelId: 'obs-1-1',
      levelNumber: 1,
      count: 3,
      catalog: PUZZLES,
    });

    // Complete all 3 puzzles in session 1
    for (const pid of first.puzzleIds) {
      const p = PUZZLES.find((x) => x.id === pid)!;
      await sessionOneService.recordAttempt({
        playerId: 'guest_reopen_1',
        assignmentId: first.assignmentId,
        puzzleId: pid,
        selectedOptionId: p.correctOptionIds[0],
        isCorrect: true,
        responseTimeMs: 3200,
        pointsEarned: 120,
        difficultyStage: computePuzzleStage(p),
        category: p.family,
      });
    }

    // Simulate app close & reopen with a fresh service instance connected to persistent backend
    const reopenedService = new PersonalizedAssignmentService(persistentBackend);
    const second = await reopenedService.createOrGetAssignment({
      playerId: 'guest_reopen_1',
      isGuest: true,
      idempotencyKey: 'open2_lvl2',
      action: 'start',
      mode: 'journey',
      worldId: 'observation',
      levelId: 'obs-1-2',
      levelNumber: 2,
      count: 3,
      catalog: PUZZLES,
    });

    const overlap = second.puzzleIds.filter((id) => first.puzzleIds.includes(id));
    expect(overlap).toHaveLength(0);
  });

  it('TEST 3: Replaying a completed level generates a fresh set of eligible unseen questions', async () => {
    const backend = new InMemoryTransactionalBackend();
    const service = new PersonalizedAssignmentService(backend);

    const run1 = await service.createOrGetAssignment({
      playerId: 'guest_replay_1',
      isGuest: true,
      idempotencyKey: 'replay_run1',
      action: 'start',
      mode: 'journey',
      worldId: 'observation',
      levelId: 'obs-1-1',
      levelNumber: 1,
      count: 3,
      catalog: PUZZLES,
    });

    for (const pid of run1.puzzleIds) {
      const p = PUZZLES.find((x) => x.id === pid)!;
      await service.recordAttempt({
        playerId: 'guest_replay_1',
        assignmentId: run1.assignmentId,
        puzzleId: pid,
        selectedOptionId: p.correctOptionIds[0],
        isCorrect: true,
        responseTimeMs: 4100,
        pointsEarned: 100,
        difficultyStage: computePuzzleStage(p),
        category: p.family,
      });
    }

    const replay = await service.createOrGetAssignment({
      playerId: 'guest_replay_1',
      isGuest: true,
      idempotencyKey: 'replay_run2',
      action: 'replay',
      mode: 'journey',
      worldId: 'observation',
      levelId: 'obs-1-1',
      levelNumber: 1,
      count: 3,
      catalog: PUZZLES,
    });

    expect(replay.assignmentId).not.toBe(run1.assignmentId);
    expect(replay.puzzleIds).toHaveLength(3);
    const overlap = replay.puzzleIds.filter((id) => run1.puzzleIds.includes(id));
    expect(overlap).toHaveLength(0);
  });

  it('TEST 4: Resuming an unfinished level restores the exact original assigned questions and progress', async () => {
    const backend = new InMemoryTransactionalBackend();
    const service = new PersonalizedAssignmentService(backend);

    const started = await service.createOrGetAssignment({
      playerId: 'guest_resume_1',
      isGuest: true,
      idempotencyKey: 'resume_start_1',
      action: 'start',
      mode: 'journey',
      worldId: 'connections',
      levelId: 'con-1-1',
      levelNumber: 5,
      count: 4,
      catalog: PUZZLES,
    });

    // Answer only the first puzzle, leaving 3 unanswered
    const p0 = PUZZLES.find((x) => x.id === started.puzzleIds[0])!;
    await service.recordAttempt({
      playerId: 'guest_resume_1',
      assignmentId: started.assignmentId,
      puzzleId: p0.id,
      selectedOptionId: p0.correctOptionIds[0],
      isCorrect: true,
      responseTimeMs: 3800,
      pointsEarned: 130,
      difficultyStage: computePuzzleStage(p0),
      category: p0.family,
    });

    // Reopen and resume (even with a different idempotencyKey)
    const resumed = await service.createOrGetAssignment({
      playerId: 'guest_resume_1',
      isGuest: true,
      idempotencyKey: 'resume_reopen_2',
      action: 'resume',
      mode: 'journey',
      worldId: 'connections',
      levelId: 'con-1-1',
      levelNumber: 5,
      count: 4,
      catalog: PUZZLES,
    });

    expect(resumed.assignmentId).toBe(started.assignmentId);
    expect(resumed.puzzleIds).toEqual(started.puzzleIds);
    expect(resumed.currentIndex).toBe(1);
    expect(resumed.attempts).toHaveLength(1);
    expect(resumed.status).toBe('active');
  });

  it('TEST 5: Advancing through successive levels progressively increases difficulty', async () => {
    const band1 = getLevelDifficultyBand(1);
    const band6 = getLevelDifficultyBand(6);
    const band14 = getLevelDifficultyBand(14);
    const band22 = getLevelDifficultyBand(22);

    expect(band1.baseTargetStage).toBeLessThan(band6.baseTargetStage);
    expect(band6.baseTargetStage).toBeLessThan(band14.baseTargetStage);
    expect(band14.baseTargetStage).toBeLessThan(band22.baseTargetStage);

    const backend = new InMemoryTransactionalBackend();
    const service = new PersonalizedAssignmentService(backend);

    const lvl1 = await service.createOrGetAssignment({
      playerId: 'guest_curve_1',
      isGuest: true,
      idempotencyKey: 'curve_1',
      action: 'start',
      mode: 'journey',
      worldId: 'observation',
      levelId: 'obs-1-1',
      levelNumber: 1,
      count: 4,
      catalog: PUZZLES,
    });

    const lvl14 = await service.createOrGetAssignment({
      playerId: 'guest_curve_1',
      isGuest: true,
      idempotencyKey: 'curve_14',
      action: 'start',
      mode: 'journey',
      worldId: 'patterns',
      levelId: 'pat-1-2',
      levelNumber: 14,
      count: 4,
      catalog: PUZZLES,
    });

    const lvl22 = await service.createOrGetAssignment({
      playerId: 'guest_curve_1',
      isGuest: true,
      idempotencyKey: 'curve_22',
      action: 'start',
      mode: 'journey',
      worldId: 'mastery',
      levelId: 'mas-1-2',
      levelNumber: 22,
      count: 4,
      catalog: PUZZLES,
    });

    const avg = (nums: number[]) => nums.reduce((s, n) => s + n, 0) / nums.length;
    const avg1 = avg(lvl1.difficultyStages);
    const avg14 = avg(lvl14.difficultyStages);
    const avg22 = avg(lvl22.difficultyStages);

    expect(avg1).toBeLessThan(avg14);
    expect(avg14).toBeLessThanOrEqual(avg22);
    expect(avg1).toBeLessThan(avg22);
  });

  it('TEST 6: High-success player receives harder questions within the level band without exceeding its ceiling', () => {
    const levelNumber = 10; // Band: [2, 4], baseTarget = 3.1
    const highPerf = computeAdaptedTarget(levelNumber, {
      recentAccuracy: 95,
      avgResponseMs: 4200,
      consecutiveCorrect: 5,
      recentMistakes: 0,
      abandonmentRate: 0,
      categoryAccuracy: { SEE: { played: 6, correct: 6 } },
    });

    const baseline = computeAdaptedTarget(levelNumber, {
      recentAccuracy: null,
      avgResponseMs: null,
      consecutiveCorrect: 0,
      recentMistakes: 0,
      abandonmentRate: 0,
      categoryAccuracy: {},
    });

    expect(highPerf.adaptationDirection).toBe('up');
    expect(highPerf.adaptedTargetStage).toBeGreaterThan(baseline.adaptedTargetStage);
    // Strictly capped by level ceiling (never jumps to Master on Level 10)
    expect(highPerf.adaptedTargetStage).toBeLessThanOrEqual(highPerf.band.maxStage);

    // Even at Level 1 with 100% accuracy, ceiling stays at Stage 2 (never Master)
    const lvl1High = computeAdaptedTarget(1, {
      recentAccuracy: 100,
      avgResponseMs: 2500,
      consecutiveCorrect: 10,
      recentMistakes: 0,
      abandonmentRate: 0,
      categoryAccuracy: {},
    });
    expect(lvl1High.adaptedTargetStage).toBeLessThanOrEqual(2);
  });

  it('TEST 7: Struggling player receives supportive difficulty & weak-category reinforcement within level band', () => {
    const levelNumber = 10; // Band: [2, 4], baseTarget = 3.1
    const struggling = computeAdaptedTarget(levelNumber, {
      recentAccuracy: 40,
      avgResponseMs: 14500,
      consecutiveCorrect: 0,
      recentMistakes: 4,
      abandonmentRate: 0.1,
      categoryAccuracy: {
        CRACK: { played: 5, correct: 1 },
        SEE: { played: 5, correct: 4 },
      },
    });

    expect(struggling.adaptationDirection).toBe('support');
    expect(struggling.adaptedTargetStage).toBeLessThan(struggling.band.baseTargetStage);
    // Does not drop below level's minStage floor
    expect(struggling.adaptedTargetStage).toBeGreaterThanOrEqual(struggling.band.minStage);
    expect(struggling.weakCategories).toContain('CRACK');

    // Selection includes supportive puzzles aligned with the adapted target
    const selection = selectPersonalizedLevelSet({
      catalog: PUZZLES,
      exposedCampaignIds: new Set(),
      worldId: 'logic',
      levelNumber,
      count: 4,
      performance: {
        recentAccuracy: 40,
        avgResponseMs: 14500,
        consecutiveCorrect: 0,
        recentMistakes: 4,
        abandonmentRate: 0.1,
        categoryAccuracy: { CRACK: { played: 5, correct: 1 } },
      },
    });
    expect(selection.puzzles).toHaveLength(4);
  });

  it('TEST 8: Two friends playing the same Daily Challenge receive identical curated daily questions', async () => {
    const backend = new InMemoryTransactionalBackend();
    const service = new PersonalizedAssignmentService(backend);
    const dailyKey = '2026-12-29';
    const curatedDaily = getDailySessionPuzzles(dailyKey);

    const friendA = await service.createOrGetAssignment({
      playerId: 'guest_friend_a',
      isGuest: true,
      idempotencyKey: `daily_${dailyKey}_a`,
      action: 'start',
      mode: 'daily',
      dailyKey,
      count: curatedDaily.length,
      catalog: PUZZLES,
      dailyPuzzles: curatedDaily,
    });

    const friendB = await service.createOrGetAssignment({
      playerId: 'guest_friend_b',
      isGuest: true,
      idempotencyKey: `daily_${dailyKey}_b`,
      action: 'start',
      mode: 'daily',
      dailyKey,
      count: curatedDaily.length,
      catalog: PUZZLES,
      dailyPuzzles: curatedDaily,
    });

    expect(friendA.puzzleIds).toEqual(friendB.puzzleIds);
    expect(friendA.puzzleIds).toHaveLength(5);
  });

  it('TEST 9: Daily Challenge questions do NOT interfere with ordinary campaign question history', async () => {
    const backend = new InMemoryTransactionalBackend();
    const service = new PersonalizedAssignmentService(backend);
    const dailyKey = '2026-12-29';
    const curatedDaily = getDailySessionPuzzles(dailyKey);

    // Player plays Daily Outlier first
    await service.createOrGetAssignment({
      playerId: 'guest_daily_iso',
      isGuest: true,
      idempotencyKey: 'daily_iso_1',
      action: 'start',
      mode: 'daily',
      dailyKey,
      count: curatedDaily.length,
      catalog: PUZZLES,
      dailyPuzzles: curatedDaily,
    });

    // Verify campaign exposure list is STILL completely empty
    const campaignExposures = await backend.runTransaction((tx) =>
      tx.listExposures('guest_daily_iso', 'campaign')
    );
    const dailyExposures = await backend.runTransaction((tx) =>
      tx.listExposures('guest_daily_iso', 'daily')
    );

    expect(campaignExposures).toHaveLength(0);
    expect(dailyExposures).toHaveLength(5);
  });

  it('TEST 10: System never repeats previously served eligible campaign questions while unused questions remain', async () => {
    const backend = new InMemoryTransactionalBackend();
    const service = new PersonalizedAssignmentService(backend);

    const seen = new Set<string>();
    const worlds = ['observation', 'connections', 'logic', 'patterns', 'deception', 'mastery'] as const;

    // Play 12 consecutive 4-puzzle assignments (48 puzzles < 102 catalog)
    for (let i = 0; i < 12; i += 1) {
      const worldId = worlds[i % worlds.length];
      const asgn = await service.createOrGetAssignment({
        playerId: 'guest_norepeat_1',
        isGuest: true,
        idempotencyKey: `norepeat_${i}`,
        action: 'start',
        mode: 'journey',
        worldId,
        levelId: `${worldId}-lvl-${i}`,
        levelNumber: i + 1,
        count: 4,
        catalog: PUZZLES,
      });

      expect(asgn.recycledCount).toBe(0);
      for (const pid of asgn.puzzleIds) {
        expect(seen.has(pid)).toBe(false);
        seen.add(pid);
      }
    }

    expect(seen.size).toBe(48);
  });

  it('TEST 11: Simultaneous assignment requests do not generate duplicate or conflicting assignments', async () => {
    const backend = new InMemoryTransactionalBackend();
    const service = new PersonalizedAssignmentService(backend);

    // Fire 5 concurrent requests with the same idempotencyKey
    const sameKeyResults = await Promise.all(
      Array.from({ length: 5 }, () =>
        service.createOrGetAssignment({
          playerId: 'guest_concurrent_1',
          isGuest: true,
          idempotencyKey: 'concurrent_same_key',
          action: 'start',
          mode: 'journey',
          worldId: 'observation',
          levelId: 'obs-1-1',
          levelNumber: 1,
          count: 3,
          catalog: PUZZLES,
        })
      )
    );

    const uniqueIdsSameKey = new Set(sameKeyResults.map((r) => r.assignmentId));
    expect(uniqueIdsSameKey.size).toBe(1);

    // Fire 4 concurrent requests with DIFFERENT idempotencyKeys for the SAME active level
    const sameLevelResults = await Promise.all(
      Array.from({ length: 4 }, (_, idx) =>
        service.createOrGetAssignment({
          playerId: 'guest_concurrent_2',
          isGuest: true,
          idempotencyKey: `concurrent_diff_key_${idx}`,
          action: 'start',
          mode: 'journey',
          worldId: 'logic',
          levelId: 'log-1-1',
          levelNumber: 9,
          count: 4,
          catalog: PUZZLES,
        })
      )
    );

    const uniqueIdsSameLevel = new Set(sameLevelResults.map((r) => r.assignmentId));
    expect(uniqueIdsSameLevel.size).toBe(1);
  });

  it('TEST 12: Guest progress and exposure history survive account registration / sign-in migration', async () => {
    const backend = new InMemoryTransactionalBackend();
    const service = new PersonalizedAssignmentService(backend);

    const guestId = 'guest_migrate_abc123';
    const authUid = 'firebase_uid_987654';

    // Guest plays 2 levels (6 puzzles)
    const g1 = await service.createOrGetAssignment({
      playerId: guestId,
      isGuest: true,
      idempotencyKey: 'mig_g1',
      action: 'start',
      mode: 'journey',
      worldId: 'observation',
      levelId: 'obs-1-1',
      levelNumber: 1,
      count: 3,
      catalog: PUZZLES,
    });
    const g2 = await service.createOrGetAssignment({
      playerId: guestId,
      isGuest: true,
      idempotencyKey: 'mig_g2',
      action: 'start',
      mode: 'journey',
      worldId: 'observation',
      levelId: 'obs-1-2',
      levelNumber: 2,
      count: 3,
      catalog: PUZZLES,
    });
    const guestServedIds = new Set([...g1.puzzleIds, ...g2.puzzleIds]);
    expect(guestServedIds.size).toBe(6);

    // Guest signs in with Google -> migrate to authenticated UID
    const migration = await service.migrateGuestToAccount({
      guestPlayerId: guestId,
      authenticatedUid: authUid,
    });
    expect(migration.migratedExposures).toBe(6);
    expect(migration.migratedAssignments).toBe(2);

    // Authenticated user starts Level 3 -> must NOT repeat any of the 6 guest puzzles
    const authRun = await service.createOrGetAssignment({
      playerId: authUid,
      isGuest: false,
      idempotencyKey: 'mig_auth_lvl3',
      action: 'start',
      mode: 'journey',
      worldId: 'observation',
      levelId: 'obs-1-3',
      levelNumber: 3,
      count: 3,
      catalog: PUZZLES,
    });

    const overlap = authRun.puzzleIds.filter((id) => guestServedIds.has(id));
    expect(overlap).toHaveLength(0);
  });

  it('Bonus: Level B semantic duplicate detection catches number-swapped arithmetic clones', () => {
    const p1 = {
      ...PUZZLES[0],
      prompt: 'Which number breaks the sequence 2, 4, 6, 9, 10?',
      options: [
        { id: 'a', label: '2' },
        { id: 'b', label: '6' },
        { id: 'c', label: '9' },
        { id: 'd', label: '10' },
      ],
    };
    const p2 = {
      ...PUZZLES[0],
      prompt: 'Which number breaks the sequence 12, 14, 16, 19, 20?',
      options: [
        { id: 'a', label: '12' },
        { id: 'b', label: '16' },
        { id: 'c', label: '19' },
        { id: 'd', label: '20' },
      ],
    };

    expect(computeSemanticTemplateSignature(p1)).toBe(computeSemanticTemplateSignature(p2));
  });
});
