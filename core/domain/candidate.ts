import type {
  CandidateSnapshotId,
  ContentHash,
  EvidenceRef,
  IsoDateTime,
} from "./shared.js";

export interface CandidateClaim {
  id: string;
  text: string;
  evidenceRefs: readonly EvidenceRef[];
}

export interface CandidateSnapshot {
  id: CandidateSnapshotId;
  version: string;
  profileHash: ContentHash;
  sourcePath: string;
  claims: readonly CandidateClaim[];
  createdAt: IsoDateTime;
  redactionProfile: string;
}
