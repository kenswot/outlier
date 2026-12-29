-- OUTLIER Personalized Question Delivery & Adaptive Difficulty Schema
-- Canonical PostgreSQL / Supabase DDL Migration (aligned with Firestore collections)

CREATE TABLE IF NOT EXISTS players (
  player_id TEXT PRIMARY KEY,
  is_guest BOOLEAN NOT NULL DEFAULT TRUE,
  migrated_to_uid TEXT NULL,
  xp INTEGER NOT NULL DEFAULT 0,
  skill_index NUMERIC(4,2) NOT NULL DEFAULT 1.50,
  category_stats JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS question_assignments (
  assignment_id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('journey', 'daily', 'blitz', 'friend', 'tournament', 'seasonal', 'shared-puzzle')),
  world_id TEXT NULL,
  level_id TEXT NULL,
  level_number INTEGER NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'abandoned')),
  puzzle_ids TEXT[] NOT NULL,
  difficulty_stages INTEGER[] NOT NULL,
  current_index INTEGER NOT NULL DEFAULT 0,
  attempts JSONB NOT NULL DEFAULT '[]'::jsonb,
  session_score INTEGER NOT NULL DEFAULT 0,
  recycled_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ NULL,
  CONSTRAINT uq_player_idempotency UNIQUE (player_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_assignments_player_level_active
  ON question_assignments (player_id, level_id, status);

CREATE TABLE IF NOT EXISTS question_exposures (
  player_id TEXT NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('campaign', 'daily')),
  puzzle_id TEXT NOT NULL,
  world_id TEXT NULL,
  level_id TEXT NULL,
  session_id TEXT NOT NULL,
  assignment_id TEXT NOT NULL REFERENCES question_assignments(assignment_id) ON DELETE CASCADE,
  first_served_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_served_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  serve_count INTEGER NOT NULL DEFAULT 1,
  difficulty_stage SMALLINT NOT NULL CHECK (difficulty_stage BETWEEN 1 AND 6),
  category TEXT NOT NULL,
  PRIMARY KEY (player_id, scope, puzzle_id)
);

CREATE INDEX IF NOT EXISTS idx_exposures_player_scope_lru
  ON question_exposures (player_id, scope, last_served_at ASC, serve_count ASC);

CREATE TABLE IF NOT EXISTS question_completions (
  completion_id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
  puzzle_id TEXT NOT NULL,
  assignment_id TEXT NOT NULL REFERENCES question_assignments(assignment_id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  level_id TEXT NULL,
  world_id TEXT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('campaign', 'daily')),
  attempt_status TEXT NOT NULL CHECK (attempt_status IN ('answered', 'abandoned')),
  is_correct BOOLEAN NOT NULL,
  selected_option_id TEXT NOT NULL,
  response_time_ms INTEGER NOT NULL,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  difficulty_stage SMALLINT NOT NULL CHECK (difficulty_stage BETWEEN 1 AND 6),
  category TEXT NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_completions_player_recent
  ON question_completions (player_id, completed_at DESC);
