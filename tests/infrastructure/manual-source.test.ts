import test from "node:test";
import assert from "node:assert/strict";

import {
  ManualJobSource,
  manualJobRecords,
} from "../../infrastructure/job-sources/index.js";
import type { DiscoveryCriteria } from "../../core/domain/index.js";

const criteria: DiscoveryCriteria = {
  query: null,
  locations: [],
  remoteOnly: false,
  limit: 10,
};

test("returns the manual records matching a query", async () => {
  const source = new ManualJobSource("manual-fixtures", manualJobRecords);

  const records = await source.discover({
    ...criteria,
    query: "Spring Boot",
  });

  assert.equal(records.length, 1);
  assert.equal(records[0]?.identity.externalId, "manual-java-001");
});

test("filters remote records and applies the limit", async () => {
  const source = new ManualJobSource("manual-fixtures", manualJobRecords);

  const records = await source.discover({
    ...criteria,
    remoteOnly: true,
    limit: 1,
  });

  assert.equal(records.length, 1);
  assert.equal(records[0]?.identity.externalId, "manual-java-001");
});

test("filters by location", async () => {
  const source = new ManualJobSource("manual-fixtures", manualJobRecords);

  const records = await source.discover({
    ...criteria,
    locations: ["Madrid"],
  });

  assert.equal(records.length, 1);
  assert.equal(records[0]?.identity.externalId, "manual-dotnet-002");
});

test("rejects an invalid discovery limit", async () => {
  const source = new ManualJobSource("manual-fixtures", manualJobRecords);

  await assert.rejects(
    source.discover({
      ...criteria,
      limit: 0,
    }),
    /positive integer/,
  );
});

test("rejects records from another source", () => {
  const [record] = manualJobRecords;

  assert.ok(record);
  assert.throws(
    () => new ManualJobSource("another-source", [record]),
    /does not match/,
  );
});
