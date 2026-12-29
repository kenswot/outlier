import type { GameMode, WorldId } from '../types/puzzle';
import { getCurrentIdToken } from './firebaseClient';

const GUEST_ID_KEY = 'outlier.guest_id.v1';

export interface BackendAssignmentResponse {
  assignmentId: string;
  playerId: string;
  idempotencyKey: string;
  mode: GameMode;
  worldId?: WorldId;
  levelId?: string;
  levelNumber?: number;
  status: 'active' | 'completed' | 'abandoned';
  puzzleIds: string[];
  difficultyStages: number[];
  currentIndex: number;
  sessionScore: number;
  recycledCount: number;
  exhaustionTier: string;
}

export function getOrCreateGuestId(): string {
  if (typeof window === 'undefined') return 'guest_server_default';
  try {
    const existing = window.localStorage.getItem(GUEST_ID_KEY);
    if (existing && /^guest_[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    const next = `guest_${rand}`;
    window.localStorage.setItem(GUEST_ID_KEY, next);
    return next;
  } catch {
    return `guest_${Date.now().toString(36)}_fallback`;
  }
}

async function buildAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Guest-Id': getOrCreateGuestId(),
  };
  const token = await getCurrentIdToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function requestPersonalizedAssignment(params: {
  idempotencyKey: string;
  action: 'start' | 'replay' | 'resume';
  mode: GameMode;
  worldId?: WorldId;
  levelId?: string;
  levelNumber?: number;
  dailyKey?: string;
  count: number;
  dailyPuzzleIds?: string[];
}): Promise<BackendAssignmentResponse | null> {
  if (typeof window === 'undefined' || !navigator.onLine) return null;
  try {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/assignments', {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    });
    if (!res.ok) return null;
    return (await res.json()) as BackendAssignmentResponse;
  } catch {
    return null;
  }
}

export async function syncAttemptToBackend(
  assignmentId: string,
  payload: {
    puzzleId: string;
    selectedOptionId: string;
    isCorrect: boolean;
    responseTimeMs: number;
    pointsEarned: number;
  }
): Promise<void> {
  if (typeof window === 'undefined' || !navigator.onLine || !assignmentId) return;
  try {
    const headers = await buildAuthHeaders();
    await fetch(`/api/assignments/${encodeURIComponent(assignmentId)}/attempt`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
  } catch {
    // Offline or transient network error — local state remains authoritative until next sync
  }
}

export async function migrateGuestHistoryToAccount(): Promise<{ migratedExposures: number } | null> {
  if (typeof window === 'undefined' || !navigator.onLine) return null;
  try {
    const token = await getCurrentIdToken();
    if (!token) return null;
    const guestId = getOrCreateGuestId();
    const res = await fetch('/api/players/migrate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ guestId }),
    });
    if (!res.ok) return null;
    return (await res.json()) as { migratedExposures: number };
  } catch {
    return null;
  }
}

export async function submitCognitiveScoreToBackend(payload: {
  sessionId: string;
  pillar: string;
  score: number;
  accuracy: number;
  correctCount: number;
  totalCount: number;
  durationMs: number;
  avgReactionMs?: number;
  maxSpanReached?: number;
  stagePlayed: number;
}): Promise<{ ok: boolean; acceptedScore?: number } | null> {
  if (typeof window === 'undefined' || !navigator.onLine) return null;
  try {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/scores/submit', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return (await res.json()) as { ok: boolean; acceptedScore?: number };
  } catch {
    return null;
  }
}

export async function deleteAccountDataOnBackend(): Promise<boolean> {
  if (typeof window === 'undefined' || !navigator.onLine) return false;
  try {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/players/me', {
      method: 'DELETE',
      headers,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface WeeklyLeaderboardEntry {
  rank: number;
  handle: string;
  totalScore: number;
  sessions: number;
  lastPillar: string;
  isCurrentUser: boolean;
}

export interface WeeklyLeaderboardResponse {
  weekKey: string;
  totalParticipants: number;
  entries: WeeklyLeaderboardEntry[];
  currentUser: WeeklyLeaderboardEntry | null;
}

export async function fetchWeeklyLeaderboard(): Promise<WeeklyLeaderboardResponse | null> {
  if (typeof window === 'undefined' || !navigator.onLine) return null;
  try {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/leaderboards/weekly', { headers });
    if (!res.ok) return null;
    return (await res.json()) as WeeklyLeaderboardResponse;
  } catch {
    return null;
  }
}

export async function flushAnalyticsEvents(
  events: Array<{ name: string; props?: Record<string, unknown>; timestamp: string }>
): Promise<boolean> {
  if (typeof window === 'undefined' || !navigator.onLine || events.length === 0) return false;
  try {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/analytics/events', {
      method: 'POST',
      headers,
      body: JSON.stringify({ events }),
    });
    return res.ok;
  } catch {
    return false;
  }
}


