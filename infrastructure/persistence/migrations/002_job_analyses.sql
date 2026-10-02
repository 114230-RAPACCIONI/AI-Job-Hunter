CREATE TABLE IF NOT EXISTS job_analyses (
  id TEXT PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  job_content_hash TEXT NOT NULL,
  requirements JSONB NOT NULL,
  responsibilities JSONB NOT NULL,
  seniority TEXT,
  location_constraints JSONB NOT NULL,
  compensation_requirements TEXT,
  unknowns JSONB NOT NULL,
  analyzer_version TEXT NOT NULL,
  model_provider TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (job_id, job_content_hash, analyzer_version)
);

CREATE INDEX IF NOT EXISTS job_analyses_job_id_idx ON job_analyses(job_id);
CREATE INDEX IF NOT EXISTS job_analyses_created_at_idx ON job_analyses(created_at);
