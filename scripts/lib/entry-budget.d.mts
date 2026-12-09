// Typen für tests/lint/einstiegsbudget.test.ts (tsc liest .mjs ohne allowJs nicht).
export interface EntryBudget {
  entry: string
  eagerBytes: number
  tolerance: number
  forbiddenPackages: string[]
}
export declare function entryBudgetProblems(report: unknown, budget: EntryBudget): string[]
