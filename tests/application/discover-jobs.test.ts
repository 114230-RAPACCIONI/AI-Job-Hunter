import test from "node:test";
import assert from "node:assert/strict";

import {
  createDiscoverJobs,
  DiscoverJobsError,
} from "../../core/application/index.js";
import type {
  AuditEvent,
  Job,
  JobIdentity,
  NormalizedJob,
  SourceRecord,
} from "../../core/domain/index.js";
import type {
  AuditLog,
  Clock,
  JobRepository,
} from "../../core/ports/index.js";
import {
  ManualJobNormalizer,
  ManualJobSource,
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

  async upsert(job: NormalizedJob): Promise<Job> {
    const key = `${job.identity.sourceId}:${job.identity.deduplicationKey}`;
    const existing = this.jobs.get(key);
    const persisted: Job = existing ?? {
      ...job,
      id: `job_${this.jobs.size + 1}`,
      status: "PERSISTED",
      discoveredAt: timestamp,
    };

    this.jobs.set(key, persisted);
    return persisted;
  }

  async findById(id: string): Promise<Job | null> {
    for (const job of this.jobs.values()) {
      if (job.id === id) {
        return job;
      }
    }
    return null;
  }

  async findByIdentity(identity: JobIdentity): Promise<Job | null> {
    return (
      this.jobs.get(
        `${identity.sourceId}:${identity.deduplicationKey}`,
      ) ?? null
    );
  }

  async markAnalyzed(id: string, _analyzedAt: string): Promise<void> {
    const key = [...this.jobs.entries()].find(([, job]) => job.id === id)?.[0];
    if (key === undefined) {
      return;
    }

    const job = this.jobs.get(key);
    if (job !== undefined) {
      this.jobs.set(key, { ...job, status: "ANALYZED" });
    }
  }

  async markMatched(id: string, _matchedAt: string): Promise<void> {
    const key = [...this.jobs.entries()].find(([, job]) => job.id === id)?.[0];
    if (key === undefined) {
      return;
    }

    const job = this.jobs.get(key);
    if (job !== undefined) {
      this.jobs.set(key, { ...job, status: "MATCHED" });
    }
  }
}

class MemoryAuditLog implements AuditLog {
  readonly events: AuditEvent[] = [];

  async append(event: AuditEvent): Promise<void> {
    this.events.push(event);
  }
}

function createUseCase(records = manualJobRecords) {
  const source = new ManualJobSource("manual-fixtures", records);
  const repository = new MemoryJobRepository();
  const auditLog = new MemoryAuditLog();

  return {
    useCase: createDiscoverJobs({
      source,
      normalizer: new ManualJobNormalizer(),
      repository,
      auditLog,
      clock: new FixedClock(),
    }),
    repository,
    auditLog,
  };
}

test("discovers, normalizes and persists valid manual records", async () => {
  const { useCase, repository, auditLog } = createUseCase();

  const result = await useCase.execute({
    runId: "run_1",
    sourceId: "manual-fixtures",
    criteria: {
      query: null,
      locations: [],
      remoteOnly: false,
      limit: 10,
    },
  });

  assert.equal(result.seen, 3);
  assert.equal(result.accepted, 3);
  assert.equal(result.rejected, 0);
  assert.equal(result.jobIds.length, 3);
  assert.equal(repository.jobs.size, 3);
  assert.equal(auditLog.events.length, 1);
  assert.equal(auditLog.events[0]?.action, "jobs.discovery.completed");
  assert.equal(auditLog.events[0]?.metadata.accepted, 3);
});

test("rejects invalid records without failing the discovery run", async () => {
  const firstRecord = manualJobRecords[0];
  assert.ok(firstRecord);

  const malformed: SourceRecord = {
    ...firstRecord,
    identity: {
      sourceId: "manual-fixtures",
      externalId: "malformed-004",
      deduplicationKey: "manual-fixtures:malformed-004",
    },
    payload: {
      company: "Incomplete record",
    },
  };
  const { useCase, auditLog } = createUseCase([
    ...manualJobRecords,
    malformed,
  ]);

  const result = await useCase.execute({
    runId: "run_2",
    sourceId: "manual-fixtures",
    criteria: {
      query: null,
      locations: [],
      remoteOnly: false,
      limit: 10,
    },
  });

  assert.equal(result.seen, 4);
  assert.equal(result.accepted, 3);
  assert.equal(result.rejected, 1);
  assert.equal(auditLog.events[0]?.metadata.rejected, 1);
});

test("is idempotent for repeated manual discovery", async () => {
  const { useCase, repository } = createUseCase();

  const input = {
    runId: "run_3",
    sourceId: "manual-fixtures",
    criteria: {
      query: null,
      locations: [],
      remoteOnly: true,
      limit: 10,
    },
  } as const;

  const first = await useCase.execute(input);
  const second = await useCase.execute({ ...input, runId: "run_4" });

  assert.deepEqual(second.jobIds, first.jobIds);
  assert.equal(repository.jobs.size, first.jobIds.length);
});

test("rejects a source that does not match the requested source", async () => {
  const { useCase } = createUseCase();

  await assert.rejects(
    useCase.execute({
      runId: "run_5",
      sourceId: "other-source",
      criteria: {
        query: null,
        locations: [],
        remoteOnly: false,
        limit: 10,
      },
    }),
    (error: unknown) =>
      error instanceof DiscoverJobsError && error.code === "SOURCE_MISMATCH",
  );
});
