import type { User } from 'firebase/auth';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  History,
  LogIn,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  fetchAdminAuditLogs,
  fetchAdminChallenges,
  fetchAdminOverview,
  triggerAdminGenerationBatch,
  updateAdminChallengeStatus,
  type AdminAuditLogEntry,
  type AdminChallengeItem,
  type AdminInventoryOverview,
} from '../engine/adminClient';

interface AdminDashboardScreenProps {
  authUser: User | null;
  onSignInWithGoogle: () => Promise<void>;
  onExitAdmin: () => void;
}

const GENERATORS = [
  { id: 'vis_optical_grid', label: 'Visual · Optical Grid Anomaly' },
  { id: 'vis_rotation', label: 'Visual · 2D Spatial Rotation' },
  { id: 'log_sequence', label: 'Logic · Number Sequence' },
  { id: 'log_rule_machine', label: 'Logic · Rule-Induction Machine' },
  { id: 'mem_spatial_grid', label: 'Memory · Spatial Grid Recall' },
  { id: 'mem_digit_span', label: 'Memory · Digit Span' },
  { id: 'spd_stroop_flanker', label: 'Speed · Stroop & Flanker' },
  { id: 'num_craft', label: 'Numerical · Craft & Balance' },
] as const;

export function AdminDashboardScreen({
  authUser,
  onSignInWithGoogle,
  onExitAdmin,
}: AdminDashboardScreenProps) {
  const [tab, setTab] = useState<'overview' | 'generate' | 'review' | 'audit'>('overview');
  const [loading, setLoading] = useState(true);
  const [deniedMsg, setDeniedMsg] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminInventoryOverview | null>(null);
  const [challenges, setChallenges] = useState<AdminChallengeItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogEntry[]>([]);

  // Generator controls
  const [genId, setGenId] = useState<string>('log_sequence');
  const [genStage, setGenStage] = useState<number>(3);
  const [genBatchSize, setGenBatchSize] = useState<number>(50);
  const [genRunning, setGenRunning] = useState(false);
  const [genFeedback, setGenFeedback] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [pillarFilter, setPillarFilter] = useState<string>('all');

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setDeniedMsg(null);
    const res = await fetchAdminOverview();
    if (res.status === 401 || res.status === 403 || !res.data) {
      setOverview(null);
      setDeniedMsg(res.error || 'Verified administrator sign-in required.');
      setLoading(false);
      return;
    }
    setOverview(res.data);
    const [items, logs] = await Promise.all([
      fetchAdminChallenges({ status: statusFilter, pillar: pillarFilter }),
      fetchAdminAuditLogs(),
    ]);
    setChallenges(items);
    setAuditLogs(logs);
    setLoading(false);
  }, [statusFilter, pillarFilter]);

  useEffect(() => {
    refreshAll();
  }, [authUser, refreshAll]);

  const handleRunBatch = async () => {
    setGenRunning(true);
    setGenFeedback(null);
    const out = await triggerAdminGenerationBatch({
      generatorId: genId,
      targetStage: genStage,
      batchSize: genBatchSize,
    });
    setGenRunning(false);
    if (!out.ok) {
      setGenFeedback(`Error: ${out.error}`);
    } else {
      setGenFeedback(
        `Batch complete: ${out.approvedCount ?? 0} approved, ${out.rejectedDupCount ?? 0} duplicates skipped.`
      );
      refreshAll();
    }
  };

  const handleStatusChange = async (
    challengeId: string,
    status: 'approved' | 'disabled' | 'rejected'
  ) => {
    const ok = await updateAdminChallengeStatus(
      challengeId,
      status,
      `Editorial ${status} via Admin CMS`
    );
    if (ok) refreshAll();
  };

  // Unauthenticated or Non-Admin Gate
  if (!loading && deniedMsg) {
    return (
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col items-center justify-center px-5 text-center">
        <div
          className="flex h-14 w-14 items-center justify-center rounded-2xl"
          style={{ backgroundColor: 'var(--state-incorrect-soft)', color: 'var(--state-incorrect)' }}
        >
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="font-display mt-4 text-2xl font-semibold">Administrator Access Only</h1>
        <p className="mt-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
          {deniedMsg}
        </p>
        <div className="mt-6 flex w-full flex-col gap-2.5">
          {!authUser && (
            <button
              type="button"
              onClick={onSignInWithGoogle}
              className="btn-primary-tactile inline-flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold"
            >
              <LogIn className="h-4 w-4" />
              Sign in with Google
            </button>
          )}
          <button
            type="button"
            onClick={onExitAdmin}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl py-3 text-xs font-bold"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to OUTLIER
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-[100dvh] w-full max-w-3xl px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onExitAdmin}
            className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            aria-label="Exit Admin"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase" style={{ color: 'var(--state-correct)' }}>
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified Admin · {overview?.adminEmail}
            </div>
            <h1 className="font-display text-2xl font-semibold">Content Intelligence CMS</h1>
          </div>
        </div>
        <button
          type="button"
          onClick={refreshAll}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </header>

      {/* Tabs */}
      <nav className="mt-4 grid grid-cols-4 gap-1.5 rounded-2xl p-1" style={{ backgroundColor: 'var(--bg-stage)' }}>
        {(
          [
            ['overview', 'Inventory'],
            ['generate', 'Generate'],
            ['review', 'Review Queue'],
            ['audit', 'Audit Log'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className="rounded-xl py-2 text-xs font-bold transition-colors"
            style={{
              backgroundColor: tab === id ? 'var(--bg-surface)' : 'transparent',
              color: tab === id ? 'var(--ink-primary)' : 'var(--ink-secondary)',
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      {loading ? (
        <div className="py-12 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
          Loading auditable inventory…
        </div>
      ) : (
        <main className="mt-5 space-y-5">
          {tab === 'overview' && overview && (
            <>
              <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl p-4" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Static Curated</div>
                  <div className="font-mono-num mt-1 text-2xl font-bold">{overview.staticCatalogCount}</div>
                </div>
                <div className="rounded-2xl p-4" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Managed Records</div>
                  <div className="font-mono-num mt-1 text-2xl font-bold">{overview.managedChallengesCount}</div>
                </div>
                <div className="rounded-2xl p-4" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Approved</div>
                  <div className="font-mono-num mt-1 text-2xl font-bold" style={{ color: 'var(--state-correct)' }}>
                    {overview.byStatus.approved ?? 0}
                  </div>
                </div>
                <div className="rounded-2xl p-4" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Difficulty Drift</div>
                  <div className="font-mono-num mt-1 text-2xl font-bold" style={{ color: 'var(--pillar-speed)' }}>
                    {overview.driftFlaggedCount}
                  </div>
                </div>
              </section>

              <section className="rounded-2xl p-4" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                <div className="mb-3 flex items-center gap-2 text-xs font-bold">
                  <Database className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                  Recent Generation Jobs ({overview.backend})
                </div>
                {overview.recentJobs.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    No batch generation jobs recorded yet. Use the Generate tab to run a deterministic batch.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {overview.recentJobs.map((j) => (
                      <div key={j.jobId} className="flex items-center justify-between rounded-xl px-3 py-2 text-xs" style={{ backgroundColor: 'var(--bg-stage)' }}>
                        <div>
                          <span className="font-mono-num font-bold">{j.generatorId}</span>
                          <span className="ml-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                            Stage {j.targetStage} · {j.durationMs}ms
                          </span>
                        </div>
                        <span className="font-mono-num font-semibold" style={{ color: 'var(--state-correct)' }}>
                          +{j.approvedCount} approved ({j.rejectedDupCount} dup)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {tab === 'generate' && (
            <section className="space-y-4 rounded-2xl p-5" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
              <h2 className="font-display text-xl font-semibold">Run Deterministic Generation Batch</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block text-xs font-semibold">
                  Generator
                  <select
                    value={genId}
                    onChange={(e) => setGenId(e.target.value)}
                    className="mt-1 w-full rounded-xl px-3 py-2.5 text-xs"
                    style={{ backgroundColor: 'var(--bg-stage)', border: '1px solid var(--border-subtle)' }}
                  >
                    {GENERATORS.map((g) => (
                      <option key={g.id} value={g.id}>{g.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-semibold">
                  Target Stage (1–6)
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={genStage}
                    onChange={(e) => setGenStage(Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
                    className="font-mono-num mt-1 w-full rounded-xl px-3 py-2.5 text-xs"
                    style={{ backgroundColor: 'var(--bg-stage)', border: '1px solid var(--border-subtle)' }}
                  />
                </label>
                <label className="block text-xs font-semibold">
                  Batch Size (1–250)
                  <input
                    type="number"
                    min={1}
                    max={250}
                    value={genBatchSize}
                    onChange={(e) => setGenBatchSize(Math.max(1, Math.min(250, Number(e.target.value) || 10)))}
                    className="font-mono-num mt-1 w-full rounded-xl px-3 py-2.5 text-xs"
                    style={{ backgroundColor: 'var(--bg-stage)', border: '1px solid var(--border-subtle)' }}
                  />
                </label>
              </div>
              <button
                type="button"
                disabled={genRunning}
                onClick={handleRunBatch}
                className="btn-primary-tactile inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-bold disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {genRunning ? 'Generating & Verifying…' : 'Generate & Validate Batch'}
              </button>
              {genFeedback && (
                <p className="font-mono-num text-xs font-semibold" style={{ color: 'var(--state-correct)' }}>
                  {genFeedback}
                </p>
              )}
            </section>
          )}

          {tab === 'review' && (
            <section className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl px-3 py-2 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <option value="all">All Statuses</option>
                  <option value="approved">Approved</option>
                  <option value="quarantined">Quarantined</option>
                  <option value="disabled">Disabled</option>
                </select>
                <select
                  value={pillarFilter}
                  onChange={(e) => setPillarFilter(e.target.value)}
                  className="rounded-xl px-3 py-2 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <option value="all">All Pillars</option>
                  <option value="visual">Visual</option>
                  <option value="logic">Logic</option>
                  <option value="memory">Memory</option>
                  <option value="speed">Speed</option>
                  <option value="numerical">Numerical</option>
                </select>
              </div>

              {challenges.length === 0 ? (
                <div className="rounded-2xl p-6 text-center text-xs" style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--ink-muted)' }}>
                  No managed challenges match the current filter. Run a batch in the Generate tab first.
                </div>
              ) : (
                challenges.map((c) => (
                  <div key={c.challengeId} className="rounded-2xl p-4 space-y-2" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono-num font-bold">
                        {c.challengeId} · {c.pillar.toUpperCase()} · Stage {c.assignedStage}
                      </span>
                      <span className="rounded-full px-2.5 py-0.5 font-bold uppercase" style={{ backgroundColor: 'var(--bg-stage)' }}>
                        {c.validationStatus}
                      </span>
                    </div>
                    <p className="text-xs font-semibold">{c.instruction}</p>
                    <p className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>{c.explanation}</p>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleStatusChange(c.challengeId, 'approved')}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold"
                        style={{ backgroundColor: 'var(--state-correct-soft)', color: 'var(--state-correct)' }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(c.challengeId, 'disabled')}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold"
                        style={{ backgroundColor: 'var(--state-incorrect-soft)', color: 'var(--state-incorrect)' }}
                      >
                        <XCircle className="h-3.5 w-3.5" /> Disable
                      </button>
                    </div>
                  </div>
                ))
              )}
            </section>
          )}

          {tab === 'audit' && (
            <section className="rounded-2xl p-4 space-y-2" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
              <div className="mb-2 flex items-center gap-2 text-xs font-bold">
                <History className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                Immutable Content Audit Log
              </div>
              {auditLogs.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>No editorial audit actions recorded yet.</p>
              ) : (
                auditLogs.map((l) => (
                  <div key={l.auditId} className="flex items-center justify-between rounded-xl px-3 py-2 text-xs" style={{ backgroundColor: 'var(--bg-stage)' }}>
                    <div>
                      <span className="font-bold">{l.action}</span>{' '}
                      <span className="font-mono-num text-[11px]">{l.challengeId}</span>
                      <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                        {l.actorEmail} · {l.reason}
                      </div>
                    </div>
                    <span className="font-mono-num text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      {l.createdAt.slice(0, 19).replace('T', ' ')}
                    </span>
                  </div>
                ))
              )}
            </section>
          )}
        </main>
      )}
    </div>
  );
}
