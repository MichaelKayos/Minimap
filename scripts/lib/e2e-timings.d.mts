export declare function testsOf(report: unknown): { file: string; title: string; ms: number }[]
export declare function fileTimings(report: unknown): { file: string; ms: number; tests: number }[]
export declare function slowestTests(report: unknown, count: number): { file: string; title: string; ms: number }[]
export declare function specTimings(
  reports: readonly unknown[],
  known: Readonly<Record<string, number>>,
  present: readonly string[]
): Record<string, number>
export declare function parseTimings(json: unknown): Record<string, number>
export declare function secondsFor(
  files: readonly string[],
  timings: Readonly<Record<string, number>>
): number[] | undefined
