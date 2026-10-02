import test from "node:test";
import assert from "node:assert/strict";

import { FixtureJobAnalyzer } from "../../infrastructure/analysis/index.js";
import {
  ManualJobNormalizer,
  manualJobRecords,
} from "../../infrastructure/job-sources/index.js";
import type { Job } from "../../core/domain/index.js";

const timestamp = "2026-09-23T12:00:00.000Z";

async function firstJob(): Promise<Job> {
  const record = manualJobRecords[0];
  assert.ok(record);
  const normalized = await new ManualJobNormalizer().normalize(record);

  return {
    ...normalized,
    id: "00000000-0000-0000-0000-000000000001",
    status: "PERSISTED",
    discoveredAt: timestamp,
  };
}

test("extracts deterministic requirements with evidence", async () => {
  const analyzer = new FixtureJobAnalyzer();
  const analysis = await analyzer.analyze(await firstJob(), {
    analyzerVersion: "fixture-v1",
    createdAt: timestamp,
  });

  const names = analysis.requirements.map((requirement) => requirement.name);
  assert.ok(names.includes("Java"));
  assert.ok(names.includes("Spring Boot"));
  assert.ok(names.includes("PostgreSQL"));
  assert.ok(names.includes("Docker"));
  assert.ok(names.includes("REST APIs"));
  assert.equal(analysis.modelProvider, null);
  assert.ok(
    analysis.requirements.every((requirement) => requirement.evidence.length > 0),
  );
  assert.ok(analysis.responsibilities.length > 0);
});

test("keeps analysis ids stable for the same job and analyzer", async () => {
  const analyzer = new FixtureJobAnalyzer();
  const job = await firstJob();
  const options = {
    analyzerVersion: "fixture-v1",
    createdAt: timestamp,
  };

  const first = await analyzer.analyze(job, options);
  const second = await analyzer.analyze(job, options);

  assert.equal(first.id, second.id);
  assert.deepEqual(first, second);
});

test("marks fields that cannot be inferred as unknowns", async () => {
  const analyzer = new FixtureJobAnalyzer();
  const record = manualJobRecords[2];
  assert.ok(record);
  const normalized = await new ManualJobNormalizer().normalize(record);
  const job: Job = {
    ...normalized,
    id: "00000000-0000-0000-0000-000000000002",
    status: "PERSISTED",
    discoveredAt: timestamp,
  };

  const analysis = await analyzer.analyze(job, {
    analyzerVersion: "fixture-v1",
    createdAt: timestamp,
  });

  assert.ok(analysis.unknowns.includes("seniority"));
  assert.ok(analysis.unknowns.includes("compensation"));
  assert.ok(analysis.requirements.length > 0);
});
