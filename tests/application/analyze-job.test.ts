import test from "node:test";
import assert from "node:assert/strict";

import {
  AnalyzeJobError,
  createAnalyzeJob,
} from "../../core/application/index.js";
import type {
  AuditEvent,
  Job,
  JobAnalysis,
  JobIdentity,
  NormalizedJob,
} from "../../core/domain/index.js";
import type {
  AuditLog,
  Clock,
  JobAnalysisRepository,
  JobRepository,
} from "../../core/ports/index.js";
import { FixtureJobAnalyzer } from "../../infrastructure/analysis/index.js";
import {
  ManualJobNormalizer,
  manualJobRecords,
} from "../../infrastructure/job-sources/index.js";

const timestamp = "2026-09-23T12:00:00.000Z";

class FixedClock implements Clock {
  now(): string {
    return timestamp;
  }
}

class MemoryJobRepository implements JobRepository {
  readonly jobs = new Map<string, Job>();

  add(job: Job): void {
    this.jobs.set(job.id, job);
  }

  async upsert(job: NormalizedJob): Promise<Job> {
    const persisted: Job = {
      ...job,
      id: `job_${this.jobs.size + 1}`,
      status: "PERSISTED",
      discoveredAt: timestamp,
    };
    this.jobs.set(persisted.id, persisted);
    return persisted;
  }

  async findById(id: string): Promise<Job | null> {
    return this.jobs.get(id) ?? null;
  }

  async findByIdentity(_identity: JobIdentity): Promise<Job | null> {
    return null;
  }

  async markAnalyzed(id: string, _analyzedAt: string): Promise<void> {
    const job = this.jobs.get(id);
    if (job !== undefined) {
      this.jobs.set(id, { ...job, status: "ANALYZED" });
    }
  }

  async markMatched(id: string, _matchedAt: string): Promise<void> {
    const job = this.jobs.get(id);
    if (job !== undefined) {
      this.jobs.set(id, { ...job, status: "MATCHED" });
    }
  }
}

class MemoryAnalysisRepository implements JobAnalysisRepository {
  readonly analyses = new Map<string, JobAnalysis>();

  async save(analysis: JobAnalysis): Promise<JobAnalysis> {
    this.analyses.set(analysis.id, analysis);
    return analysis;
  }

  async findLatestByJobId(jobId: string): Promise<JobAnalysis | null> {
    return [...this.analyses.values()].find(
      (analysis) => analysis.jobId === jobId,
    ) ?? null;
  }
}

class MemoryAuditLog implements AuditLog {
  readonly events: AuditEvent[] = [];

  async append(event: AuditEvent): Promise<void> {
    this.events.push(event);
  }
}

async function persistedJob(): Promise<Job> {
  const record = manualJobRecords[0];
  assert.ok(record);
  const normalized = await new ManualJobNormalizer().normalize(record);

  return {
    ...normalized,
    id: "00000000-0000-0000-0000-000000000010",
    status: "PERSISTED",
    discoveredAt: timestamp,
  };
}

function createUseCase(jobRepository: MemoryJobRepository) {
  const analysisRepository = new MemoryAnalysisRepository();
  const auditLog = new MemoryAuditLog();
  return {
    useCase: createAnalyzeJob({
      jobRepository,
      analysisRepository,
      analyzer: new FixtureJobAnalyzer(),
      auditLog,
      clock: new FixedClock(),
    }),
    analysisRepository,
    auditLog,
  };
}

test("analyzes, persists and marks a job as analyzed", async () => {
  const job = await persistedJob();
  const jobRepository = new MemoryJobRepository();
  jobRepository.add(job);
  const { useCase, analysisRepository, auditLog } =
    createUseCase(jobRepository);

  const result = await useCase.execute({
    runId: "run_analysis_1",
    jobId: job.id,
  });

  assert.equal(result.status, "ANALYZED");
  assert.ok(result.requirementCount > 0);
  assert.equal(jobRepository.jobs.get(job.id)?.status, "ANALYZED");
  assert.equal(analysisRepository.analyses.size, 1);
  assert.equal(auditLog.events[0]?.action, "jobs.analysis.completed");
});

test("returns a not-found error for an unknown job", async () => {
  const { useCase } = createUseCase(new MemoryJobRepository());

  await assert.rejects(
    useCase.execute({
      runId: "run_analysis_2",
      jobId: "00000000-0000-0000-0000-000000000099",
    }),
    (error: unknown) =>
      error instanceof AnalyzeJobError && error.code === "JOB_NOT_FOUND",
  );
});
