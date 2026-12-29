import type { DifficultyStage } from './adaptiveDifficulty';
import { secureRandomInt } from './difficultyModel';

export type SpeedChallengeKind = 'stroop' | 'symbol-match';

export interface StroopColorOption {
  id: 'red' | 'blue' | 'green' | 'amber';
  label: string;
  hex: string;
}

export const STROOP_COLORS: readonly StroopColorOption[] = [
  { id: 'red', label: 'RED', hex: '#DC2626' },
  { id: 'blue', label: 'BLUE', hex: '#2563EB' },
  { id: 'green', label: 'GREEN', hex: '#059669' },
  { id: 'amber', label: 'GOLD', hex: '#D97706' },
];

export interface StroopPrompt {
  id: string;
  kind: 'stroop';
  rule: 'ink-color' | 'word-meaning';
  wordLabel: string;
  wordColorId: StroopColorOption['id'];
  inkColor: StroopColorOption;
  correctOptionId: StroopColorOption['id'];
  isCongruent: boolean;
}

const SYMBOLS = ['◆', '●', '▲', '■', '★', '✦'] as const;

export interface SymbolMatchPrompt {
  id: string;
  kind: 'symbol-match';
  leftSymbol: string;
  rightSymbol: string;
  leftColor: string;
  rightColor: string;
  rule: 'same-shape';
  correctOptionId: 'same' | 'different';
}

export type SpeedPrompt = StroopPrompt | SymbolMatchPrompt;

export function generateSpeedPrompt(stage: DifficultyStage, index: number): SpeedPrompt {
  // Mix Stroop (70%) and Rapid Symbol Match (30%)
  const useStroop = index % 3 !== 2;

  if (useStroop) {
    // Higher stages increase incongruence ratio (35% -> 80%) and allow occasional rule switches
    const incongruentPct = Math.min(82, 35 + stage * 9);
    const makeIncongruent = secureRandomInt(100) < incongruentPct;

    const wordIdx = secureRandomInt(STROOP_COLORS.length);
    const wordColor = STROOP_COLORS[wordIdx];
    let inkIdx = wordIdx;
    if (makeIncongruent) {
      inkIdx = (wordIdx + 1 + secureRandomInt(STROOP_COLORS.length - 1)) % STROOP_COLORS.length;
    }
    const inkColor = STROOP_COLORS[inkIdx];

    const rule: StroopPrompt['rule'] =
      stage >= 4 && secureRandomInt(100) < 30 ? 'word-meaning' : 'ink-color';

    return {
      id: `spd-str-${Date.now().toString(36)}-${index}`,
      kind: 'stroop',
      rule,
      wordLabel: wordColor.label,
      wordColorId: wordColor.id,
      inkColor,
      correctOptionId: rule === 'ink-color' ? inkColor.id : wordColor.id,
      isCongruent: wordIdx === inkIdx,
    };
  }

  const isSame = secureRandomInt(2) === 0;
  const leftIdx = secureRandomInt(SYMBOLS.length);
  const rightIdx = isSame
    ? leftIdx
    : (leftIdx + 1 + secureRandomInt(SYMBOLS.length - 1)) % SYMBOLS.length;

  const leftColor = STROOP_COLORS[secureRandomInt(STROOP_COLORS.length)].hex;
  const rightColor = STROOP_COLORS[secureRandomInt(STROOP_COLORS.length)].hex;

  return {
    id: `spd-sym-${Date.now().toString(36)}-${index}`,
    kind: 'symbol-match',
    leftSymbol: SYMBOLS[leftIdx],
    rightSymbol: SYMBOLS[rightIdx],
    leftColor,
    rightColor,
    rule: 'same-shape',
    correctOptionId: isSame ? 'same' : 'different',
  };
}

export function scoreSpeedHit(
  isCorrect: boolean,
  reactionMs: number,
  combo: number,
  stage: DifficultyStage
): number {
  if (!isCorrect) return -25;
  const speedBonus = reactionMs < 650 ? 45 : reactionMs < 1100 ? 25 : 10;
  const comboBonus = Math.min(80, combo * 10);
  return 60 + speedBonus + comboBonus + stage * 8;
}

/**
 * Plausibility check used both client-side and mirrored server-side to reject
 * impossible automated/scripted reflex submissions.
 */
export function isPlausibleSpeedSummary(params: {
  totalAnswered: number;
  durationMs: number;
  avgReactionMs: number;
}): boolean {
  if (params.totalAnswered <= 0) return true;
  if (params.avgReactionMs < 130) return false;
  const maxHumanPerSec = 5.5;
  const durationSec = Math.max(1, params.durationMs / 1000);
  return params.totalAnswered / durationSec <= maxHumanPerSec;
}
