export type Case = { id: string; file: string; title: string; path: string }
export type ReportKind = 'list' | 'result'
export type Verdict = {
  listed: number
  passed: number
  missing: Case[]
  notRun: Case[]
  skipped: Case[]
  failed: Case[]
  quarantined: Case[]
  outside: string[]
  contract: string[]
  invalid: ReportKind[]
  interventions: string[]
}
export type ReportTest = { status: string; projectName: string; annotations: { type: string }[] }
export type ReportSpec = { id: string; title: string; file?: string | undefined; tests: ReportTest[] }
export type ReportSuite = { title: string; file?: string | undefined; specs: ReportSpec[]; suites: ReportSuite[] }
export type Report = { suites: ReportSuite[]; errors: { message: string }[] }
export declare function compareCases(
  list: unknown,
  result: unknown,
  extra?: { contract?: readonly string[]; interventions?: readonly string[] }
): Verdict
export declare function verdictPasses(verdict: Verdict): boolean
export declare function interventionLines(verdict: Verdict): string[]
export declare function verdictLines(verdict: Verdict): string[]
export declare function repeatableFailures(verdict: Verdict | undefined): Case[] | undefined
