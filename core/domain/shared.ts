export type IsoDateTime = string;
export type ContentHash = string;
export type JobId = string;
export type AnalysisId = string;
export type CandidateSnapshotId = string;
export type MatchAssessmentId = string;
export type DecisionId = string;
export type EvidenceRef = string;

export interface EvidenceSpan {
  ref: EvidenceRef;
  quote: string;
}

export interface Provenance {
  adapter: string;
  version: string;
}

export interface AuditEvent {
  id: string;
  runId: string;
  actor: "user" | "agent" | "system";
  action: string;
  occurredAt: IsoDateTime;
  metadata: Readonly<Record<string, unknown>>;
}
