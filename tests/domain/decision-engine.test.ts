import test from "node:test";
import assert from "node:assert/strict";

import {
  DecisionPolicyError,
  evaluateDecision,
  type DecisionPolicy,
  type MatchAssessment,
} from "../../core/domain/index.js";

const timestamp = "2026-09-23T12:00:00.000Z";

function makeMatch(overrides: Partial<MatchAssessment> = {}): MatchAssessment {
  return {
    id: "match_1",
    jobId: "job_1",
    jobAnalysisId: "analysis_1",
    candidateSnapshotId: "candidate_snapshot_1",
    requirements: [],
    matchedRequirements: ["typescript"],
    missingRequirements: [],
    unknownRequirements: [],
    blockingReasons: [],
    score: 0.8,
    confidence: 0.9,
    scoreBreakdown: { skills: 0.8 },
    evaluatorVersion: "match-v1",
    createdAt: timestamp,
    ...overrides,
  };
}

function makePolicy(overrides: Partial<DecisionPolicy> = {}): DecisionPolicy {
  return {
    version: "policy-v1",
    minimumSaveScore: 0.7,
    minimumReviewScore: 0.9,
    requiredRequirementIds: [],
    allowAutoApply: false,
    ...overrides,
  };
}

test("routes a high score to human review", () => {
  const decision = evaluateDecision({
    decisionId: "decision_1",
    match: makeMatch({ score: 0.95 }),
    policy: makePolicy(),
    createdAt: timestamp,
  });

  assert.equal(decision.outcome, "HUMAN_REVIEW");
  assert.ok(decision.reasons.some((reason) => reason.code === "REVIEW_THRESHOLD"));
});

test("saves a qualifying score below the review threshold", () => {
  const decision = evaluateDecision({
    decisionId: "decision_2",
    match: makeMatch({ score: 0.8 }),
    policy: makePolicy(),
    createdAt: timestamp,
  });

  assert.equal(decision.outcome, "SAVE");
  assert.ok(decision.reasons.some((reason) => reason.code === "SAVE_THRESHOLD"));
});

test("ignores a score below the save threshold", () => {
  const decision = evaluateDecision({
    decisionId: "decision_3",
    match: makeMatch({ score: 0.5 }),
    policy: makePolicy(),
    createdAt: timestamp,
  });

  assert.equal(decision.outcome, "IGNORE");
  assert.ok(decision.reasons.some((reason) => reason.code === "BELOW_SAVE_THRESHOLD"));
});

test("ignores a job with a missing required requirement", () => {
  const decision = evaluateDecision({
    decisionId: "decision_4",
    match: makeMatch({ missingRequirements: ["docker"] }),
    policy: makePolicy({ requiredRequirementIds: ["docker"] }),
    createdAt: timestamp,
  });

  assert.equal(decision.outcome, "IGNORE");
  assert.ok(decision.reasons.some((reason) => reason.code === "MISSING_REQUIRED"));
});

test("routes an unknown required requirement to human review", () => {
  const decision = evaluateDecision({
    decisionId: "decision_5",
    match: makeMatch({ unknownRequirements: ["seniority"] }),
    policy: makePolicy({ requiredRequirementIds: ["seniority"] }),
    createdAt: timestamp,
  });

  assert.equal(decision.outcome, "HUMAN_REVIEW");
  assert.ok(decision.reasons.some((reason) => reason.code === "UNKNOWN_REQUIRED"));
});

test("rejects any policy that attempts to enable auto apply", () => {
  assert.throws(
    () =>
      evaluateDecision({
        decisionId: "decision_6",
        match: makeMatch(),
        policy: makePolicy({ allowAutoApply: true }),
        createdAt: timestamp,
      }),
    (error: unknown) =>
      error instanceof DecisionPolicyError && error.code === "AUTO_APPLY_DISABLED",
  );
});

test("rejects an invalid match score", () => {
  assert.throws(
    () =>
      evaluateDecision({
        decisionId: "decision_8",
        match: makeMatch({ score: 1.1 }),
        policy: makePolicy(),
        createdAt: timestamp,
      }),
    (error: unknown) =>
      error instanceof DecisionPolicyError && error.code === "INVALID_MATCH",
  );
});

test("rejects invalid policy thresholds", () => {
  assert.throws(
    () =>
      evaluateDecision({
        decisionId: "decision_7",
        match: makeMatch(),
        policy: makePolicy({ minimumSaveScore: 0.95, minimumReviewScore: 0.8 }),
        createdAt: timestamp,
      }),
    (error: unknown) =>
      error instanceof DecisionPolicyError && error.code === "INVALID_POLICY",
  );
});
