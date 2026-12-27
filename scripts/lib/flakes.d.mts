export interface RunReport {
  group: string
  run: number
  report: unknown
}
export interface Outcome {
  key: string
  file: string
  title: string
  project: string
  failed: boolean
  error: string
}
export interface FlakeEntry {
  group: string
  key: string
  file: string
  title: string
  project: string
  runs: number
  failures: number
  firstError: string
}
export interface BrokenRun {
  group: string
  run: number
}
export declare function firstLine(message: unknown): string
export declare function specsOf(report: unknown): { file: string; title: string; spec: unknown }[]
export declare function outcomesOf(report: unknown): Outcome[]
export declare function alwaysFails(entry: Pick<FlakeEntry, 'runs' | 'failures'>): boolean
export declare function splitFailures(tests: readonly FlakeEntry[]): { failing: FlakeEntry[]; flaky: FlakeEntry[] }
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
