import { existsSync } from "node:fs";

/**
 * Loads the local development environment when the process has no usable
 * DATABASE_URL. OpenCode's background service may not inherit shell variables,
 * so the project uses a gitignored .env file for local MCP execution.
 */
export function loadLocalEnv(): void {
  if (process.env.DATABASE_URL === "") {
    delete process.env.DATABASE_URL;
  }

  if (existsSync(".env")) {
    process.loadEnvFile(".env");
  }
}
