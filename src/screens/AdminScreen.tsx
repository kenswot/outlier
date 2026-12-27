import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Check,
  Database,
  Eye,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { PuzzleStage } from '../components/stages/PuzzleStage';
import { WORLDS } from '../data/worlds';
import { analyticsEngine } from '../engine/analyticsEngine';
import { puzzleCatalog, type BulkImportSummary } from '../engine/puzzleCatalog';
import type { Puzzle, ValidationStatus, WorldId } from '../types/puzzle';

interface AdminScreenProps {
  onBack: () => void;
}

const PAGE_SIZE = 10;

export function AdminScreen({ onBack }: AdminScreenProps) {
  const [adminTab, setAdminTab] = useState<'library' | 'analytics'>('library');
  const [refreshTick, setRefreshTick] = useState(0);
  const [search, setSearch] = useState('');
  const [worldFilter, setWorldFilter] = useState<WorldId | ''>('');
  const [statusFilter, setStatusFilter] = useState<ValidationStatus | ''>('');
  const [page, setPage] = useState(0);
  const [previewPuzzle, setPreviewPuzzle] = useState<Puzzle | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [importFormat, setImportFormat] = useState<'json' | 'csv'>('csv');
  const [importText, setImportText] = useState('');
  const [importResult, setImportResult] = useState<BulkImportSummary | null>(null);

  const report = useMemo(() => {
    void refreshTick;
    return puzzleCatalog.getValidationReport();
  }, [refreshTick]);

  const analytics = useMemo(() => {
    void refreshTick;
    return analyticsEngine.getSummary();
  }, [refreshTick]);

  const queryRes = useMemo(() => {
    void refreshTick;
    return puzzleCatalog.queryIndex({
      worldId: worldFilter || undefined,
      status: statusFilter || undefined,
      search,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    });
  }, [refreshTick, worldFilter, statusFilter, search, page]);

  const handleSetStatus = (id: string, status: ValidationStatus) => {
    puzzleCatalog.setValidationStatus(id, status);
    setRefreshTick((t) => t + 1);
  };

  const handleImport = () => {
    if (!importText.trim()) return;
    const summary = puzzleCatalog.bulkImport(importText, importFormat);
    setImportResult(summary);
    setRefreshTick((t) => t + 1);
  };

  const totalPages = Math.max(1, Math.ceil(queryRes.total / PAGE_SIZE));

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-3 pb-12">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            id="admin-back-btn"
            type="button"
            onClick={onBack}
            aria-label="Back to game"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--ink-secondary)',
            }}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <span className="font-mono-num text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--accent-primary)' }}>
              Internal Operations
            </span>
            <h1 className="font-display text-2xl font-semibold tracking-tight">
              {adminTab === 'library' ? 'Puzzle Library' : 'Product Analytics'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl p-1" style={{ backgroundColor: 'var(--bg-surface-subtle)' }}>
            <button
              id="admin-tab-library"
              type="button"
              onClick={() => setAdminTab('library')}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: adminTab === 'library' ? 'var(--bg-surface)' : 'transparent',
                color: adminTab === 'library' ? 'var(--ink-primary)' : 'var(--ink-secondary)',
              }}
            >
              <Database className="h-3.5 w-3.5" />
              <span>Library</span>
            </button>
            <button
              id="admin-tab-analytics"
              type="button"
              onClick={() => setAdminTab('analytics')}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: adminTab === 'analytics' ? 'var(--bg-surface)' : 'transparent',
                color: adminTab === 'analytics' ? 'var(--ink-primary)' : 'var(--ink-secondary)',
              }}
            >
              <Activity className="h-3.5 w-3.5" />
              <span>Analytics</span>
            </button>
          </div>

          {adminTab === 'library' && (
            <button
              id="admin-toggle-import-btn"
              type="button"
              onClick={() => setImportOpen((o) => !o)}
              className="btn-primary-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import</span>
            </button>
          )}
        </div>
      </div>

      {adminTab === 'analytics' ? (
        <section className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="outlier-card rounded-2xl p-3.5">
              <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>Sessions</div>
              <div className="font-mono-num mt-1 text-2xl font-bold">{analytics.sessionsStarted}</div>
              <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>{analytics.uniqueActiveDays} active UTC day(s)</div>
            </div>
            <div className="outlier-card rounded-2xl p-3.5">
              <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>Puzzles Solved</div>
              <div className="font-mono-num mt-1 text-2xl font-bold">{analytics.puzzlesCompleted}</div>
              <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                Accuracy: {analytics.avgAccuracyPct !== null ? `${analytics.avgAccuracyPct}%` : '—'}
              </div>
            </div>
            <div className="outlier-card rounded-2xl p-3.5">
              <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>Replays / Abandons</div>
              <div className="font-mono-num mt-1 text-2xl font-bold">
                {analytics.replaysStarted} / {analytics.puzzlesAbandoned}
              </div>
              <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>Observed local events</div>
            </div>
            <div className="outlier-card rounded-2xl p-3.5">
              <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>Shares / Referrals</div>
              <div className="font-mono-num mt-1 text-2xl font-bold">
                {analytics.sharesClicked} / {analytics.referralsReceived}
              </div>
              <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>Source: {analyticsEngine.getAcquisitionSource()}</div>
            </div>
          </div>

          <div className="outlier-card rounded-2xl p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              Recent Observed Events ({analytics.totalEvents} total · Zero Fabricated Data)
            </h2>
            {analytics.recentEvents.length === 0 ? (
              <p className="mt-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                No events recorded yet. Play puzzles to populate live telemetry.
              </p>
            ) : (
              <div className="mt-2.5 space-y-1.5">
                {analytics.recentEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="font-mono-num flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[11px]"
                    style={{ backgroundColor: 'var(--bg-canvas)' }}
                  >
                    <span className="font-bold">{ev.name}</span>
                    <span style={{ color: 'var(--ink-muted)' }}>
                      {ev.device} · {ev.timestamp.slice(11, 19)}Z
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : (
        <>

      {/* Library Health Metrics */}
      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="outlier-card rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            <Database className="h-3.5 w-3.5" />
            <span>Total Library</span>
          </div>
          <div className="font-mono-num mt-1 text-2xl font-bold">{report.total}</div>
          <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
            Target: 5,000+
          </div>
        </div>

        <div className="outlier-card rounded-2xl p-3.5">
          <div className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Approved
          </div>
          <div className="font-mono-num mt-1 text-2xl font-bold" style={{ color: 'var(--state-correct)' }}>
            {report.approved}
          </div>
          <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
            Valid: {report.validCount}/{report.total}
          </div>
        </div>

        <div className="outlier-card rounded-2xl p-3.5">
          <div className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Pending / Rejected
          </div>
          <div className="font-mono-num mt-1 text-2xl font-bold">
            {report.pending} / {report.rejected}
          </div>
          <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
            Review queue
          </div>
        </div>

        <div className="outlier-card rounded-2xl p-3.5">
          <div className="flex items-center gap-1 text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Duplicates</span>
          </div>
          <div className="font-mono-num mt-1 text-2xl font-bold">
            {report.exactDuplicates}
          </div>
          <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
            Near: {report.nearDuplicates}
          </div>
        </div>
      </section>

      {/* Bulk Import Drawer */}
      {importOpen && (
        <section className="outlier-card mt-4 rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold">Bulk Import (Validated + Duplicate Screened)</h2>
            <div className="flex gap-1">
              {(['csv', 'json'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setImportFormat(fmt)}
                  className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold uppercase"
                  style={{
                    backgroundColor:
                      importFormat === fmt ? 'var(--accent-primary)' : 'var(--bg-surface-subtle)',
                    color: importFormat === fmt ? '#FFFFFF' : 'var(--ink-secondary)',
                  }}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-1.5 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {importFormat === 'csv'
              ? 'CSV columns: id,worldId,family,difficulty,layout,type,ruleTag,prompt,optA,optB,optC,optD,correctId,explanation'
              : 'Paste a JSON array of Puzzle objects. New imports enter as "pending" until approved.'}
          </p>

          <textarea
            id="admin-import-textarea"
            rows={5}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={
              importFormat === 'csv'
                ? 'custom-01,connections,THINK,easy,word-stack,category,Fruit,Pick the non-fruit,APPLE,PEAR,CARROT,MANGO,c,Carrot is a root vegetable while the others are fruits.'
                : '[{ "id": "custom-01", ... }]'
            }
            className="font-mono-num mt-2 w-full rounded-xl border p-2.5 text-xs"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-strong)',
              color: 'var(--ink-primary)',
            }}
          />

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <button
              id="admin-run-import-btn"
              type="button"
              onClick={handleImport}
              className="btn-primary-tactile cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Validate & Import
            </button>
            {importResult && (
              <span className="font-mono-num text-xs font-semibold">
                Imported: {importResult.imported} · Rejected: {importResult.rejected} (Duplicates:{' '}
                {importResult.duplicates})
              </span>
            )}
          </div>
        </section>
      )}

      {/* Search & Filter Controls */}
      <section className="mt-4 flex flex-wrap items-center gap-2">
        <div
          className="flex flex-1 items-center gap-2 rounded-xl border px-3 py-2 min-w-[180px]"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <Search className="h-3.5 w-3.5" style={{ color: 'var(--ink-muted)' }} />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search ID, prompt, rule..."
            className="w-full bg-transparent text-xs outline-none"
          />
        </div>

        <select
          aria-label="Filter by world"
          value={worldFilter}
          onChange={(e) => {
            setWorldFilter(e.target.value as WorldId | '');
            setPage(0);
          }}
          className="rounded-xl border px-2.5 py-2 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-primary)',
          }}
        >
          <option value="">All Worlds</option>
          {WORLDS.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as ValidationStatus | '');
            setPage(0);
          }}
          className="rounded-xl border px-2.5 py-2 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-primary)',
          }}
        >
          <option value="">All Status</option>
          <option value="approved">Approved</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
        </select>
      </section>

      {/* Paginated Indexed Puzzle List */}
      <section className="mt-3 space-y-2">
        {queryRes.items.map((puzzle) => {
          const status = puzzle.validationStatus ?? 'approved';
          return (
            <div
              key={puzzle.id}
              className="outlier-card flex items-start justify-between gap-3 rounded-2xl p-3.5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-num text-xs font-bold">{puzzle.id}</span>
                  <span
                    className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase"
                    style={{
                      backgroundColor: 'var(--bg-surface-subtle)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    {puzzle.worldId} · {puzzle.difficulty}
                  </span>
                  <span
                    className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase"
                    style={{
                      backgroundColor:
                        status === 'approved'
                          ? 'var(--state-correct-soft)'
                          : status === 'rejected'
                            ? 'var(--state-incorrect-soft)'
                            : 'var(--world-patterns-soft)',
                      color:
                        status === 'approved'
                          ? 'var(--state-correct)'
                          : status === 'rejected'
                            ? 'var(--state-incorrect)'
                            : 'var(--world-patterns)',
                    }}
                  >
                    {status}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold">{puzzle.prompt}</p>
                <p className="mt-0.5 text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  {puzzle.ruleTag} · {puzzle.explanation}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewPuzzle(puzzle)}
                  aria-label={`Preview ${puzzle.id}`}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                >
                  <Eye className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSetStatus(puzzle.id, 'approved')}
                  aria-label={`Approve ${puzzle.id}`}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--state-correct)' }}
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSetStatus(puzzle.id, 'rejected')}
                  aria-label={`Reject ${puzzle.id}`}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--state-incorrect)' }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Pagination */}
      <div className="mt-4 flex items-center justify-between text-xs">
        <span className="font-mono-num" style={{ color: 'var(--ink-muted)' }}>
          Showing {queryRes.items.length} of {queryRes.total} (Page {page + 1}/{totalPages})
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="cursor-pointer rounded-lg border px-3 py-1.5 font-semibold disabled:opacity-40"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            Prev
          </button>
          <button
            type="button"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="cursor-pointer rounded-lg border px-3 py-1.5 font-semibold disabled:opacity-40"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            Next
          </button>
        </div>
      </div>

      {/* Live Interaction Preview Modal */}
      {previewPuzzle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewPuzzle(null);
          }}
        >
          <div className="outlier-card w-full max-w-md rounded-3xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono-num text-xs font-bold">{previewPuzzle.id} · Preview</span>
              <button
                type="button"
                onClick={() => setPreviewPuzzle(null)}
                className="cursor-pointer rounded-full p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="font-display mb-3 text-lg font-semibold">{previewPuzzle.prompt}</p>
            <PuzzleStage
              puzzle={previewPuzzle}
              feedback={{
                selectedOptionId: previewPuzzle.correctOptionIds[0],
                isCorrect: true,
                pointsEarned: 150,
                streakCount: 1,
              }}
              reduceMotion={false}
              onSelectOption={() => {}}
            />
          </div>
        </div>
      )}
        </>
      )}
    </main>
  );
}
