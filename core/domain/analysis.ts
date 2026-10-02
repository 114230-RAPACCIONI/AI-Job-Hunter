import type {
  AnalysisId,
  ContentHash,
  EvidenceSpan,
  IsoDateTime,
  JobId,
} from "./shared.js";

export type RequirementKind =
  | "SKILL"
  | "TECHNOLOGY"
  | "EXPERIENCE"
  | "LANGUAGE"
  | "EDUCATION"
  | "CONSTRAINT";

export type RequirementImportance = "MUST_HAVE" | "NICE_TO_HAVE";

export interface JobRequirement {
  id: string;
  name: string;
  kind: RequirementKind;
  importance: RequirementImportance;
  evidence: readonly EvidenceSpan[];
}

export interface JobAnalysis {
  id: AnalysisId;
  jobId: JobId;
  jobContentHash: ContentHash;
  requirements: readonly JobRequirement[];
  responsibilities: readonly string[];
  seniority: string | null;
  locationConstraints: readonly string[];
  compensationRequirements: string | null;
  unknowns: readonly string[];
  analyzerVersion: string;
  modelProvider: string | null;
  createdAt: IsoDateTime;
}
