import type { SourceRecord } from "../../../core/domain/index.js";

const fetchedAt = "2026-09-23T10:00:00.000Z";

export const manualJobRecords: readonly SourceRecord[] = [
  {
    identity: {
      sourceId: "manual-fixtures",
      externalId: "manual-java-001",
      deduplicationKey: "manual-fixtures:manual-java-001",
    },
    sourceUrl: "https://jobs.example.test/java-backend",
    payload: {
      title: "Java Backend Developer",
      company: "Northstar Systems",
      location: "Remote —LATAM",
      remote: true,
      employmentType: "FULL_TIME",
      description:
        "Backend role focused on Java, Spring Boot, PostgreSQL, Docker and REST APIs.",
      compensation: {
        currency: "USD",
        minimum: 70000,
        maximum: 90000,
        period: "YEAR",
      },
      postedAt: "2026-09-20T09:00:00.000Z",
    },
    fetchedAt,
  },
  {
    identity: {
      sourceId: "manual-fixtures",
      externalId: "manual-dotnet-002",
      deduplicationKey: "manual-fixtures:manual-dotnet-002",
    },
    sourceUrl: "https://jobs.example.test/dotnet-backend",
    payload: {
      title: "Backend Engineer",
      company: "Contoso Cloud",
      location: "Madrid, Spain",
      remote: false,
      remotePolicy: "HYBRID",
      employmentType: "FULL_TIME",
      description:
        "C# and .NET role with PostgreSQL, Docker and distributed systems responsibilities.",
      compensation: {
        currency: "EUR",
        raw: "€60,000–€75,000 yearly",
      },
      postedAt: "2026-09-18T12:00:00.000Z",
    },
    fetchedAt,
  },
  {
    identity: {
      sourceId: "manual-fixtures",
      externalId: "manual-onsite-003",
      deduplicationKey: "manual-fixtures:manual-onsite-003",
    },
    sourceUrl: "https://jobs.example.test/frontend-onsite",
    payload: {
      title: "Frontend Engineer",
      company: "Example Labs",
      location: "Buenos Aires, Argentina",
      remote: false,
      remotePolicy: "ONSITE",
      employmentType: "FULL_TIME",
      description:
        "Onsite role focused on TypeScript, React and accessible web interfaces.",
      postedAt: "2026-09-15T12:00:00.000Z",
    },
    fetchedAt,
  },
];
