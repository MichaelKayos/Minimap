// Typen für tests/unit/scripts/mutation.test.ts (tsc liest .mjs ohne allowJs nicht).
export interface MutationResult {
  hash: string
  killed?: number | undefined
  survived?: number | undefined
  failed?: string | undefined
}
export declare function ownTests(file: string, tests: readonly string[]): string[]
export declare function fingerprint(texts: readonly string[]): string
export declare function mutationQueue(input: {
  files: readonly string[]
  tests: readonly string[]
  changedAt: ReadonlyMap<string, number>
  hashOf: (one: { file: string; tests: string[] }) => string
  state: Record<string, MutationResult>
}): { file: string; tests: string[]; hash: string }[]
export declare function countMutants(report: unknown, file: string): { killed: number; survived: number }
export declare function score(result: { killed?: number; survived?: number }): number | null
export declare function nightSummary(input: {
  checked: readonly string[]
  before: Record<string, MutationResult>
  after: Record<string, MutationResult>
  left: number
}): string
