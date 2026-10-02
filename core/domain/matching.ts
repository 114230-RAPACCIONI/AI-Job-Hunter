import type {
  AnalysisId,
  CandidateSnapshotId,
  IsoDateTime,
  JobId,
  MatchAssessmentId,
} from "./shared.js";

export type RequirementMatchStatus = "MATCHED" | "MISSING" | "UNKNOWN";

export interface RequirementMatch {
  requirementId: string;
  name: string;
  status: RequirementMatchStatus;
  evidenceRefs: readonly string[];
  note: string | null;
}

export interface MatchAssessment {
  id: MatchAssessmentId;
  jobId: JobId;
  jobAnalysisId: AnalysisId;
  candidateSnapshotId: CandidateSnapshotId;
  requirements: readonly RequirementMatch[];
  matchedRequirements: readonly string[];
  missingRequirements: readonly string[];
  unknownRequirements: readonly string[];
  blockingReasons: readonly string[];
  score: number;
  confidence: number;
  scoreBreakdown: Readonly<Record<string, number>>;
  evaluatorVersion: string;
  createdAt: IsoDateTime;
}
