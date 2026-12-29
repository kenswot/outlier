import {
  getGameMeta,
  type CognitivePillarId,
  type CognitiveSessionSummary,
  type DailyWorkoutPlan,
} from '../types/platform';

const PILLAR_EMOJI: Record<CognitivePillarId, string> = {
  visual: '🟦',
  logic: '🟪',
  memory: '🟩',
  speed: '🟧',
  numerical: '🟨',
};

/**
 * Generates a spoiler-free shareable Daily Edge card (NYT Games style)
 * suitable for WhatsApp, X, iMessage, or TikTok/Instagram captions.
 */
export function buildSpoilerFreeShareText(params: {
  summary?: CognitiveSessionSummary;
  workout?: DailyWorkoutPlan | null;
  streakDays: number;
}): string {
  const url =
    typeof window !== 'undefined' ? window.location.origin : 'https://outlier-371808312361.europe-west1.run.app';

  if (params.workout && params.workout.modules.every((m) => m.completed)) {
    const grid = params.workout.modules.map((m) => PILLAR_EMOJI[m.pillar]).join('');
    const totalScore = params.workout.modules.reduce((s, m) => s + (m.summary?.score ?? 0), 0);
    const avgAcc = Math.round(
      params.workout.modules.reduce((s, m) => s + (m.summary?.accuracy ?? 0), 0) /
        params.workout.modules.length
    );
    return [
      `OUTLIER · Daily Edge (${params.workout.dateKey})`,
      `${grid}  ${totalScore} pts · ${avgAcc}% accuracy`,
      params.streakDays > 0 ? `🔥 ${params.streakDays}-day streak` : '5 pillars trained',
      `Train your mind: ${url}`,
    ].join('\n');
  }

  if (params.summary) {
    const meta = getGameMeta(params.summary.pillar);
    const emoji = PILLAR_EMOJI[params.summary.pillar];
    const extra = params.summary.avgReactionMs
      ? ` · ${params.summary.avgReactionMs}ms avg`
      : params.summary.maxSpanReached
        ? ` · span ${params.summary.maxSpanReached}`
        : '';
    return [
      `OUTLIER · ${meta.title} (${meta.pillarLabel})`,
      `${emoji} ${params.summary.score} pts · ${params.summary.accuracy}% accuracy${extra}`,
      `Can you beat my edge? ${url}`,
    ].join('\n');
  }

  return `OUTLIER — Train your mind. Discover your edge.\n${url}`;
}

export async function shareSpoilerFreeText(text: string): Promise<'shared' | 'copied' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'OUTLIER — Daily Edge', text });
      return 'shared';
    } catch {
      // User cancelled or share unsupported — fall through to clipboard
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      return 'failed';
    }
  }
  return 'failed';
}
