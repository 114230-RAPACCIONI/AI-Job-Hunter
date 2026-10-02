import type { Pool, QueryResultRow } from "pg";

import type {
  JobAnalysis,
  JobId,
  JobRequirement,
} from "../../core/domain/index.js";
import type { JobAnalysisRepository } from "../../core/ports/index.js";

interface JobAnalysisRow extends QueryResultRow {
  id: string;
  job_id: string;
  job_content_hash: string;
  requirements: unknown;
  responsibilities: unknown;
  seniority: string | null;
  location_constraints: unknown;
  compensation_requirements: string | null;
  unknowns: unknown;
  analyzer_version: string;
  model_provider: string | null;
  created_at: Date | string;
}

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function json(value: unknown): string {
  return JSON.stringify(value);
}

function arrayValue<T>(value: unknown, field: string): T[] {
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  if (!Array.isArray(parsed)) {
    throw new Error(`database returned a non-array value for ${field}`);
  }

  return parsed as T[];
}

function toAnalysis(row: JobAnalysisRow): JobAnalysis {
  return {
    id: row.id,
    jobId: row.job_id,
    jobContentHash: row.job_content_hash,
    requirements: arrayValue<JobRequirement>(row.requirements, "requirements"),
    responsibilities: arrayValue<string>(
      row.responsibilities,
      "responsibilities",
    ),
    seniority: row.seniority,
    locationConstraints: arrayValue<string>(
      row.location_constraints,
      "location_constraints",
    ),
    compensationRequirements: row.compensation_requirements,
    unknowns: arrayValue<string>(row.unknowns, "unknowns"),
    analyzerVersion: row.analyzer_version,
    modelProvider: row.model_provider,
    createdAt: iso(row.created_at),
  };
}

const returningColumns = `
  id,
  job_id,
  job_content_hash,
  requirements,
  responsibilities,
  seniority,
  location_constraints,
  compensation_requirements,
  unknowns,
  analyzer_version,
  model_provider,
  created_at
`;

export class PostgresJobAnalysisRepository
  implements JobAnalysisRepository
{
  constructor(private readonly pool: Pool) {}

  async save(analysis: JobAnalysis): Promise<JobAnalysis> {
    const result = await this.pool.query<JobAnalysisRow>(
      `
        INSERT INTO job_analyses (
          id,
          job_id,
          job_content_hash,
          requirements,
          responsibilities,
          seniority,
          location_constraints,
          compensation_requirements,
          unknowns,
          analyzer_version,
          model_provider,
          created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        ON CONFLICT (id) DO UPDATE SET
          requirements = EXCLUDED.requirements,
          responsibilities = EXCLUDED.responsibilities,
          seniority = EXCLUDED.seniority,
          location_constraints = EXCLUDED.location_constraints,
          compensation_requirements = EXCLUDED.compensation_requirements,
          unknowns = EXCLUDED.unknowns,
          analyzer_version = EXCLUDED.analyzer_version,
          model_provider = EXCLUDED.model_provider,
          created_at = EXCLUDED.created_at
        RETURNING ${returningColumns}
      `,
      [
        analysis.id,
        analysis.jobId,
        analysis.jobContentHash,
        json(analysis.requirements),
        json(analysis.responsibilities),
        analysis.seniority,
        json(analysis.locationConstraints),
        analysis.compensationRequirements,
        json(analysis.unknowns),
        analysis.analyzerVersion,
        analysis.modelProvider,
        analysis.createdAt,
      ],
    );

    const row = result.rows[0];
    if (row === undefined) {
      throw new Error("job analysis save did not return a row");
    }

    return toAnalysis(row);
  }

  async findLatestByJobId(jobId: JobId): Promise<JobAnalysis | null> {
    const result = await this.pool.query<JobAnalysisRow>(
      `
        SELECT ${returningColumns}
        FROM job_analyses
        WHERE job_id = $1
        ORDER BY created_at DESC
        LIMIT 1
      `,
      [jobId],
    );

    const row = result.rows[0];
    return row === undefined ? null : toAnalysis(row);
  }
}
