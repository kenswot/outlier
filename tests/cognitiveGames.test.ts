import { describe, expect, it } from 'vitest';
import {
  buildMemorySession,
  generateDigitSpanChallenge,
  generateSpatialGridChallenge,
  scoreMemoryRound,
} from '../src/engine/memoryEngine';
import {
  buildNumericalSession,
  generateExpressionDuel,
  generateTargetBuilder,
  validateTargetBuilderSelection,
} from '../src/engine/numericalEngine';
import { applyCognitiveReward, createEmptyProgress } from '../src/engine/progressionEngine';
import { buildSpoilerFreeShareText } from '../src/engine/shareCard';
import {
  generateSpeedPrompt,
  isPlausibleSpeedSummary,
  scoreSpeedHit,
} from '../src/engine/speedEngine';
import {
  applyCognitiveSessionOutcome,
  buildDailyWorkoutPlan,
  createEmptyPlatformProfile,
  getPlatformRank,
} from '../src/engine/workoutEngine';
import type { CognitivePillarId } from '../src/types/platform';

describe('5-Pillar Cognitive Platform Engines', () => {
  it('Memory Engine generates valid non-repeating Spatial Grid & Forward/Reverse Digit Span challenges', () => {
    const grid = generateSpatialGridChallenge(3, 0);
    expect(grid.gridSize).toBe(4);
    expect(new Set(grid.targetCells).size).toBe(grid.targetCells.length);
    expect(grid.targetCells.every((c) => c >= 0 && c < 16)).toBe(true);

    const rev = generateDigitSpanChallenge(4, 2, true);
    expect(rev.expected).toEqual([...rev.digits].reverse());
    expect(scoreMemoryRound(rev, true)).toBeGreaterThan(scoreMemoryRound(grid, false));

    const session = buildMemorySession(2, 5);
    expect(session).toHaveLength(5);
    expect(session.some((c) => c.kind === 'spatial-grid')).toBe(true);
    expect(session.some((c) => c.kind !== 'spatial-grid')).toBe(true);
  });

  it('Mental Speed Engine generates valid Stroop & Symbol Match prompts and rejects implausible bot times', () => {
    const prompts = Array.from({ length: 12 }, (_, i) => generateSpeedPrompt(4, i));
    expect(prompts.some((p) => p.kind === 'stroop')).toBe(true);
    expect(prompts.some((p) => p.kind === 'symbol-match')).toBe(true);

    for (const p of prompts) {
      if (p.kind === 'stroop') {
        const expected = p.rule === 'ink-color' ? p.inkColor.id : p.wordColorId;
        expect(p.correctOptionId).toBe(expected);
      } else {
        expect(p.correctOptionId).toBe(p.leftSymbol === p.rightSymbol ? 'same' : 'different');
      }
    }

    expect(scoreSpeedHit(true, 480, 4, 3)).toBeGreaterThan(100);
    expect(scoreSpeedHit(false, 480, 4, 3)).toBeLessThan(0);

    // Anti-cheat plausibility checks
    expect(isPlausibleSpeedSummary({ totalAnswered: 35, durationMs: 45000, avgReactionMs: 720 })).toBe(true);
    expect(isPlausibleSpeedSummary({ totalAnswered: 35, durationMs: 45000, avgReactionMs: 85 })).toBe(false);
    expect(isPlausibleSpeedSummary({ totalAnswered: 400, durationMs: 45000, avgReactionMs: 250 })).toBe(false);
  });

  it('Numerical Engine guarantees strictly unequal Expression Duels and solvable Target Builders', () => {
    for (let i = 0; i < 15; i += 1) {
      const duel = generateExpressionDuel(((i % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6, i);
      expect(duel.leftValue).not.toBe(duel.rightValue);
      expect(duel.correctSide).toBe(duel.leftValue > duel.rightValue ? 'left' : 'right');
    }

    const tgt = generateTargetBuilder(3, 1);
    expect(tgt.tiles).toHaveLength(5);
    // Locate indices matching sampleSolution
    const used = new Set<number>();
    const solIndices: number[] = [];
    for (const val of tgt.sampleSolution) {
      const idx = tgt.tiles.findIndex((t, i) => t === val && !used.has(i));
      expect(idx).toBeGreaterThanOrEqual(0);
      used.add(idx);
      solIndices.push(idx);
    }
    expect(validateTargetBuilderSelection(tgt, solIndices)).toBe(true);
    expect(validateTargetBuilderSelection(tgt, [0])).toBe(false);

    const session = buildNumericalSession(2, 6);
    expect(session).toHaveLength(6);
  });

  it('Daily Brain Training Workout covers all 5 pillars, awards completion bonus, and grants fair Streak Shields', () => {
    let profile = createEmptyPlatformProfile();
    const plan = buildDailyWorkoutPlan(profile, '2026-12-29');
    expect(plan.modules).toHaveLength(5);
    expect(new Set(plan.modules.map((m) => m.pillar)).size).toBe(5);

    profile = { ...profile, todayWorkout: plan };

    let completedFlag = false;
    for (const mod of plan.modules) {
      const outcome = applyCognitiveSessionOutcome(
        profile,
        {
          sessionId: `s-${mod.pillar}`,
          pillar: mod.pillar as CognitivePillarId,
          gameTitle: mod.title,
          score: 420,
          accuracy: 90,
          correctCount: 5,
          totalCount: 5,
          durationMs: 45000,
          xpEarned: 110,
          isPersonalBest: true,
          stagePlayed: 1,
          completedAt: new Date().toISOString(),
          isWorkoutModule: true,
        },
        7
      );
      profile = outcome.nextProfile;
      if (outcome.workoutJustCompleted) completedFlag = true;
    }

    expect(completedFlag).toBe(true);
    expect(profile.workoutsCompleted).toBe(1);
    expect(profile.streakShields).toBe(2); // Starter 1 + 1 earned at 7-day streak (capped at 2)
    expect(profile.pillarSkills.memory.stage).toBe(2); // Smooth +1 adaptive promotion

    expect(getPlatformRank(0).title).toBe('Novice I');
    expect(getPlatformRank(14000).tierName).toBe('Outlier');
  });

  it('P0-1 Regression: applyCognitiveReward atomically updates global XP, consecutive-day streak, league points, and achievements', () => {
    const day1 = applyCognitiveReward(createEmptyProgress(), {
      xpEarned: 120,
      score: 440,
      correctCount: 5,
      totalCount: 5,
      isDailyActivity: true,
      nowIso: '2026-12-28T10:00:00.000Z',
    });

    expect(day1.xp).toBe(120);
    expect(day1.currentDailyStreak).toBe(1);
    expect(day1.longestDailyStreak).toBe(1);
    expect(day1.weeklyLeaguePoints).toBeGreaterThan(0);
    expect(day1.unlockedAchievements).toContain('first-discovery');
    expect(day1.unlockedAchievements).toContain('perfect-run');

    const day2 = applyCognitiveReward(day1, {
      xpEarned: 95,
      score: 380,
      correctCount: 4,
      totalCount: 5,
      isDailyActivity: true,
      nowIso: '2026-12-29T09:00:00.000Z',
    });

    expect(day2.xp).toBe(215);
    expect(day2.currentDailyStreak).toBe(2);
    expect(day2.longestDailyStreak).toBe(2);
  });

  it('P1-2: Spoiler-free Share Card formats clean Daily Edge & single-game summaries without revealing answers', () => {
    const text = buildSpoilerFreeShareText({
      summary: {
        sessionId: 's-1',
        pillar: 'speed',
        gameTitle: 'Reflex Pulse',
        score: 520,
        accuracy: 92,
        correctCount: 11,
        totalCount: 12,
        durationMs: 45000,
        avgReactionMs: 580,
        xpEarned: 90,
        isPersonalBest: true,
        stagePlayed: 2,
        completedAt: '2026-12-29T08:00:00.000Z',
      },
      streakDays: 4,
    });

    expect(text).toContain('OUTLIER');
    expect(text).toContain('Reflex Pulse');
    expect(text).toContain('520 pts');
    expect(text).toContain('580ms avg');
  });
});

