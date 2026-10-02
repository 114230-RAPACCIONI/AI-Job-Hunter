import { randomUUID } from "node:crypto";

import type { Pool, QueryResultRow } from "pg";

import type {
  Compensation,
  IsoDateTime,
  Job,
  JobIdentity,
  JobStatus,
  NormalizedJob,
  Provenance,
} from "../../core/domain/index.js";
import type { JobRepository } from "../../core/ports/index.js";

interface JobRow extends QueryResultRow {
  id: string;
  source_id: string;
  external_id: string | null;
  deduplication_key: string;
  canonical_url: string | null;
  title: string;
  company: string;
  location: string | null;
  remote_policy: Job["remotePolicy"];
  employment_type: string | null;
  description: string;
  compensation: unknown;
  posted_at: Date | string | null;
  expires_at: Date | string | null;
  content_hash: string;
  provenance: unknown;
  raw_content_ref: string | null;
  status: JobStatus;
  discovered_at: Date | string;
}

function iso(value: Date | string | null): string | null {
  if (value === null) {
    return null;
  }

  return value instanceof Date ? value.toISOString() : value;
}

function requiredIso(value: Date | string): IsoDateTime {
  const result = iso(value);
  if (result === null) {
    throw new Error("database returned a null timestamp for a required field");
  }
  return result;
}

function objectValue<T>(value: unknown): T | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "string") {
    return JSON.parse(value) as T;
  }

  return value as T;
}

function toJob(row: JobRow): Job {
  const compensation = objectValue<Compensation>(row.compensation);
  const provenance = objectValue<Provenance>(row.provenance);

  if (provenance === null) {
    throw new Error("database returned a job without provenance");
  }

  return {
    id: row.id,
    identity: {
      sourceId: row.source_id,
      externalId: row.external_id,
      deduplicationKey: row.deduplication_key,
    },
    canonicalUrl: row.canonical_url,
    title: row.title,
    company: row.company,
    location: row.location,
    remotePolicy: row.remote_policy,
    employmentType: row.employment_type,
    description: row.description,
    compensation,
    postedAt: iso(row.posted_at),
    expiresAt: iso(row.expires_at),
    contentHash: row.content_hash,
    provenance,
    rawContentRef: row.raw_content_ref,
    status: row.status,
    discoveredAt: requiredIso(row.discovered_at),
  };
}

const returningColumns = `
  id,
  source_id,
  external_id,
  deduplication_key,
  canonical_url,
  title,
  company,
  location,
  remote_policy,
  employment_type,
  description,
  compensation,
  posted_at,
  expires_at,
  content_hash,
  provenance,
  raw_content_ref,
  status,
  discovered_at
`;

export class PostgresJobRepository implements JobRepository {
  constructor(private readonly pool: Pool) {}

  async upsert(job: NormalizedJob): Promise<Job> {
    const client = await this.pool.connect();

    try {
      await client.query("BEGIN");
      await client.query(
        `
          INSERT INTO sources (source_id, adapter_version)
          VALUES ($1, $2)
          ON CONFLICT (source_id) DO UPDATE SET adapter_version = EXCLUDED.adapter_version
        `,
        [job.identity.sourceId, job.provenance.version],
      );

      const result = await client.query<JobRow>(
        `
          INSERT INTO jobs (
            id,
            source_id,
            external_id,
            deduplication_key,
            canonical_url,
            title,
            company,
            location,
            remote_policy,
            employment_type,
            description,
            compensation,
            posted_at,
            expires_at,
            content_hash,
            provenance,
            raw_content_ref,
            status,
            discovered_at
          )
          VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
            $11, $12, $13, $14, $15, $16, $17, 'PERSISTED', NOW()
          )
          ON CONFLICT (source_id, deduplication_key) DO UPDATE SET
            external_id = EXCLUDED.external_id,
            canonical_url = EXCLUDED.canonical_url,
            title = EXCLUDED.title,
            company = EXCLUDED.company,
            location = EXCLUDED.location,
            remote_policy = EXCLUDED.remote_policy,
            employment_type = EXCLUDED.employment_type,
            description = EXCLUDED.description,
            compensation = EXCLUDED.compensation,
            posted_at = EXCLUDED.posted_at,
            expires_at = EXCLUDED.expires_at,
            content_hash = EXCLUDED.content_hash,
            provenance = EXCLUDED.provenance,
            raw_content_ref = EXCLUDED.raw_content_ref,
            updated_at = NOW()
          RETURNING ${returningColumns}
        `,
        [
          randomUUID(),
          job.identity.sourceId,
          job.identity.externalId,
          job.identity.deduplicationKey,
          job.canonicalUrl,
          job.title,
          job.company,
          job.location,
          job.remotePolicy,
          job.employmentType,
          job.description,
          job.compensation,
          job.postedAt,
          job.expiresAt,
          job.contentHash,
          job.provenance,
          job.rawContentRef,
        ],
      );

      const row = result.rows[0];
      if (row === undefined) {
        throw new Error("job upsert did not return a row");
      }

      const persisted = toJob(row);
      await client.query(
        `
          INSERT INTO job_versions (job_id, content_hash, snapshot)
          VALUES ($1, $2, $3)
          ON CONFLICT (job_id, content_hash) DO NOTHING
        `,
        [persisted.id, persisted.contentHash, job],
      );
      await client.query("COMMIT");

      return persisted;
    } catch (error: unknown) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async findById(id: Job["id"]): Promise<Job | null> {
    const result = await this.pool.query<JobRow>(
      `
        SELECT ${returningColumns}
        FROM jobs
        WHERE id = $1
        LIMIT 1
      `,
      [id],
    );

    const row = result.rows[0];
    return row === undefined ? null : toJob(row);
  }

  async markAnalyzed(id: Job["id"], analyzedAt: string): Promise<void> {
    await this.pool.query(
      `
        UPDATE jobs
        SET status = 'ANALYZED', updated_at = $2
        WHERE id = $1
          AND status IN ('PERSISTED', 'ANALYZED')
      `,
      [id, analyzedAt],
    );
  }

  async markMatched(id: Job["id"], matchedAt: string): Promise<void> {
    await this.pool.query(
      `
        UPDATE jobs
        SET status = 'MATCHED', updated_at = $2
        WHERE id = $1
          AND status IN ('ANALYZED', 'MATCHED')
      `,
      [id, matchedAt],
    );
  }

  async findByIdentity(identity: JobIdentity): Promise<Job | null> {
    const result = await this.pool.query<JobRow>(
      `
        SELECT ${returningColumns}
        FROM jobs
        WHERE source_id = $1 AND deduplication_key = $2
        LIMIT 1
      `,
      [identity.sourceId, identity.deduplicationKey],
    );

    const row = result.rows[0];
    return row === undefined ? null : toJob(row);
  }
}
