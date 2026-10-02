import type {
  AuditEvent,
  CandidateSnapshot,
  Decision,
  DiscoveryCriteria,
  EvaluateDecisionInput,
  JobAnalysis,
  Job,
  JobId,
  JobIdentity,
  IsoDateTime,
  MatchAssessment,
  NormalizedJob,
  SourceRecord,
} from "../domain/index.js";

export interface Clock {
  now(): IsoDateTime;
}

export interface JobSource {
  readonly sourceId: string;
  discover(criteria: DiscoveryCriteria): Promise<readonly SourceRecord[]>;
}

export interface JobNormalizer {
  normalize(record: SourceRecord): Promise<NormalizedJob>;
}

export interface JobRepository {
  upsert(job: NormalizedJob): Promise<Job>;
  findById(id: JobId): Promise<Job | null>;
  findByIdentity(identity: JobIdentity): Promise<Job | null>;
  markAnalyzed(id: JobId, analyzedAt: IsoDateTime): Promise<void>;
  markMatched(id: JobId, matchedAt: IsoDateTime): Promise<void>;
}

export interface AnalysisOptions {
  analyzerVersion: string;
  createdAt: IsoDateTime;
}

export interface JobAnalyzer {
  analyze(job: Job, options: AnalysisOptions): Promise<JobAnalysis>;
}

export interface JobAnalysisRepository {
  save(analysis: JobAnalysis): Promise<JobAnalysis>;
  findLatestByJobId(jobId: JobId): Promise<JobAnalysis | null>;
}

export interface CandidateKnowledgeBase {
  createSnapshot(): Promise<CandidateSnapshot>;
}

export interface MatchOptions {
  evaluatorVersion: string;
  createdAt: IsoDateTime;
}

export interface MatchEvaluator {
  evaluate(
    analysis: JobAnalysis,
    candidate: CandidateSnapshot,
    options: MatchOptions,
  ): Promise<MatchAssessment>;
}

export interface MatchAssessmentRepository {
  save(assessment: MatchAssessment): Promise<MatchAssessment>;
  findLatestByJobId(jobId: JobId): Promise<MatchAssessment | null>;
}

export interface DecisionEngine {
  evaluate(input: EvaluateDecisionInput): Decision;
}

export interface AuditLog {
  append(event: AuditEvent): Promise<void>;
}

