import type { Pool } from "pg";

import type { AuditEvent } from "../../core/domain/index.js";
import type { AuditLog } from "../../core/ports/index.js";

export class PostgresAuditLog implements AuditLog {
  constructor(private readonly pool: Pool) {}

  async append(event: AuditEvent): Promise<void> {
    await this.pool.query(
      `
        INSERT INTO audit_events (id, run_id, actor, action, occurred_at, metadata)
        VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [
        event.id,
        event.runId,
        event.actor,
        event.action,
        event.occurredAt,
        event.metadata,
      ],
    );
  }
}
