import type {
  DiscoveryCriteria,
  SourceRecord,
} from "../../core/domain/index.js";
import type { JobSource } from "../../core/ports/index.js";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function normalized(value: string): string {
  return value.trim().toLowerCase();
}

function assertLimit(limit: number): void {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error("discovery limit must be a positive integer");
  }
}

/**
 * A local source backed by user-provided records.
 *
 * It intentionally does not fetch remote data. Its filtering is only a
 * convenience for the manual/fake development flow; normalization remains a
 * separate concern.
 */
export class ManualJobSource implements JobSource {
  readonly sourceId: string;

  private readonly records: readonly SourceRecord[];

  constructor(sourceId: string, records: readonly SourceRecord[]) {
    if (sourceId.trim().length === 0) {
      throw new Error("sourceId must not be empty");
    }

    this.sourceId = sourceId.trim();

    for (const record of records) {
      if (record.identity.sourceId !== this.sourceId) {
        throw new Error(
          `record sourceId ${record.identity.sourceId} does not match ${this.sourceId}`,
        );
      }
    }

    this.records = records;
  }

  async discover(
    criteria: DiscoveryCriteria,
  ): Promise<readonly SourceRecord[]> {
    assertLimit(criteria.limit);

    const query = criteria.query === null
      ? null
      : normalized(criteria.query);
    const locations = criteria.locations.map(normalized);

    return this.records
      .filter((record) => {
        const payload = record.payload;
        const title = normalized(text(payload.title));
        const company = normalized(text(payload.company));
        const description = normalized(text(payload.description));
        const location = text(payload.location);
        const normalizedLocation = normalized(location);

        if (
          query !== null &&
          ![title, company, description].some((value) => value.includes(query))
        ) {
          return false;
        }

        if (
          locations.length > 0 &&
          !locations.some((value) => normalizedLocation.includes(value))
        ) {
          return false;
        }

        const isRemote =
          payload.remote === true || payload.remotePolicy === "REMOTE";

        if (criteria.remoteOnly && !isRemote) {
          return false;
        }

        return true;
      })
      .slice(0, criteria.limit);
  }
}
