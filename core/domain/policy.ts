export interface DecisionPolicy {
  version: string;
  minimumSaveScore: number;
  minimumReviewScore: number;
  requiredRequirementIds: readonly string[];
  allowAutoApply: boolean;
}
