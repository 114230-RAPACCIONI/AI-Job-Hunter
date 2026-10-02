import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import {
  createAnalyzeJob,
  createDiscoverJobs,
  createMatchJob,
} from "../../../core/application/index.js";
import { FixtureJobAnalyzer } from "../../../infrastructure/analysis/index.js";
import { FixtureCandidateKnowledgeBase } from "../../../infrastructure/candidate/index.js";
import { FixtureMatchEvaluator } from "../../../infrastructure/matching/index.js";
import { loadLocalEnv } from "../../../infrastructure/config/local-env.js";
import { SystemClock } from "../../../infrastructure/system-clock.js";
import {
  ManualJobNormalizer,
  ManualJobSource,
  manualJobRecords,
} from "../../../infrastructure/job-sources/index.js";
import {
  createPostgresPool,
  PostgresAuditLog,
  PostgresJobAnalysisRepository,
  PostgresJobRepository,
  PostgresMatchAssessmentRepository,
} from "../../../infrastructure/persistence/index.js";
import { createJobHunterMcpServer } from "./server.js";

async function main(): Promise<void> {
  loadLocalEnv();
  const pool = createPostgresPool();
  const jobRepository = new PostgresJobRepository(pool);
  const analysisRepository = new PostgresJobAnalysisRepository(pool);
  const matchRepository = new PostgresMatchAssessmentRepository(pool);
  const auditLog = new PostgresAuditLog(pool);
  const clock = new SystemClock();
  const source = new ManualJobSource("manual-fixtures", manualJobRecords);
  const discoverJobs = createDiscoverJobs({
    source,
    normalizer: new ManualJobNormalizer("manual-mcp-v1"),
    repository: jobRepository,
    auditLog,
    clock,
  });
  const analyzeJob = createAnalyzeJob({
    jobRepository,
    analysisRepository,
    analyzer: new FixtureJobAnalyzer(),
    auditLog,
    clock,
  });
  const matchJob = createMatchJob({
    jobRepository,
    analysisRepository,
    matchRepository,
    candidateKnowledgeBase: new FixtureCandidateKnowledgeBase(),
    evaluator: new FixtureMatchEvaluator(),
    auditLog,
    clock,
  });
  const server = createJobHunterMcpServer({
    discoverJobs,
    analyzeJob,
    matchJob,
  });
  const transport = new StdioServerTransport();

  const shutdown = async (): Promise<void> => {
    await server.close();
    await pool.end();
  };

  process.once("SIGINT", () => {
    void shutdown().finally(() => process.exit(0));
  });
  process.once("SIGTERM", () => {
    void shutdown().finally(() => process.exit(0));
  });

  await server.connect(transport);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`[job-hunter-mcp] ${message}\n`);
  process.exitCode = 1;
});
