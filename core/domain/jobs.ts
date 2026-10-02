import type {
  ContentHash,
  IsoDateTime,
  JobId,
  Provenance,
} from "./shared.js";

export type JobStatus =
  | "DISCOVERED"
  | "NORMALIZED"
  | "PERSISTED"
  | "ANALYZED"
  | "MATCHED"
  | "DECIDED";

export type RemotePolicy = "REMOTE" | "HYBRID" | "ONSITE" | "UNKNOWN";

export interface JobIdentity {
  sourceId: string;
  externalId: string | null;
  deduplicationKey: string;
}

export interface SourceRecord {
  identity: JobIdentity;
  sourceUrl: string | null;
  payload: Readonly<Record<string, unknown>>;
  fetchedAt: IsoDateTime;
}

export interface Compensation {
  currency: string | null;
  minimum: number | null;
  maximum: number | null;
  period: string | null;
  raw: string | null;
}

export interface JobFields {
  identity: JobIdentity;
  canonicalUrl: string | null;
  title: string;
  company: string;
  location: string | null;
  remotePolicy: RemotePolicy;
  employmentType: string | null;
  description: string;
  compensation: Compensation | null;
  postedAt: IsoDateTime | null;
  expiresAt: IsoDateTime | null;
  contentHash: ContentHash;
  provenance: Provenance;
  rawContentRef: string | null;
}

export interface NormalizedJob extends JobFields {}

export interface Job extends JobFields {
  id: JobId;
  status: JobStatus;
  discoveredAt: IsoDateTime;
}
