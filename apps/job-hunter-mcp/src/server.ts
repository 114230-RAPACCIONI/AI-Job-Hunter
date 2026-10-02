import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import type {
  AnalyzeJobUseCase,
  DiscoverJobsUseCase,
  MatchJobUseCase,
} from "../../../core/application/index.js";

const discoveryCriteriaSchema = z.object({
  query: z.string().nullable().default(null),
  locations: z.array(z.string().min(1)).max(20).default([]),
  remoteOnly: z.boolean().default(false),
  limit: z.number().int().min(1).max(100).default(25),
});

const discoverJobsOutputShape = {
  runId: z.string(),
  sourceId: z.string(),
  seen: z.number().int().nonnegative(),
  accepted: z.number().int().nonnegative(),
  rejected: z.number().int().nonnegative(),
  jobIds: z.array(z.string()),
};

const analyzeJobOutputShape = {
  runId: z.string(),
  jobId: z.string(),
  analysisId: z.string(),
  status: z.literal("ANALYZED"),
  requirementCount: z.number().int().nonnegative(),
};

const matchJobOutputShape = {
  runId: z.string(),
  jobId: z.string(),
  matchId: z.string(),
  status: z.literal("MATCHED"),
  score: z.number().min(0).max(1),
  matchedCount: z.number().int().nonnegative(),
  missingCount: z.number().int().nonnegative(),
  candidateSnapshotId: z.string(),
};

export interface JobHunterMcpDependencies {
  discoverJobs: DiscoverJobsUseCase;
  analyzeJob: AnalyzeJobUseCase;
  matchJob: MatchJobUseCase;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return "The job-hunter tool operation failed";
}

export function createJobHunterMcpServer(
  dependencies: JobHunterMcpDependencies,
): McpServer {
  const { discoverJobs, analyzeJob, matchJob } = dependencies;
  const server = new McpServer(
    {
      name: "job-hunter",
      version: "0.1.0",
    },
    {
      instructions:
        "Use discover_jobs for discovery, analyze_job for deterministic analysis and match_job for candidate matching. These tools are local and never submit applications.",
    },
  );

  server.registerTool(
    "discover_jobs",
    {
      title: "Discover jobs",
      description:
        "Discover jobs from the configured local source, normalize them, persist them and return the run summary.",
      inputSchema: {
        runId: z.string().min(1).max(100),
        sourceId: z.string().min(1).max(100),
        criteria: discoveryCriteriaSchema,
      },
      outputSchema: discoverJobsOutputShape,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ runId, sourceId, criteria }) => {
      try {
        const result = await discoverJobs.execute({
          runId,
          sourceId,
          criteria,
        });

        const structuredContent: Record<string, unknown> = {
          runId: result.runId,
          sourceId: result.sourceId,
          seen: result.seen,
          accepted: result.accepted,
          rejected: result.rejected,
          jobIds: [...result.jobIds],
        };

        return {
          structuredContent,
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(result),
            },
          ],
        };
      } catch (error: unknown) {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: errorMessage(error),
            },
          ],
        };
      }
    },
  );

  server.registerTool(
    "analyze_job",
    {
      title: "Analyze a job",
      description:
        "Analyze a persisted job with the deterministic fixture analyzer and persist the structured result.",
      inputSchema: {
        runId: z.string().min(1).max(100),
        jobId: z.string().uuid(),
        analyzerVersion: z.string().min(1).max(100).default("fixture-v1"),
      },
      outputSchema: analyzeJobOutputShape,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ runId, jobId, analyzerVersion }) => {
      try {
        const result = await analyzeJob.execute({
          runId,
          jobId,
          analyzerVersion,
        });
        const structuredContent: Record<string, unknown> = {
          runId: result.runId,
          jobId: result.jobId,
          analysisId: result.analysisId,
          status: result.status,
          requirementCount: result.requirementCount,
        };

        return {
          structuredContent,
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(result),
            },
          ],
        };
      } catch (error: unknown) {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: errorMessage(error),
            },
          ],
        };
      }
    },
  );

  server.registerTool(
    "match_job",
    {
      title: "Match a job",
      description:
        "Match the latest analysis of a persisted job against the deterministic fixture candidate snapshot.",
      inputSchema: {
        runId: z.string().min(1).max(100),
        jobId: z.string().uuid(),
        evaluatorVersion: z
          .string()
          .min(1)
          .max(100)
          .default("fixture-match-v1"),
      },
      outputSchema: matchJobOutputShape,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ runId, jobId, evaluatorVersion }) => {
      try {
        const result = await matchJob.execute({
          runId,
          jobId,
          evaluatorVersion,
        });
        const structuredContent: Record<string, unknown> = {
          runId: result.runId,
          jobId: result.jobId,
          matchId: result.matchId,
          status: result.status,
          score: result.score,
          matchedCount: result.matchedCount,
          missingCount: result.missingCount,
          candidateSnapshotId: result.candidateSnapshotId,
        };

        return {
          structuredContent,
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(result),
            },
          ],
        };
      } catch (error: unknown) {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: errorMessage(error),
            },
          ],
        };
      }
    },
  );

  return server;
}
