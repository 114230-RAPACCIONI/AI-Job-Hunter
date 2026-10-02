import { createHash } from "node:crypto";

import type {
  CandidateSnapshot,
  CandidateSnapshotId,
} from "../../core/domain/index.js";
import type { CandidateKnowledgeBase } from "../../core/ports/index.js";

const createdAt = "2026-09-23T12:00:00.000Z";

const claims = [
  {
    id: "claim_backend_java",
    text: "Backend experience with Java, Spring Boot, PostgreSQL, Docker and REST APIs.",
    evidenceRefs: ["fixture-candidate:experience:backend"],
  },
  {
    id: "claim_microservices",
    text: "Experience building microservices and distributed systems.",
    evidenceRefs: ["fixture-candidate:experience:architecture"],
  },
  {
    id: "claim_dotnet",
    text: "Experience with C#, .NET and ASP.NET.",
    evidenceRefs: ["fixture-candidate:experience:dotnet"],
  },
  {
    id: "claim_remote",
    text: "Comfortable working remotely and with hybrid teams.",
    evidenceRefs: ["fixture-candidate:preferences:remote"],
  },
] as const;

const profileHash = createHash("sha256")
  .update(JSON.stringify(claims))
  .digest("hex");

export const fixtureCandidateSnapshot: CandidateSnapshot = {
  id: "candidate_fixture_v1" as CandidateSnapshotId,
  version: "fixture-v1",
  profileHash,
  sourcePath: "infrastructure/candidate/fixtures/sample-candidate.md",
  claims,
  createdAt,
  redactionProfile: "fixture-only",
};

export class FixtureCandidateKnowledgeBase implements CandidateKnowledgeBase {
  async createSnapshot(): Promise<CandidateSnapshot> {
    return fixtureCandidateSnapshot;
  }
}
