import type {
  CandidateSnapshotId,
  DecisionId,
  IsoDateTime,
  JobId,
  MatchAssessmentId,
} from "./shared.js";

export type DecisionOutcome =
  | "IGNORE"
  | "SAVE"
  | "HUMAN_REVIEW"
  | "AUTO_APPLY";

export type DecisionReasonCode =
  | "BLOCKING_CONSTRAINT"
  | "MISSING_REQUIRED"
  | "UNKNOWN_REQUIRED"
  | "REVIEW_THRESHOLD"
  | "SAVE_THRESHOLD"
  | "BELOW_SAVE_THRESHOLD";

export interface DecisionReason {
  code: DecisionReasonCode;
  message: string;
}

export interface Decision {
  id: DecisionId;
  jobId: JobId;
  matchAssessmentId: MatchAssessmentId;
  candidateSnapshotId: CandidateSnapshotId;
  outcome: DecisionOutcome;
  reasons: readonly DecisionReason[];
  policyVersion: string;
  createdAt: IsoDateTime;
  decidedBy: "system";
}
