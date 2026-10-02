import type { DiscoveryCriteria, JobId } from "../domain/index.js";

export interface DiscoverJobsInput {
  runId: string;
  sourceId: string;
  criteria: DiscoveryCriteria;
}

export interface DiscoverJobsResult {
  runId: string;
  sourceId: string;
  seen: number;
  accepted: number;
  rejected: number;
  jobIds: readonly JobId[];
}

export interface DiscoverJobsUseCase {
  execute(input: DiscoverJobsInput): Promise<DiscoverJobsResult>;
}

export interface AnalyzeJobInput {
  runId: string;
  jobId: string;
  analyzerVersion?: string;
}

export interface AnalyzeJobResult {
  runId: string;
  jobId: string;
  analysisId: string;
  status: "ANALYZED";
  requirementCount: number;
}

export interface AnalyzeJobUseCase {
  execute(input: AnalyzeJobInput): Promise<AnalyzeJobResult>;
}

export interface MatchJobInput {
  runId: string;
  jobId: string;
  evaluatorVersion?: string;
}

export interface MatchJobResult {
  runId: string;
  jobId: string;
  matchId: string;
  status: "MATCHED";
  score: number;
  matchedCount: number;
  missingCount: number;
  candidateSnapshotId: string;
}

export interface MatchJobUseCase {
  execute(input: MatchJobInput): Promise<MatchJobResult>;
}
