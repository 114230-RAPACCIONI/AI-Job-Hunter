import { Pool } from "pg";

export function createPostgresPool(connectionString = process.env.DATABASE_URL): Pool {
  if (connectionString === undefined || connectionString.trim().length === 0) {
    throw new Error("DATABASE_URL is required to create a PostgreSQL pool");
  }

  return new Pool({ connectionString });
}
