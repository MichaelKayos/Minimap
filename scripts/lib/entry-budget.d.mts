// Typen für tests/unit/scripts/entry-budget.test.ts (tsc liest .mjs ohne allowJs nicht).
export interface EntryBudget {
  eagerBytes: number
  tolerance: number
  forbiddenPackages: string[]
}
export declare function entryBudgetProblems(
  report: { entry: string; eagerBytes: number; eagerPackages: string[] } | undefined,
  budget: EntryBudget
): string[]
