export interface RunReport {
  group: string
  run: number
  report: unknown
}
export interface FlakeEntry {
  group: string
  key: string
  runs: number
  failures: number
  firstError: string
}
export interface BrokenRun {
  group: string
  run: number
}
export declare function firstLine(message: unknown): string
export declare function outcomesOf(report: unknown): { key: string; failed: boolean; error: string }[]
export declare function flakeList(
  reports: readonly RunReport[],
  expected: Readonly<Record<string, number>>
): { tests: FlakeEntry[]; broken: BrokenRun[] }
export declare function flakeMarkdown(
  system: string,
  list: { tests: readonly FlakeEntry[]; broken: readonly BrokenRun[] }
): string
export declare function runCount(value: string | undefined): number | undefined
export declare function reportFile(name: string): { group: string; run: number } | undefined
