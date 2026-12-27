import { describe, expect, it } from 'vitest';
import { PUZZLES } from '../src/data/puzzles';
import { selectEligiblePuzzles } from '../src/engine/antiRepetition';
import { validatePuzzleLibrary } from '../src/engine/contentValidator';
import { applySessionOutcome, createEmptyProgress } from '../src/engine/progressionEngine';
import {
  buildLevelPuzzles,
  generateSessionId,
  getDailySessionPuzzles,
} from '../src/engine/puzzleEngine';
import { getTimingConfig } from '../src/engine/timingConfig';
import type { PlayerProgress, Puzzle } from '../src/types/puzzle';

function simulateCompleteLevel(progress: PlayerProgress, levelId: string, sessionId: string) {
  const recentSessions = progress.sessionHistory.slice(0, 3).map((s) => s.sessionId);
  const sel = buildLevelPuzzles(levelId, progress.encounterHistory, {
    catalog: PUZZLES,
    excludeSessionIds: recentSessions,
  });
  const attempts = sel.puzzles.map((p) => ({
    puzzleId: p.id,
    family: p.family,
    difficulty: p.difficulty,
    selectedOptionId: p.correctOptionIds[0],
    isCorrect: true,
    pointsEarned: 150,
    elapsedMs: 3200,
  }));
  const outcome = applySessionOutcome(progress, {
    sessionId,
    mode: 'journey',
    levelId,
    puzzles: sel.puzzles,
    attempts,
  });
  return { ...outcome, selectedIds: sel.puzzles.map((p) => p.id) };
}

