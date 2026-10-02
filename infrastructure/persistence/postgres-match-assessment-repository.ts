import type { Pool, QueryResultRow } from "pg";

import type {
  MatchAssessment,
  RequirementMatch,
} from "../../core/domain/index.js";
import type { MatchAssessmentRepository } from "../../core/ports/index.js";

interface MatchAssessmentRow extends QueryResultRow {
  id: string;
  job_id: string;
  job_analysis_id: string;
  candidate_snapshot_id: string;
  requirements: unknown;
  matched_requirements: unknown;
  missing_requirements: unknown;
  unknown_requirements: unknown;
  blocking_reasons: unknown;
  score: number | string;
  confidence: number | string;
  score_breakdown: unknown;
  evaluator_version: string;
  created_at: Date | string;
}

function json(value: unknown): string {
  return JSON.stringify(value);
}

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function numberValue(value: number | string): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error("database returned an invalid numeric value");
  }
  return parsed;
}

function arrayValue<T>(value: unknown, field: string): T[] {
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  if (!Array.isArray(parsed)) {
    throw new Error(`database returned a non-array value for ${field}`);
  }
  return parsed as T[];
}

function objectValue<T>(value: unknown, field: string): T {
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`database returned an invalid object for ${field}`);
  }
  return parsed as T;
}

function toAssessment(row: MatchAssessmentRow): MatchAssessment {
  return {
    id: row.id,
    jobId: row.job_id,
    jobAnalysisId: row.job_analysis_id,
    candidateSnapshotId: row.candidate_snapshot_id,
    requirements: arrayValue<RequirementMatch>(row.requirements, "requirements"),
    matchedRequirements: arrayValue<string>(
      row.matched_requirements,
      "matched_requirements",
    ),
    missingRequirements: arrayValue<string>(
      row.missing_requirements,
      "missing_requirements",
    ),
    unknownRequirements: arrayValue<string>(
      row.unknown_requirements,
      "unknown_requirements",
    ),
    blockingReasons: arrayValue<string>(
      row.blocking_reasons,
      "blocking_reasons",
    ),
    score: numberValue(row.score),
    confidence: numberValue(row.confidence),
    scoreBreakdown: objectValue<Record<string, number>>(
      row.score_breakdown,
      "score_breakdown",
    ),
    evaluatorVersion: row.evaluator_version,
    createdAt: iso(row.created_at),
  };
}

const returningColumns = `
  id,
  job_id,
  job_analysis_id,
  candidate_snapshot_id,
  requirements,
  matched_requirements,
  missing_requirements,
  unknown_requirements,
  blocking_reasons,
  score,
  confidence,
  score_breakdown,
  evaluator_version,
  created_at
`;

export class PostgresMatchAssessmentRepository
  implements MatchAssessmentRepository
{
  constructor(private readonly pool: Pool) {}

  async save(assessment: MatchAssessment): Promise<MatchAssessment> {
    const result = await this.pool.query<MatchAssessmentRow>(
      `
        INSERT INTO match_assessments (
          id,
          job_id,
          job_analysis_id,
          candidate_snapshot_id,
          requirements,
          matched_requirements,
          missing_requirements,
          unknown_requirements,
          blocking_reasons,
          score,
          confidence,
          score_breakdown,
          evaluator_version,
          created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        ON CONFLICT (id) DO UPDATE SET
          requirements = EXCLUDED.requirements,
          matched_requirements = EXCLUDED.matched_requirements,
          missing_requirements = EXCLUDED.missing_requirements,
          unknown_requirements = EXCLUDED.unknown_requirements,
          blocking_reasons = EXCLUDED.blocking_reasons,
          score = EXCLUDED.score,
          confidence = EXCLUDED.confidence,
          score_breakdown = EXCLUDED.score_breakdown,
          evaluator_version = EXCLUDED.evaluator_version,
          created_at = EXCLUDED.created_at
        RETURNING ${returningColumns}
      `,
      [
        assessment.id,
        assessment.jobId,
        assessment.jobAnalysisId,
        assessment.candidateSnapshotId,
        json(assessment.requirements),
        json(assessment.matchedRequirements),
        json(assessment.missingRequirements),
        json(assessment.unknownRequirements),
        json(assessment.blockingReasons),
        assessment.score,
        assessment.confidence,
        json(assessment.scoreBreakdown),
        assessment.evaluatorVersion,
        assessment.createdAt,
      ],
    );

    const row = result.rows[0];
    if (row === undefined) {
      throw new Error("match assessment save did not return a row");
    }

    return toAssessment(row);
  }

  async findLatestByJobId(jobId: MatchAssessment["jobId"]): Promise<MatchAssessment | null> {
    const result = await this.pool.query<MatchAssessmentRow>(
      `
        SELECT ${returningColumns}
        FROM match_assessments
        WHERE job_id = $1
        ORDER BY created_at DESC
        LIMIT 1
      `,
      [jobId],
    );

    const row = result.rows[0];
    return row === undefined ? null : toAssessment(row);
  }
}
