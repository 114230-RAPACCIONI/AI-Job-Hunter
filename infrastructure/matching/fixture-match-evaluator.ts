import type {
  CandidateClaim,
  CandidateSnapshot,
  JobAnalysis,
  JobRequirement,
  MatchAssessment,
  RequirementMatch,
} from "../../core/domain/index.js";
import type {
  MatchEvaluator,
  MatchOptions,
} from "../../core/ports/index.js";

const aliases: Readonly<Record<string, readonly string[]>> = {
  "REST APIs": ["REST APIs", "REST API"],
  ".NET": [".NET", "ASP.NET"],
  "Spring Boot": ["Spring Boot"],
  PostgreSQL: ["PostgreSQL", "Postgres"],
};

function tokenIndex(text: string, token: string): number {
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

function evidenceForRequirement(
  requirement: JobRequirement,
  claims: readonly CandidateClaim[],
): string[] {
  const candidates = aliases[requirement.name] ?? [requirement.name];
  const refs = new Set<string>();

  for (const claim of claims) {
    const hasMatch = candidates.some(
      (candidate) => tokenIndex(claim.text, candidate) !== -1,
    );

    if (hasMatch) {
      for (const ref of claim.evidenceRefs) {
        refs.add(ref);
      }
    }
  }

  return [...refs];
}

function matchRequirement(
  requirement: JobRequirement,
  claims: readonly CandidateClaim[],
): RequirementMatch {
  const evidenceRefs = evidenceForRequirement(requirement, claims);
  return {
    requirementId: requirement.id,
    name: requirement.name,
    status: evidenceRefs.length > 0 ? "MATCHED" : "MISSING",
    evidenceRefs,
    note: null,
  };
}

function ratio(matched: number, total: number): number {
  return total === 0 ? 1 : matched / total;
}

export class FixtureMatchEvaluator implements MatchEvaluator {
  async evaluate(
    analysis: JobAnalysis,
    candidate: CandidateSnapshot,
    options: MatchOptions,
  ): Promise<MatchAssessment> {
    const requirementMatches = analysis.requirements.map((requirement) =>
      matchRequirement(requirement, candidate.claims),
    );
    const matchedRequirements = requirementMatches
      .filter((match) => match.status === "MATCHED")
      .map((match) => match.requirementId);
    const missingRequirements = requirementMatches
      .filter((match) => match.status === "MISSING")
      .map((match) => match.requirementId);
    const mustHave = analysis.requirements.filter(
      (requirement) => requirement.importance === "MUST_HAVE",
    );
    const niceToHave = analysis.requirements.filter(
      (requirement) => requirement.importance === "NICE_TO_HAVE",
    );
    const mustHaveMatched = mustHave.filter((requirement) =>
      matchedRequirements.includes(requirement.id),
    ).length;
    const niceToHaveMatched = niceToHave.filter((requirement) =>
      matchedRequirements.includes(requirement.id),
    ).length;
    const mustHaveScore = ratio(mustHaveMatched, mustHave.length);
    const niceToHaveScore = ratio(niceToHaveMatched, niceToHave.length);
    const score =
      analysis.requirements.length === 0
        ? 0.5
        : Number((mustHaveScore * 0.8 + niceToHaveScore * 0.2).toFixed(4));

    return {
      id: `match_${analysis.id}_${candidate.id}`,
      jobId: analysis.jobId,
      jobAnalysisId: analysis.id,
      candidateSnapshotId: candidate.id,
      requirements: requirementMatches,
      matchedRequirements,
      missingRequirements,
      unknownRequirements: [],
      blockingReasons: [],
      score,
      confidence: 0.95,
      scoreBreakdown: {
        mustHave: Number(mustHaveScore.toFixed(4)),
        niceToHave: Number(niceToHaveScore.toFixed(4)),
        matchedCount: matchedRequirements.length,
        requirementCount: analysis.requirements.length,
      },
      evaluatorVersion: options.evaluatorVersion,
      createdAt: options.createdAt,
    };
  }
}
