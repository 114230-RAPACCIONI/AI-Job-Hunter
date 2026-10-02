import { randomUUID } from "node:crypto";

import type {
  MatchJobInput,
  MatchJobResult,
  MatchJobUseCase,
} from "./use-cases.js";
import type {
  AuditLog,
  CandidateKnowledgeBase,
  Clock,
  JobAnalysisRepository,
  JobRepository,
  MatchAssessmentRepository,
  MatchEvaluator,
} from "../ports/index.js";

export const DEFAULT_MATCH_EVALUATOR_VERSION = "fixture-match-v1";

export interface MatchJobDependencies {
  jobRepository: JobRepository;
  analysisRepository: JobAnalysisRepository;
  matchRepository: MatchAssessmentRepository;
  candidateKnowledgeBase: CandidateKnowledgeBase;
  evaluator: MatchEvaluator;
  auditLog: AuditLog;
  clock: Clock;
}

export type MatchJobErrorCode =
  | "ANALYSIS_NOT_FOUND"
  | "INVALID_EVALUATOR_VERSION"
  | "MATCH_ANALYSIS_MISMATCH";

export class MatchJobError extends Error {
  readonly code: MatchJobErrorCode;

  constructor(code: MatchJobErrorCode, message: string) {
    super(message);
    this.name = "MatchJobError";
    this.code = code;
  }
}

export function createMatchJob(
  dependencies: MatchJobDependencies,
): MatchJobUseCase {
  return {
    async execute(input: MatchJobInput): Promise<MatchJobResult> {
      const analysis =
        await dependencies.analysisRepository.findLatestByJobId(input.jobId);
      if (analysis === null) {
        throw new MatchJobError(
          "ANALYSIS_NOT_FOUND",
          `no analysis exists for job ${input.jobId}`,
        );
      }

      const evaluatorVersion =
        input.evaluatorVersion ?? DEFAULT_MATCH_EVALUATOR_VERSION;
      if (
        evaluatorVersion.trim().length === 0 ||
        evaluatorVersion.length > 100
      ) {
        throw new MatchJobError(
          "INVALID_EVALUATOR_VERSION",
          "evaluatorVersion must contain between 1 and 100 characters",
        );
      }

      const createdAt = dependencies.clock.now();
      const candidate =
        await dependencies.candidateKnowledgeBase.createSnapshot();
      const assessment = await dependencies.evaluator.evaluate(
        analysis,
        candidate,
        {
          evaluatorVersion: evaluatorVersion.trim(),
          createdAt,
        },
      );

      if (
        assessment.jobId !== analysis.jobId ||
        assessment.jobAnalysisId !== analysis.id ||
        assessment.candidateSnapshotId !== candidate.id
      ) {
        throw new MatchJobError(
          "MATCH_ANALYSIS_MISMATCH",
          "match assessment references do not match the requested inputs",
        );
      }

      const saved = await dependencies.matchRepository.save(assessment);
      await dependencies.jobRepository.markMatched(analysis.jobId, createdAt);
      await dependencies.auditLog.append({
        id: `audit_${randomUUID()}`,
        runId: input.runId,
        action: "jobs.match.completed",
        actor: "system",
        occurredAt: createdAt,
        metadata: {
          jobId: analysis.jobId,
          analysisId: analysis.id,
          matchId: saved.id,
          candidateSnapshotId: candidate.id,
          score: saved.score,
          matchedCount: saved.matchedRequirements.length,
          missingCount: saved.missingRequirements.length,
        },
      });

      return {
        runId: input.runId,
        jobId: analysis.jobId,
        matchId: saved.id,
        status: "MATCHED",
        score: saved.score,
        matchedCount: saved.matchedRequirements.length,
        missingCount: saved.missingRequirements.length,
        candidateSnapshotId: candidate.id,
      };
    },
  };
}
