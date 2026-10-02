import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import type { Pool } from "pg";

import {
  createPostgresPool,
  PostgresAuditLog,
  PostgresJobAnalysisRepository,
  PostgresJobRepository,
  PostgresMatchAssessmentRepository,
} from "../../infrastructure/persistence/index.js";
import { FixtureJobAnalyzer } from "../../infrastructure/analysis/index.js";
import { FixtureMatchEvaluator } from "../../infrastructure/matching/index.js";
import { fixtureCandidateSnapshot } from "../../infrastructure/candidate/index.js";
import {
  ManualJobNormalizer,
  manualJobRecords,
} from "../../infrastructure/job-sources/index.js";
import type { SourceRecord } from "../../core/domain/index.js";
import { loadLocalEnv } from "../../infrastructure/config/local-env.js";

loadLocalEnv();

const databaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const integrationEnabled = databaseUrl !== undefined && databaseUrl.length > 0;

function integrationRecord(sourceId: string): SourceRecord {
  const first = manualJobRecords[0];
  assert.ok(first);

  return {
    ...first,
    identity: {
      sourceId,
      externalId: `${sourceId}-job`,
      deduplicationKey: `${sourceId}-job`,
    },
    sourceUrl: `https://integration.example.test/${sourceId}`,
  };
}

test(
  "PostgresJobRepository upserts and finds a normalized job",
  { skip: !integrationEnabled },
  async () => {
    const pool = createPostgresPool(databaseUrl);
    const sourceId = `integration-${randomUUID()}`;
    const runId = `run-${randomUUID()}`;
    let jobId: string | undefined;

    try {
      const repository = new PostgresJobRepository(pool);
      const normalized = await new ManualJobNormalizer(
        "integration-v1",
      ).normalize(integrationRecord(sourceId));

      const first = await repository.upsert(normalized);
      const second = await repository.upsert(normalized);
      const found = await repository.findByIdentity(normalized.identity);
      jobId = first.id;

      assert.equal(second.id, first.id);
      assert.equal(found?.id, first.id);
      assert.equal(found?.status, "PERSISTED");
      assert.equal(found?.contentHash, normalized.contentHash);

      const analysisRepository = new PostgresJobAnalysisRepository(pool);
      const analysis = await new FixtureJobAnalyzer().analyze(first, {
        analyzerVersion: "integration-v1",
        createdAt: "2026-09-23T12:00:00.000Z",
      });
      const savedAnalysis = await analysisRepository.save(analysis);
      const latestAnalysis = await analysisRepository.findLatestByJobId(first.id);

      assert.equal(savedAnalysis.id, analysis.id);
      assert.equal(latestAnalysis?.id, analysis.id);
      assert.ok(latestAnalysis?.requirements.length);

      const matchRepository = new PostgresMatchAssessmentRepository(pool);
      const match = await new FixtureMatchEvaluator().evaluate(
        analysis,
        fixtureCandidateSnapshot,
        {
          evaluatorVersion: "integration-v1",
          createdAt: "2026-09-23T12:00:00.000Z",
        },
      );
      const savedMatch = await matchRepository.save(match);
      const latestMatch = await matchRepository.findLatestByJobId(first.id);

      assert.equal(savedMatch.id, match.id);
      assert.equal(latestMatch?.id, match.id);
      assert.equal(latestMatch?.score, 1);

      const auditLog = new PostgresAuditLog(pool);
      await auditLog.append({
        id: `audit-${randomUUID()}`,
        runId,
        actor: "system",
        action: "integration.repository.verified",
        occurredAt: "2026-09-23T12:00:00.000Z",
        metadata: { sourceId },
      });

      const auditResult = await pool.query<{ action: string }>(
        "SELECT action FROM audit_events WHERE run_id = $1",
        [runId],
      );
      assert.equal(auditResult.rows[0]?.action, "integration.repository.verified");
    } finally {
      await pool.query("DELETE FROM audit_events WHERE run_id = $1", [runId]);
      if (jobId !== undefined) {
        await pool.query("DELETE FROM jobs WHERE id = $1", [jobId]);
      }
      await pool.query("DELETE FROM sources WHERE source_id = $1", [sourceId]);
      await pool.end();
    }
  },
);
