import { getCurrentIdToken } from './firebaseClient';

export interface AdminInventoryOverview {
  ok: boolean;
  adminEmail: string;
  backend: string;
  staticCatalogCount: number;
  managedChallengesCount: number;
  byStatus: Record<string, number>;
  byPillar: Record<string, number>;
  driftFlaggedCount: number;
  recentJobs: Array<{
    jobId: string;
    generatorId: string;
    targetStage: number;
    generatedCount: number;
    approvedCount: number;
    rejectedDupCount: number;
    durationMs: number;
    createdAt: string;
  }>;
}

export interface AdminChallengeItem {
  challengeId: string;
  pillar: string;
  mechanicFamily: string;
  source: string;
  assignedStage: number;
  instruction: string;
  explanation: string;
  validationStatus: string;
  driftFlagged: boolean;
  generatorId?: string;
  seed?: string;
  updatedAt: string;
}

export interface AdminAuditLogEntry {
  auditId: string;
  actorEmail: string;
  action: string;
  challengeId: string;
  beforeStatus?: string;
  afterStatus?: string;
  reason: string;
  createdAt: string;
}

async function adminHeaders(): Promise<Record<string, string>> {
  const token = await getCurrentIdToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function fetchAdminOverview(): Promise<{
  status: number;
  data?: AdminInventoryOverview;
  error?: string;
}> {
  const res = await fetch('/api/admin/overview', { headers: await adminHeaders() });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { status: res.status, error: json.error || 'Access denied' };
  return { status: res.status, data: json as AdminInventoryOverview };
}

export async function fetchAdminChallenges(params?: {
  status?: string;
  pillar?: string;
}): Promise<AdminChallengeItem[]> {
  const qs = new URLSearchParams();
  if (params?.status && params.status !== 'all') qs.set('status', params.status);
  if (params?.pillar && params.pillar !== 'all') qs.set('pillar', params.pillar);
  const res = await fetch(`/api/admin/challenges?${qs.toString()}`, {
    headers: await adminHeaders(),
  });
  if (!res.ok) return [];
  const json = (await res.json()) as { items?: AdminChallengeItem[] };
  return json.items ?? [];
}

export async function triggerAdminGenerationBatch(payload: {
  generatorId: string;
  targetStage: number;
  batchSize: number;
}): Promise<{ ok: boolean; approvedCount?: number; rejectedDupCount?: number; error?: string }> {
  const res = await fetch('/api/admin/generate', {
    method: 'POST',
    headers: await adminHeaders(),
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: json.error || 'Batch failed' };
  return { ok: true, ...json };
}

export async function updateAdminChallengeStatus(
  challengeId: string,
  status: 'approved' | 'disabled' | 'rejected',
  reason: string
): Promise<boolean> {
  const res = await fetch(`/api/admin/challenges/${encodeURIComponent(challengeId)}/status`, {
    method: 'POST',
    headers: await adminHeaders(),
    body: JSON.stringify({ status, reason }),
  });
  return res.ok;
}

export async function fetchAdminAuditLogs(): Promise<AdminAuditLogEntry[]> {
  const res = await fetch('/api/admin/audit-logs', { headers: await adminHeaders() });
  if (!res.ok) return [];
  const json = (await res.json()) as { logs?: AdminAuditLogEntry[] };
  return json.logs ?? [];
}
