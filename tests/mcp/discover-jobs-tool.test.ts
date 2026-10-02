import test from "node:test";
import assert from "node:assert/strict";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import { createJobHunterMcpServer } from "../../apps/job-hunter-mcp/src/server.js";
import type {
  AnalyzeJobUseCase,
  DiscoverJobsUseCase,
  MatchJobUseCase,
} from "../../core/application/index.js";

const jobId = "11111111-1111-4111-8111-111111111111";

function createDependencies(): {
  discoverJobs: DiscoverJobsUseCase;
  analyzeJob: AnalyzeJobUseCase;
  matchJob: MatchJobUseCase;
  analysisCalls: () => number;
} {
  let analysisCalls = 0;
  const discoverJobs: DiscoverJobsUseCase = {
    async execute(input) {
      return {
        runId: input.runId,
        sourceId: input.sourceId,
        seen: 1,
        accepted: 1,
        rejected: 0,
        jobIds: [jobId],
      };
    },
  };
  const analyzeJob: AnalyzeJobUseCase = {
    async execute(input) {
      analysisCalls += 1;
      return {
        runId: input.runId,
        jobId: input.jobId,
        analysisId: `analysis_${jobId}`,
        status: "ANALYZED",
        requirementCount: 5,
      };
    },
  };

  const matchJob: MatchJobUseCase = {
    async execute(input) {
      analysisCalls += 1;
      return {
        runId: input.runId,
        jobId: input.jobId,
        matchId: `match_${jobId}`,
        status: "MATCHED",
        score: 0.95,
        matchedCount: 5,
        missingCount: 0,
        candidateSnapshotId: "candidate_fixture_v1",
      };
    },
  };

  return {
    discoverJobs,
    analyzeJob,
    matchJob,
    analysisCalls: () => analysisCalls,
  };
}

async function connect() {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "job-hunter-test", version: "1.0.0" });
  const dependencies = createDependencies();
  const server = createJobHunterMcpServer(dependencies);
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  return { client, server, dependencies };
}

test("registers and calls discover_jobs through MCP", async () => {
  const { client, server } = await connect();

  try {
    const listed = await client.listTools();
    assert.equal(listed.tools.length, 3);
    assert.deepEqual(
      listed.tools.map((tool) => tool.name).sort(),
      ["analyze_job", "discover_jobs", "match_job"],
    );

    const result = await client.callTool({
      name: "discover_jobs",
      arguments: {
        runId: "run_mcp_1",
        sourceId: "manual-fixtures",
        criteria: {
          query: "Java",
          locations: [],
          remoteOnly: true,
          limit: 10,
        },
      },
    });

    assert.notEqual(result.isError, true);
    assert.deepEqual(result.structuredContent, {
      runId: "run_mcp_1",
      sourceId: "manual-fixtures",
      seen: 1,
      accepted: 1,
      rejected: 0,
      jobIds: [jobId],
    });
  } finally {
    await client.close();
    await server.close();
  }
});

test("calls analyze_job through MCP", async () => {
  const { client, server, dependencies } = await connect();

  try {
    const result = await client.callTool({
      name: "analyze_job",
      arguments: {
        runId: "run_mcp_2",
        jobId,
      },
    });

    assert.notEqual(result.isError, true);
    assert.deepEqual(result.structuredContent, {
      runId: "run_mcp_2",
      jobId,
      analysisId: `analysis_${jobId}`,
      status: "ANALYZED",
      requirementCount: 5,
    });
    assert.equal(dependencies.analysisCalls(), 1);
  } finally {
    await client.close();
    await server.close();
  }
});

test("calls match_job through MCP", async () => {
  const { client, server, dependencies } = await connect();

  try {
    const result = await client.callTool({
      name: "match_job",
      arguments: {
        runId: "run_mcp_3",
        jobId,
      },
    });

    assert.notEqual(result.isError, true);
    assert.deepEqual(result.structuredContent, {
      runId: "run_mcp_3",
      jobId,
      matchId: `match_${jobId}`,
      status: "MATCHED",
      score: 0.95,
      matchedCount: 5,
      missingCount: 0,
      candidateSnapshotId: "candidate_fixture_v1",
    });
    assert.equal(dependencies.analysisCalls(), 1);
  } finally {
    await client.close();
    await server.close();
  }
});

test("rejects invalid input before executing a tool", async () => {
  const { client, server, dependencies } = await connect();

  try {
    const discoverResult = await client.callTool({
      name: "discover_jobs",
      arguments: {
        runId: "run_mcp_3",
        sourceId: "manual-fixtures",
        criteria: { limit: 0 },
      },
    });
    assert.equal(discoverResult.isError, true);

    const analyzeResult = await client.callTool({
      name: "analyze_job",
      arguments: {
        runId: "run_mcp_4",
        jobId: "not-a-uuid",
      },
    });
    assert.equal(analyzeResult.isError, true);

    const matchResult = await client.callTool({
      name: "match_job",
      arguments: {
        runId: "run_mcp_5",
        jobId: "not-a-uuid",
      },
    });
    assert.equal(matchResult.isError, true);
    assert.equal(dependencies.analysisCalls(), 0);
  } finally {
    await client.close();
    await server.close();
  }
});
