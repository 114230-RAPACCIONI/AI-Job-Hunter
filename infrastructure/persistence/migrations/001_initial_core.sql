CREATE TABLE IF NOT EXISTS sources (
  source_id TEXT PRIMARY KEY,
  adapter_version TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS job_runs (
  run_id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES sources(source_id),
  criteria JSONB NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0 CHECK (seen >= 0),
  accepted INTEGER NOT NULL DEFAULT 0 CHECK (accepted >= 0),
  rejected INTEGER NOT NULL DEFAULT 0 CHECK (rejected >= 0),
  started_at TIMESTAMPTZ NOT NULL,
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES sources(source_id),
  external_id TEXT,
  deduplication_key TEXT NOT NULL,
  canonical_url TEXT,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  location TEXT,
  remote_policy TEXT NOT NULL CHECK (
    remote_policy IN ('REMOTE', 'HYBRID', 'ONSITE', 'UNKNOWN')
  ),
  employment_type TEXT,
  description TEXT NOT NULL,
  compensation JSONB,
  posted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  content_hash TEXT NOT NULL,
  provenance JSONB NOT NULL,
  raw_content_ref TEXT,
  status TEXT NOT NULL CHECK (
    status IN ('DISCOVERED', 'NORMALIZED', 'PERSISTED', 'ANALYZED', 'MATCHED', 'DECIDED')
  ),
  discovered_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source_id, deduplication_key)
);

CREATE INDEX IF NOT EXISTS jobs_source_id_idx ON jobs(source_id);
CREATE INDEX IF NOT EXISTS jobs_content_hash_idx ON jobs(content_hash);

CREATE TABLE IF NOT EXISTS job_versions (
  id BIGSERIAL PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  content_hash TEXT NOT NULL,
  snapshot JSONB NOT NULL,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (job_id, content_hash)
);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  actor TEXT NOT NULL CHECK (actor IN ('user', 'agent', 'system')),
  action TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  metadata JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS audit_events_run_id_idx ON audit_events(run_id);
CREATE INDEX IF NOT EXISTS audit_events_occurred_at_idx ON audit_events(occurred_at);
