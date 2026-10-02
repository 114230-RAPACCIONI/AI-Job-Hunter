import type {
  EvidenceSpan,
  Job,
  JobAnalysis,
  JobRequirement,
  RequirementImportance,
  RequirementKind,
} from "../../core/domain/index.js";
import type {
  AnalysisOptions,
  JobAnalyzer,
} from "../../core/ports/index.js";

interface AnalysisRule {
  name: string;
  kind: RequirementKind;
  importance: RequirementImportance;
  aliases: readonly string[];
}

const RULES: readonly AnalysisRule[] = [
  {
    name: "Java",
    kind: "TECHNOLOGY",
    importance: "MUST_HAVE",
    aliases: ["Java"],
  },
  {
    name: "Spring Boot",
    kind: "TECHNOLOGY",
    importance: "MUST_HAVE",
    aliases: ["Spring Boot"],
  },
  {
    name: "PostgreSQL",
    kind: "TECHNOLOGY",
    importance: "MUST_HAVE",
    aliases: ["PostgreSQL", "Postgres"],
  },
  {
    name: "Docker",
    kind: "TECHNOLOGY",
    importance: "MUST_HAVE",
    aliases: ["Docker"],
  },
  {
    name: "REST APIs",
    kind: "TECHNOLOGY",
    importance: "MUST_HAVE",
    aliases: ["REST APIs", "REST API"],
  },
  {
    name: "C#",
    kind: "TECHNOLOGY",
    importance: "MUST_HAVE",
    aliases: ["C#"],
  },
  {
    name: ".NET",
    kind: "TECHNOLOGY",
    importance: "MUST_HAVE",
    aliases: [".NET", "ASP.NET"],
  },
  {
    name: "TypeScript",
    kind: "TECHNOLOGY",
    importance: "NICE_TO_HAVE",
    aliases: ["TypeScript"],
  },
  {
    name: "React",
    kind: "TECHNOLOGY",
    importance: "NICE_TO_HAVE",
    aliases: ["React"],
  },
  {
    name: "Microservices",
    kind: "SKILL",
    importance: "NICE_TO_HAVE",
    aliases: ["microservices", "micro-services"],
  },
  {
    name: "Distributed systems",
    kind: "SKILL",
    importance: "NICE_TO_HAVE",
    aliases: ["distributed systems"],
  },
  {
    name: "AWS",
    kind: "TECHNOLOGY",
    importance: "NICE_TO_HAVE",
    aliases: ["AWS"],
  },
];

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function findTokenIndex(text: string, token: string): number {
  const haystack = text.toLowerCase();
  const needle = token.toLowerCase();
  let start = 0;

  while (start < haystack.length) {
    const index = haystack.indexOf(needle, start);
    if (index === -1) {
      return -1;
    }

    const before = index === 0 ? "" : haystack[index - 1] ?? "";
    const after =
      index + needle.length >= haystack.length
        ? ""
        : haystack[index + needle.length] ?? "";
    const leftBoundary = before === "" || !/[a-z0-9]/i.test(before);
    const rightBoundary = after === "" || !/[a-z0-9]/i.test(after);

    if (leftBoundary && rightBoundary) {
      return index;
    }

    start = index + needle.length;
  }

  return -1;
}

function evidenceFor(job: Job, aliases: readonly string[]): EvidenceSpan[] {
  const fields = [
    { name: "title", value: job.title },
    { name: "description", value: job.description },
  ];
  const evidence: EvidenceSpan[] = [];

  for (const alias of aliases) {
    for (const field of fields) {
      const index = findTokenIndex(field.value, alias);
      if (index === -1) {
        continue;
      }

      evidence.push({
        ref: `${field.name}:${index}-${index + alias.length}`,
        quote: field.value.slice(index, index + alias.length),
      });
    }
  }

  return evidence;
}

function inferSeniority(job: Job): string | null {
  const text = `${job.title} ${job.description}`.toLowerCase();
  const levels = ["junior", "mid", "senior", "lead", "principal", "staff"];

  for (const level of levels) {
    if (new RegExp(`\\b${level}\\b`).test(text)) {
      return level;
    }
  }

  return null;
}

function locationConstraints(job: Job): string[] {
  const values = new Set<string>();
  values.add(job.remotePolicy);

  if (job.location !== null) {
    values.add(job.location);
  }

  return [...values];
}

function responsibilities(job: Job): string[] {
  const sentences = job.description
    .split(/[.!?]+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
  const keywords = [
    "build",
    "develop",
    "design",
    "maintain",
    "own",
    "focused",
    "responsible",
    "work with",
    "collaborate",
  ];

  return sentences.filter((sentence) => {
    const lower = sentence.toLowerCase();
    return keywords.some((keyword) => lower.includes(keyword));
  });
}

function compensationRequirement(job: Job): string | null {
  if (job.compensation === null) {
    return null;
  }

  if (job.compensation.raw !== null) {
    return job.compensation.raw;
  }

  const parts: string[] = [];
  if (job.compensation.currency !== null) {
    parts.push(job.compensation.currency);
  }
  if (job.compensation.minimum !== null) {
    parts.push(`from ${job.compensation.minimum}`);
  }
  if (job.compensation.maximum !== null) {
    parts.push(`up to ${job.compensation.maximum}`);
  }
  if (job.compensation.period !== null) {
    parts.push(`per ${job.compensation.period}`);
  }

  return parts.length > 0 ? parts.join(" ") : null;
}

function requirementId(rule: AnalysisRule): string {
  return `${rule.kind.toLowerCase()}_${slug(rule.name)}`;
}

function buildRequirements(job: Job): JobRequirement[] {
  const requirements: JobRequirement[] = [];

  for (const rule of RULES) {
    const evidence = evidenceFor(job, rule.aliases);
    if (evidence.length === 0) {
      continue;
    }

    requirements.push({
      id: requirementId(rule),
      name: rule.name,
      kind: rule.kind,
      importance: rule.importance,
      evidence,
    });
  }

  return requirements;
}

function analysisId(job: Job, analyzerVersion: string): string {
  return `analysis_${job.id}_${job.contentHash.slice(0, 12)}_${slug(analyzerVersion)}`;
}

export class FixtureJobAnalyzer implements JobAnalyzer {
  async analyze(job: Job, options: AnalysisOptions): Promise<JobAnalysis> {
    const requirements = buildRequirements(job);
    const seniority = inferSeniority(job);
    const location = locationConstraints(job);
    const responsibilityList = responsibilities(job);
    const compensation = compensationRequirement(job);
    const unknowns: string[] = [];

    if (requirements.length === 0) {
      unknowns.push("requirements");
    }
    if (seniority === null) {
      unknowns.push("seniority");
    }
    if (location.length === 0) {
      unknowns.push("location");
    }
    if (compensation === null) {
      unknowns.push("compensation");
    }
    if (responsibilityList.length === 0) {
      unknowns.push("responsibilities");
    }

    return {
      id: analysisId(job, options.analyzerVersion),
      jobId: job.id,
      jobContentHash: job.contentHash,
      requirements,
      responsibilities: responsibilityList,
      seniority,
      locationConstraints: location,
      compensationRequirements: compensation,
      unknowns,
      analyzerVersion: options.analyzerVersion,
      modelProvider: null,
      createdAt: options.createdAt,
    };
  }
}
