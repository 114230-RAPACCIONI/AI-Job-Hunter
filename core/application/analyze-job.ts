import { randomUUID } from "node:crypto";

import type {
  AnalyzeJobInput,
  AnalyzeJobResult,
  AnalyzeJobUseCase,
} from "./use-cases.js";
import type {
  AuditLog,
  Clock,
  JobAnalysisRepository,
  JobAnalyzer,
  JobRepository,
} from "../ports/index.js";

export const DEFAULT_ANALYZER_VERSION = "fixture-v1";

export interface AnalyzeJobDependencies {
  jobRepository: JobRepository;
  analysisRepository: JobAnalysisRepository;
  analyzer: JobAnalyzer;
  auditLog: AuditLog;
  clock: Clock;
}

export type AnalyzeJobErrorCode =
  | "JOB_NOT_FOUND"
  | "INVALID_ANALYZER_VERSION"
  | "ANALYSIS_JOB_MISMATCH";

export class AnalyzeJobError extends Error {
  readonly code: AnalyzeJobErrorCode;

  constructor(code: AnalyzeJobErrorCode, message: string) {
    super(message);
    this.name = "AnalyzeJobError";
    this.code = code;
  }
}

export function createAnalyzeJob(
  dependencies: AnalyzeJobDependencies,
): AnalyzeJobUseCase {
  return {
    async execute(input: AnalyzeJobInput): Promise<AnalyzeJobResult> {
      const job = await dependencies.jobRepository.findById(input.jobId);
      if (job === null) {
        throw new AnalyzeJobError(
          "JOB_NOT_FOUND",
          `job ${input.jobId} was not found`,
        );
      }

      const analyzerVersion =
        input.analyzerVersion ?? DEFAULT_ANALYZER_VERSION;
      if (
        analyzerVersion.trim().length === 0 ||
        analyzerVersion.length > 100
      ) {
        throw new AnalyzeJobError(
          "INVALID_ANALYZER_VERSION",
          "analyzerVersion must contain between 1 and 100 characters",
        );
      }

      const createdAt = dependencies.clock.now();
      const analysis = await dependencies.analyzer.analyze(job, {
        analyzerVersion: analyzerVersion.trim(),
        createdAt,
      });

      if (analysis.jobId !== job.id) {
        throw new AnalyzeJobError(
          "ANALYSIS_JOB_MISMATCH",
          "analysis jobId does not match the requested job",
        );
      }

      const saved = await dependencies.analysisRepository.save(analysis);
      await dependencies.jobRepository.markAnalyzed(job.id, createdAt);
      await dependencies.auditLog.append({
        id: `audit_${randomUUID()}`,
        runId: input.runId,
        actor: "system",
        action: "jobs.analysis.completed",
        occurredAt: createdAt,
        metadata: {
          jobId: job.id,
          analysisId: saved.id,
          requirementCount: saved.requirements.length,
          analyzerVersion: saved.analyzerVersion,
        },
      });

      return {
        runId: input.runId,
        jobId: job.id,
        analysisId: saved.id,
        status: "ANALYZED",
        requirementCount: saved.requirements.length,
      };
    },
  };
}
