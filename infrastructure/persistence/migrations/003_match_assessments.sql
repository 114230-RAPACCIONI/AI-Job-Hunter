CREATE TABLE IF NOT EXISTS match_assessments (
  id TEXT PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  job_analysis_id TEXT NOT NULL REFERENCES job_analyses(id) ON DELETE CASCADE,
  candidate_snapshot_id TEXT NOT NULL,
  requirements JSONB NOT NULL,
  matched_requirements JSONB NOT NULL,
  missing_requirements JSONB NOT NULL,
  unknown_requirements JSONB NOT NULL,
  blocking_reasons JSONB NOT NULL,
  score NUMERIC(5, 4) NOT NULL CHECK (score >= 0 AND score <= 1),
  confidence NUMERIC(5, 4) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  score_breakdown JSONB NOT NULL,
  evaluator_version TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (job_id, job_analysis_id, candidate_snapshot_id, evaluator_version)
);

CREATE INDEX IF NOT EXISTS match_assessments_job_id_idx ON match_assessments(job_id);
CREATE INDEX IF NOT EXISTS match_assessments_created_at_idx ON match_assessments(created_at);
