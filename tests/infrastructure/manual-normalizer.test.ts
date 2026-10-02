import test from "node:test";
import assert from "node:assert/strict";

import {
  ManualJobNormalizer,
  ManualNormalizationError,
  manualJobRecords,
} from "../../infrastructure/job-sources/index.js";
import type { SourceRecord } from "../../core/domain/index.js";

function firstRecord(): SourceRecord {
  const record = manualJobRecords[0];
  assert.ok(record);
  return record;
}

test("normalizes a remote job into the domain model", async () => {
  const normalizer = new ManualJobNormalizer("manual-v1");

  const job = await normalizer.normalize(firstRecord());

  assert.equal(job.title, "Java Backend Developer");
  assert.equal(job.company, "Northstar Systems");
  assert.equal(job.remotePolicy, "REMOTE");
  assert.equal(job.compensation?.currency, "USD");
  assert.equal(job.provenance.adapter, "manual");
  assert.equal(job.provenance.version, "manual-v1");
  assert.match(job.contentHash, /^[a-f0-9]{64}$/);
});

test("is deterministic for the same source record", async () => {
  const normalizer = new ManualJobNormalizer();

  const first = await normalizer.normalize(firstRecord());
  const second = await normalizer.normalize(firstRecord());

  assert.equal(first.contentHash, second.contentHash);
});

test("rejects a malformed source record", async () => {
  const normalizer = new ManualJobNormalizer();
  const malformed: SourceRecord = {
    ...firstRecord(),
    payload: {
      company: "Example",
    },
  };

  await assert.rejects(
    normalizer.normalize(malformed),
    (error: unknown) =>
      error instanceof ManualNormalizationError &&
      error.code === "INVALID_SOURCE_RECORD",
  );
});

test("rejects compensation with an inverted range", async () => {
  const normalizer = new ManualJobNormalizer();
  const invalidCompensation: SourceRecord = {
    ...firstRecord(),
    payload: {
      ...firstRecord().payload,
      compensation: {
        currency: "USD",
        minimum: 100000,
        maximum: 50000,
      },
    },
  };

  await assert.rejects(
    normalizer.normalize(invalidCompensation),
    ManualNormalizationError,
  );
});