describe('OUTLIER Required Acceptance Tests (Tests 1–12)', () => {
  it('Test 1: Completing a level and replaying it serves a completely fresh set of unseen puzzles', () => {
    const p0 = createEmptyProgress();
    const run1 = simulateCompleteLevel(p0, 'w1-c1-l1', generateSessionId());
    const run2 = simulateCompleteLevel(run1.nextProgress, 'w1-c1-l1', generateSessionId());

    expect(run1.selectedIds.length).toBe(3);
    expect(run2.selectedIds.length).toBe(3);
    // Zero overlap between initial run and Replay!
    const overlap = run2.selectedIds.filter((id) => run1.selectedIds.includes(id));
    expect(overlap).toEqual([]);
  });

  it('Test 2 & Test 3 & Test 12: Encounter history and progress survive serialization/reload/reopen without repeating puzzles', () => {
    const p0 = createEmptyProgress();
    const run1 = simulateCompleteLevel(p0, 'w1-c1-l1', 'sess-persist-1');

    // Simulate closing/reopening browser via JSON persistence roundtrip
    const serialized = JSON.stringify(run1.nextProgress);
    const reloaded = JSON.parse(serialized) as PlayerProgress;

    expect(Object.keys(reloaded.encounterHistory).length).toBe(3);
    for (const id of run1.selectedIds) {
      expect(reloaded.encounterHistory[id]).toBeDefined();
      expect(reloaded.encounterHistory[id].encounterCount).toBe(1);
      expect(reloaded.encounterHistory[id].lastSessionId).toBe('sess-persist-1');
    }

    const nextSelection = buildLevelPuzzles('w1-c1-l1', reloaded.encounterHistory, {
      catalog: PUZZLES,
    });
    for (const puzzle of nextSelection.puzzles) {
      expect(run1.selectedIds).not.toContain(puzzle.id);
    }
  });

  it('Test 4: Moving across worlds does not serve previously encountered puzzles in ordinary gameplay', () => {
    let progress = createEmptyProgress();
    const allSeen = new Set<string>();

    const levelIds = ['w1-c1-l1', 'w2-c1-l1', 'w3-c1-l1', 'w4-c1-l1', 'w5-c1-l1'];
    for (const lid of levelIds) {
      const run = simulateCompleteLevel(progress, lid, generateSessionId());
      for (const id of run.selectedIds) {
        expect(allSeen.has(id)).toBe(false);
        allSeen.add(id);
      }
      progress = run.nextProgress;
    }
    expect(allSeen.size).toBe(15);
  });

  it('Test 5: Reviewing an old attempt preserves original questions, selected answers, and explanations', () => {
    const p0 = createEmptyProgress();
    const sel = buildLevelPuzzles('w1-c1-l1', p0.encounterHistory, { catalog: PUZZLES });
    const wrongOption = sel.puzzles[0].options.find(
      (o) => !sel.puzzles[0].correctOptionIds.includes(o.id)
    )!;
    const attempts = sel.puzzles.map((p, idx) => ({
      puzzleId: p.id,
      family: p.family,
      difficulty: p.difficulty,
      selectedOptionId: idx === 0 ? wrongOption.id : p.correctOptionIds[0],
      isCorrect: idx !== 0,
      pointsEarned: idx === 0 ? 0 : 150,
      elapsedMs: 4000,
    }));

    const { nextProgress, result } = applySessionOutcome(p0, {
      sessionId: 'sess-review-1',
      mode: 'journey',
      levelId: 'w1-c1-l1',
      puzzles: sel.puzzles,
      attempts,
    });

    const saved = nextProgress.sessionHistory.find((s) => s.sessionId === 'sess-review-1');
    expect(saved).toBeDefined();
    expect(saved!.puzzleIds).toEqual(sel.puzzles.map((p) => p.id));
    expect(saved!.attempts[0].selectedOptionId).toBe(wrongOption.id);
    expect(result.puzzles[0].explanation.length).toBeGreaterThan(15);
  });

  it('Test 6: Replay generates a new independent session ID and records it separately without corrupting prior sessions', () => {
    const p0 = createEmptyProgress();
    const s1 = generateSessionId();
    const s2 = generateSessionId();
    expect(s1).not.toBe(s2);

    const run1 = simulateCompleteLevel(p0, 'w1-c1-l1', s1);
    const run2 = simulateCompleteLevel(run1.nextProgress, 'w1-c1-l1', s2);

    expect(run2.nextProgress.sessionHistory.length).toBe(2);
    expect(run2.nextProgress.sessionHistory[0].sessionId).toBe(s2);
    expect(run2.nextProgress.sessionHistory[1].sessionId).toBe(s1);
    expect(run2.nextProgress.levelRecords['w1-c1-l1'].attemptsCount).toBe(2);
  });

  it('Test 7: Daily Outlier serves the exact same deterministic puzzle set to all players on a date', () => {
    const playerA = getDailySessionPuzzles('2026-12-27', PUZZLES);
    const playerB = getDailySessionPuzzles('2026-12-27', PUZZLES);

    expect(playerA.length).toBe(5);
    expect(playerA.map((p) => p.id)).toEqual(playerB.map((p) => p.id));
  });

  it('Test 8: Journey Mode has no compulsory countdown and never auto-fails for taking too long', () => {
    const journeyTiming = getTimingConfig('journey');
    expect(journeyTiming.hasCountdown).toBe(false);
    expect(journeyTiming.autoFailOnTimeout).toBe(false);
    expect(journeyTiming.trackElapsedMs).toBe(true);
  });

  it('Test 9: Blitz Mode configures a visible 60s countdown that ends the session on expiration', () => {
    const blitzTiming = getTimingConfig('blitz');
    expect(blitzTiming.hasCountdown).toBe(true);
    expect(blitzTiming.durationSec).toBe(60);
    expect(blitzTiming.autoFailOnTimeout).toBe(true);
    expect(blitzTiming.progressiveDifficulty).toBe(true);
  });

  it('Test 10: Selection engine handles small exhausted pools cleanly with LRU cooldown and zero in-session duplicates', () => {
    const tinyPool = PUZZLES.slice(0, 6);
    const encounterHistory: PlayerProgress['encounterHistory'] = {};
    tinyPool.forEach((p, idx) => {
      encounterHistory[p.id] = {
        puzzleId: p.id,
        firstEncounteredAt: new Date(1700000000000 + idx * 10000).toISOString(),
        lastEncounteredAt: new Date(1700000000000 + idx * 10000).toISOString(),
        encounterCount: 1,
        lastMode: 'journey',
        lastCorrect: true,
        lastSessionId: idx >= 3 ? 'recent-sess' : 'older-sess',
      };
    });

    const res = selectEligiblePuzzles({
      catalog: tinyPool,
      encounterHistory,
      count: 3,
      excludeSessionIds: ['recent-sess'],
    });

    expect(res.puzzles.length).toBe(3);
    expect(res.exhaustionTierUsed).toBe('recycled-lru');
    expect(res.recycledCount).toBe(3);
    // Should pick the 3 older puzzles rather than the 3 from 'recent-sess'
    expect(res.puzzles.map((p) => p.id)).toEqual(tinyPool.slice(0, 3).map((p) => p.id));
    expect(new Set(res.puzzles.map((p) => p.id)).size).toBe(3);
  });

  it('Test 11: Content validation pipeline detects exact duplicates before approval and validates all 102 production puzzles cleanly', () => {
    const prodReport = validatePuzzleLibrary(PUZZLES);
    expect(prodReport.total).toBe(102);
    expect(prodReport.exactDuplicates).toBe(0);
    expect(prodReport.validCount).toBe(102);

    const dupCandidate: Puzzle = {
      ...PUZZLES[0],
      id: 'dup-clone-test',
    };
    const dupReport = validatePuzzleLibrary([...PUZZLES, dupCandidate]);
    expect(dupReport.exactDuplicates).toBe(1);
    expect(dupReport.issues.some((i) => i.code === 'EXACT_DUPLICATE')).toBe(true);
  });
});
