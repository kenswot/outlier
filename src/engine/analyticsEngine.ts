export type AnalyticsEventName =
  | 'app_first_launch'
  | 'session_started'
  | 'onboarding_completed'
  | 'puzzle_started'
  | 'puzzle_completed'
  | 'puzzle_abandoned'
  | 'level_completed'
  | 'daily_completed'
  | 'streak_milestone'
  | 'replay_started'
  | 'league_points_earned'
  | 'weekly_tournament_completed'
  | 'seasonal_event_completed'
  | 'share_clicked'
  | 'referral_received';

export interface AnalyticsEvent {
  id: string;
  name: AnalyticsEventName;
  timestamp: string;
  utcDay: string;
  device: 'mobile' | 'desktop';
  acquisitionSource: string;
  payload: Record<string, string | number | boolean | undefined>;
}

export interface AnalyticsSummary {
  totalEvents: number;
  uniqueActiveDays: number;
  sessionsStarted: number;
  puzzlesStarted: number;
  puzzlesCompleted: number;
  puzzlesAbandoned: number;
  levelsCompleted: number;
  dailyCompletions: number;
  replaysStarted: number;
  sharesClicked: number;
  referralsReceived: number;
  avgAccuracyPct: number | null;
  byMode: Record<string, number>;
  recentEvents: AnalyticsEvent[];
}

const ANALYTICS_KEY = 'outlier.analytics.v1';
const SOURCE_KEY = 'outlier.acquisition_source.v1';
const MAX_EVENTS = 500;

function detectDevice(): 'mobile' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  return window.innerWidth < 768 ? 'mobile' : 'desktop';
}

function getUtcDay(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Product Analytics Foundation — records ONLY real, observed player events
 * locally (zero invented numbers) with clean export/sync hooks for future
 * server-side cohort analytics (D1 / D7 / D30 retention).
 */
class AnalyticsEngine {
  getAcquisitionSource(): string {
    if (typeof window === 'undefined') return 'direct';
    try {
      return window.localStorage.getItem(SOURCE_KEY) ?? 'direct';
    } catch {
      return 'direct';
    }
  }

  captureReferralFromUrl(): string | null {
    if (typeof window === 'undefined') return null;
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get('ref')?.trim();
      if (ref && /^[A-Z0-9_-]{3,24}$/i.test(ref)) {
        window.localStorage.setItem(SOURCE_KEY, `ref:${ref.toUpperCase()}`);
        this.track('referral_received', { referralCode: ref.toUpperCase() });
        return ref.toUpperCase();
      }
    } catch {
      // Ignore
    }
    return null;
  }

  loadEvents(): AnalyticsEvent[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(ANALYTICS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as AnalyticsEvent[]) : [];
    } catch {
      return [];
    }
  }

  track(
    name: AnalyticsEventName,
    payload: Record<string, string | number | boolean | undefined> = {}
  ): void {
    if (typeof window === 'undefined') return;
    const events = this.loadEvents();
    const now = new Date();
    const event: AnalyticsEvent = {
      id: `evt-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      timestamp: now.toISOString(),
      utcDay: getUtcDay(now),
      device: detectDevice(),
      acquisitionSource: this.getAcquisitionSource(),
      payload,
    };
    const next = [event, ...events].slice(0, MAX_EVENTS);
    try {
      window.localStorage.setItem(ANALYTICS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }

  trackBoot(): void {
    const events = this.loadEvents();
    if (!events.some((e) => e.name === 'app_first_launch')) {
      this.track('app_first_launch');
    }
    this.track('session_started', {
      sessionNumber: events.filter((e) => e.name === 'session_started').length + 1,
    });
  }

  getSummary(): AnalyticsSummary {
    const events = this.loadEvents();
    const activeDays = new Set(events.map((e) => e.utcDay));
    const puzzleCompletedEvents = events.filter((e) => e.name === 'puzzle_completed');
    const correctPuzzles = puzzleCompletedEvents.filter((e) => e.payload.isCorrect === true).length;

    const byMode: Record<string, number> = {};
    for (const e of puzzleCompletedEvents) {
      const m = String(e.payload.mode ?? 'unknown');
      byMode[m] = (byMode[m] ?? 0) + 1;
    }

    return {
      totalEvents: events.length,
      uniqueActiveDays: activeDays.size,
      sessionsStarted: events.filter((e) => e.name === 'session_started').length,
      puzzlesStarted: events.filter((e) => e.name === 'puzzle_started').length,
      puzzlesCompleted: puzzleCompletedEvents.length,
      puzzlesAbandoned: events.filter((e) => e.name === 'puzzle_abandoned').length,
      levelsCompleted: events.filter((e) => e.name === 'level_completed').length,
      dailyCompletions: events.filter((e) => e.name === 'daily_completed').length,
      replaysStarted: events.filter((e) => e.name === 'replay_started').length,
      sharesClicked: events.filter((e) => e.name === 'share_clicked').length,
      referralsReceived: events.filter((e) => e.name === 'referral_received').length,
      avgAccuracyPct:
        puzzleCompletedEvents.length > 0
          ? Math.round((correctPuzzles / puzzleCompletedEvents.length) * 100)
          : null,
      byMode,
      recentEvents: events.slice(0, 15),
    };
  }
}

export const analyticsEngine = new AnalyticsEngine();
