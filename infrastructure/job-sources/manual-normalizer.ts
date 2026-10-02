import { createHash } from "node:crypto";

import { SourceRecordError } from "../../core/domain/errors.js";
import type {
  Compensation,
  NormalizedJob,
  RemotePolicy,
  SourceRecord,
} from "../../core/domain/index.js";
import type { JobNormalizer } from "../../core/ports/index.js";

export interface ManualJobPayload {
  title?: unknown;
  company?: unknown;
  location?: unknown;
  remote?: unknown;
  remotePolicy?: unknown;
  employmentType?: unknown;
  description?: unknown;
  compensation?: unknown;
  postedAt?: unknown;
  expiresAt?: unknown;
  canonicalUrl?: unknown;
}

export type ManualNormalizationErrorCode = "INVALID_SOURCE_RECORD";

export class ManualNormalizationError extends SourceRecordError {
  constructor(message: string) {
    super("INVALID_SOURCE_RECORD", message);
    this.name = "ManualNormalizationError";
  }
}

function fail(message: string): never {
  throw new ManualNormalizationError(message);
}

function requiredText(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    fail(`${field} must be a non-empty string`);
  }

  return value.trim();
}

function optionalText(value: unknown, field: string): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    fail(`${field} must be a string or null`);
  }

  return value.trim();
}

function optionalDate(value: unknown, field: string): string | null {
  const date = optionalText(value, field);

  if (date !== null && Number.isNaN(Date.parse(date))) {
    fail(`${field} must be a valid date`);
  }

  return date;
}

function remotePolicy(payload: ManualJobPayload): RemotePolicy {
  const value = payload.remotePolicy;

  if (value === undefined || value === null) {
    return payload.remote === true ? "REMOTE" : "UNKNOWN";
  }

  if (
    value !== "REMOTE" &&
    value !== "HYBRID" &&
    value !== "ONSITE" &&
    value !== "UNKNOWN"
  ) {
    fail("remotePolicy must be REMOTE, HYBRID, ONSITE or UNKNOWN");
  }

  return value;
}

function optionalNumber(value: unknown, field: string): number | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail(`${field} must be a finite number or null`);
  }

  return value;
}

function compensation(value: unknown): Compensation | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "object" || Array.isArray(value)) {
    fail("compensation must be an object or null");
  }

  const raw = value as Record<string, unknown>;
  const minimum = optionalNumber(raw.minimum, "compensation.minimum");
  const maximum = optionalNumber(raw.maximum, "compensation.maximum");

  if (
    minimum !== null &&
    maximum !== null &&
    minimum > maximum
  ) {
    fail("compensation.minimum cannot be greater than compensation.maximum");
  }

  return {
    currency: optionalText(raw.currency, "compensation.currency"),
    minimum,
    maximum,
    period: optionalText(raw.period, "compensation.period"),
    raw: optionalText(raw.raw, "compensation.raw"),
  };
}

function hash(job: Omit<NormalizedJob, "contentHash">): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        identity: job.identity,
        canonicalUrl: job.canonicalUrl,
        title: job.title,
        company: job.company,
        location: job.location,
        remotePolicy: job.remotePolicy,
        employmentType: job.employmentType,
        description: job.description,
        compensation: job.compensation,
        postedAt: job.postedAt,
        expiresAt: job.expiresAt,
        provenance: job.provenance,
        rawContentRef: job.rawContentRef,
      }),
    )
    .digest("hex");
}

export class ManualJobNormalizer implements JobNormalizer {
  private readonly adapterVersion: string;

  constructor(adapterVersion = "manual-v1") {
    if (adapterVersion.trim().length === 0) {
      throw new Error("adapterVersion must not be empty");
    }

    this.adapterVersion = adapterVersion;
  }

  async normalize(record: SourceRecord): Promise<NormalizedJob> {
    if (
      record.identity.sourceId.trim().length === 0 ||
      record.identity.deduplicationKey.trim().length === 0
    ) {
      fail("identity must contain sourceId and deduplicationKey");
    }

    const payload = record.payload as Partial<ManualJobPayload>;
    const title = requiredText(payload.title, "title");
    const company = requiredText(payload.company, "company");
    const description = requiredText(payload.description, "description");
    const canonicalUrl = optionalText(payload.canonicalUrl, "canonicalUrl");
    const identity = {
      sourceId: record.identity.sourceId,
      externalId: record.identity.externalId,
      deduplicationKey: record.identity.deduplicationKey,
    };
    const rawContentRef =
      record.sourceUrl ??
      `${identity.sourceId}:${identity.externalId ?? identity.deduplicationKey}`;

    const withoutHash: Omit<NormalizedJob, "contentHash"> = {
      identity,
      canonicalUrl: canonicalUrl ?? record.sourceUrl,
      title,
      company,
      location: optionalText(payload.location, "location"),
      remotePolicy: remotePolicy(payload as ManualJobPayload),
      employmentType: optionalText(payload.employmentType, "employmentType"),
      description,
      compensation: compensation(payload.compensation),
      postedAt: optionalDate(payload.postedAt, "postedAt"),
      expiresAt: optionalDate(payload.expiresAt, "expiresAt"),
      provenance: {
        adapter: "manual",
        version: this.adapterVersion,
      },
      rawContentRef,
    };

    return {
      ...withoutHash,
      contentHash: hash(withoutHash),
    };
  }
}
