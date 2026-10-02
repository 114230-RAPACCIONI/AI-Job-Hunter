import type { DecisionPolicy } from "./policy.js";
import type { MatchAssessment } from "./matching.js";
import type { Decision, DecisionOutcome, DecisionReason } from "./decision.js";
import type { IsoDateTime, DecisionId } from "./shared.js";

export type DecisionPolicyErrorCode =
  | "INVALID_POLICY"
  | "INVALID_MATCH"
  | "AUTO_APPLY_DISABLED";

export class DecisionPolicyError extends Error {
  readonly code: DecisionPolicyErrorCode;

  constructor(code: DecisionPolicyErrorCode, message: string) {
    super(message);
    this.name = "DecisionPolicyError";
    this.code = code;
  }
}

export interface EvaluateDecisionInput {
  decisionId: DecisionId;
  match: MatchAssessment;
  policy: DecisionPolicy;
  createdAt: IsoDateTime;
}

function assertUnitInterval(value: number, field: string): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new DecisionPolicyError(
      "INVALID_POLICY",
      `${field} must be a finite number between 0 and 1`,
    );
  }
}

function assertPolicy(policy: DecisionPolicy): void {
  assertUnitInterval(policy.minimumSaveScore, "minimumSaveScore");
  assertUnitInterval(policy.minimumReviewScore, "minimumReviewScore");

  if (policy.minimumSaveScore > policy.minimumReviewScore) {
    throw new DecisionPolicyError(
      "INVALID_POLICY",
      "minimumSaveScore cannot be greater than minimumReviewScore",
    );
  }
}

function assertMatch(match: MatchAssessment): void {
  if (
    !Number.isFinite(match.score) ||
    match.score < 0 ||
    match.score > 1 ||
    !Number.isFinite(match.confidence) ||
    match.confidence < 0 ||
    match.confidence > 1
  ) {
    throw new DecisionPolicyError(
      "INVALID_MATCH",
      "match score and confidence must be finite numbers between 0 and 1",
    );
  }
}

export function evaluateDecision(input: EvaluateDecisionInput): Decision {
  const { decisionId, match, policy, createdAt } = input;
  assertPolicy(policy);
  assertMatch(match);

  if (policy.allowAutoApply) {
    throw new DecisionPolicyError(
      "AUTO_APPLY_DISABLED",
      "AUTO_APPLY is disabled in the initial vertical",
    );
  }

  const requiredRequirementIds = new Set(policy.requiredRequirementIds);
  const missingRequired = match.missingRequirements.filter((id) =>
    requiredRequirementIds.has(id),
  );
  const unknownRequired = match.unknownRequirements.filter((id) =>
    requiredRequirementIds.has(id),
  );
  const reasons: DecisionReason[] = [];

  if (match.blockingReasons.length > 0) {
    reasons.push({
      code: "BLOCKING_CONSTRAINT",
      message: `Blocking constraints: ${match.blockingReasons.join(", ")}`,
    });
  }

  if (missingRequired.length > 0) {
    reasons.push({
      code: "MISSING_REQUIRED",
      message: `Missing required requirements: ${missingRequired.join(", ")}`,
    });
  }

  if (unknownRequired.length > 0) {
    reasons.push({
      code: "UNKNOWN_REQUIRED",
      message: `Unknown required requirements: ${unknownRequired.join(", ")}`,
    });
  }

  let outcome: DecisionOutcome = "IGNORE";

  if (reasons.some((reason) => reason.code === "BLOCKING_CONSTRAINT")) {
    outcome = "IGNORE";
  } else if (missingRequired.length > 0) {
    outcome = "IGNORE";
  } else if (unknownRequired.length > 0) {
    outcome = "HUMAN_REVIEW";
  } else if (match.score >= policy.minimumReviewScore) {
    outcome = "HUMAN_REVIEW";
    reasons.push({
      code: "REVIEW_THRESHOLD",
      message: `Score ${match.score} reached the review threshold`,
    });
  } else if (match.score >= policy.minimumSaveScore) {
    outcome = "SAVE";
    reasons.push({
      code: "SAVE_THRESHOLD",
      message: `Score ${match.score} reached the save threshold`,
    });
  } else {
    reasons.push({
      code: "BELOW_SAVE_THRESHOLD",
      message: `Score ${match.score} is below the save threshold`,
    });
  }

  return {
    id: decisionId,
    jobId: match.jobId,
    matchAssessmentId: match.id,
    candidateSnapshotId: match.candidateSnapshotId,
    outcome,
    reasons,
    policyVersion: policy.version,
    createdAt,
    decidedBy: "system",
  };
}
