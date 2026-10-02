import { randomUUID } from "node:crypto";

import { SourceRecordError } from "../domain/errors.js";
import type {
  DiscoverJobsInput,
  DiscoverJobsResult,
  DiscoverJobsUseCase,
} from "./use-cases.js";
import type {
  AuditLog,
  Clock,
  JobNormalizer,
  JobRepository,
  JobSource,
} from "../ports/index.js";

export interface DiscoverJobsDependencies {
  source: JobSource;
  normalizer: JobNormalizer;
  repository: JobRepository;
  auditLog: AuditLog;
  clock: Clock;
}

export type DiscoverJobsErrorCode = "SOURCE_MISMATCH";

export class DiscoverJobsError extends Error {
  readonly code: DiscoverJobsErrorCode;

  constructor(code: DiscoverJobsErrorCode, message: string) {
    super(message);
    this.name = "DiscoverJobsError";
    this.code = code;
  }
}

export function createDiscoverJobs(
  dependencies: DiscoverJobsDependencies,
): DiscoverJobsUseCase {
  return {
    async execute(input: DiscoverJobsInput): Promise<DiscoverJobsResult> {
      if (input.sourceId !== dependencies.source.sourceId) {
        throw new DiscoverJobsError(
          "SOURCE_MISMATCH",
          `input sourceId ${input.sourceId} does not match ${dependencies.source.sourceId}`,
        );
      }

      const startedAt = dependencies.clock.now();
      const records = await dependencies.source.discover(input.criteria);
      const jobIds: string[] = [];
      let accepted = 0;
      let rejected = 0;

      for (const record of records) {
        try {
          const normalized = await dependencies.normalizer.normalize(record);
          const job = await dependencies.repository.upsert(normalized);
          jobIds.push(job.id);
          accepted += 1;
        } catch (error: unknown) {
          if (error instanceof SourceRecordError) {
            rejected += 1;
            continue;
          }

          throw error;
        }
      }

      const finishedAt = dependencies.clock.now();
      await dependencies.auditLog.append({
        id: `audit_${randomUUID()}`,
        runId: input.runId,
        actor: "system",
        action: "jobs.discovery.completed",
        occurredAt: finishedAt,
        metadata: {
          sourceId: input.sourceId,
          seen: records.length,
          accepted,
          rejected,
          startedAt,
          finishedAt,
        },
      });

      return {
        runId: input.runId,
        sourceId: input.sourceId,
        seen: records.length,
        accepted,
        rejected,
        jobIds,
      };
    },
  };
}
