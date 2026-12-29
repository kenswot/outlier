-- OUTLIER 1,000,000+ Challenge Intelligence Engine Schema
-- Canonical PostgreSQL 16 + pg_trgm + pgvector DDL Migration
-- Designed for < 30ms p95 candidate selection and 4-level deduplication at 1M+ rows.

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS challenges (
  challenge_id TEXT PRIMARY KEY,
  schema_version SMALLINT NOT NULL DEFAULT 2,
  pillar TEXT NOT NULL CHECK (pillar IN ('visual', 'logic', 'memory', 'speed', 'numerical')),
  mechanic_family TEXT NOT NULL,
  template_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('procedural', 'human', 'ai_assisted')),
  shard_key SMALLINT NOT NULL CHECK (shard_key BETWEEN 0 AND 999),

  -- Deterministic generator provenance
  generator_id TEXT NULL,
  generator_version TEXT NULL,
  seed TEXT NULL,
  params JSONB NULL,

  -- Playable payload & solver-verified solution
  instruction TEXT NOT NULL,
  payload JSONB NOT NULL,
  solution JSONB NOT NULL,

  -- Rule-based & empirical difficulty
  assigned_stage SMALLINT NOT NULL CHECK (assigned_stage BETWEEN 1 AND 6),
  complexity_vector JSONB NOT NULL,
  estimated_solve_ms INTEGER NOT NULL,
  attempts_count INTEGER NOT NULL DEFAULT 0,
  completions_count INTEGER NOT NULL DEFAULT 0,
  empirical_pass_rate NUMERIC(5,2) NULL,
  empirical_median_ms INTEGER NULL,
  calibrated_stage SMALLINT NULL CHECK (calibrated_stage BETWEEN 1 AND 6),
  drift_flagged BOOLEAN NOT NULL DEFAULT FALSE,

  -- 4-Level Deduplication Fingerprints
  exact_hash TEXT NOT NULL,
  normalized_text TEXT NOT NULL,
  normalized_text_hash TEXT NOT NULL,
  structural_fingerprint TEXT NOT NULL,
  parameter_signature TEXT NOT NULL,
  semantic_embedding vector(384) NULL,
  related_challenge_ids TEXT[] NOT NULL DEFAULT '{}',

  -- Governance & Audit
  validation_status TEXT NOT NULL CHECK (
    validation_status IN ('draft', 'quarantined', 'pending_review', 'approved', 'disabled', 'rejected')
  ),
  validation_report JSONB NOT NULL,
  attribution JSONB NULL,
  locale TEXT NOT NULL DEFAULT 'en',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1. O(1) randomized bucketed candidate fetch (no full-table scans or ORDER BY RANDOM)
CREATE INDEX IF NOT EXISTS idx_challenges_eligible_shard
  ON challenges (pillar, assigned_stage, shard_key, challenge_id)
  WHERE validation_status = 'approved';

-- 2. Level 1 Exact Duplicate hard constraint
CREATE UNIQUE INDEX IF NOT EXISTS uq_challenges_exact_hash
  ON challenges (exact_hash);

-- 3. Level 4 Structural & Parameter index
CREATE INDEX IF NOT EXISTS idx_challenges_structural
  ON challenges (pillar, structural_fingerprint, assigned_stage);

-- 4. Level 2 Textual trigram similarity index
CREATE INDEX IF NOT EXISTS idx_challenges_trgm
  ON challenges USING GIN (normalized_text gin_trgm_ops);

-- 5. Level 3 Semantic vector similarity index
CREATE INDEX IF NOT EXISTS idx_challenges_embedding_hnsw
  ON challenges USING hnsw (semantic_embedding vector_cosine_ops);

-- 6. Admin drift & quarantine queues
CREATE INDEX IF NOT EXISTS idx_challenges_admin_queue
  ON challenges (validation_status, drift_flagged, updated_at DESC);

-- Full lifecycle player exposure table (campaign vs daily_global isolation)
CREATE TABLE IF NOT EXISTS player_challenge_exposures (
  player_id TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('campaign', 'daily_global', 'event')),
  challenge_id TEXT NOT NULL REFERENCES challenges(challenge_id) ON DELETE CASCADE,
  pillar TEXT NOT NULL,
  mechanic_family TEXT NOT NULL,
  structural_fingerprint TEXT NOT NULL,
  lifecycle_state TEXT NOT NULL CHECK (
    lifecycle_state IN ('assigned', 'viewed', 'started', 'completed', 'failed', 'abandoned', 'replayed')
  ),
  serve_count INTEGER NOT NULL DEFAULT 1,
  last_session_id TEXT NOT NULL,
  first_served_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_served_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_response_ms INTEGER NULL,
  PRIMARY KEY (player_id, scope, challenge_id)
);

CREATE INDEX IF NOT EXISTS idx_player_exposures_structural_recent
  ON player_challenge_exposures (player_id, scope, last_served_at DESC)
  INCLUDE (structural_fingerprint, mechanic_family);

-- Idempotent background generation jobs
CREATE TABLE IF NOT EXISTS generation_jobs (
  job_id TEXT PRIMARY KEY,
  generator_id TEXT NOT NULL,
  generator_version TEXT NOT NULL,
  target_stage SMALLINT NOT NULL CHECK (target_stage BETWEEN 1 AND 6),
  batch_size INTEGER NOT NULL CHECK (batch_size BETWEEN 1 AND 100000),
  seed_namespace TEXT NOT NULL,
  start_offset INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  generated_count INTEGER NOT NULL DEFAULT 0,
  approved_count INTEGER NOT NULL DEFAULT 0,
  rejected_dup_count INTEGER NOT NULL DEFAULT 0,
  rejected_validation_count INTEGER NOT NULL DEFAULT 0,
  quarantined_count INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  error_message TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ NULL
);

-- Immutable editorial & administrative audit log
CREATE TABLE IF NOT EXISTS content_audit_logs (
  audit_id TEXT PRIMARY KEY,
  actor_uid TEXT NOT NULL,
  action TEXT NOT NULL,
  challenge_id TEXT NOT NULL,
  before_status TEXT NULL,
  after_status TEXT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_content_audit_challenge
  ON content_audit_logs (challenge_id, created_at DESC);
