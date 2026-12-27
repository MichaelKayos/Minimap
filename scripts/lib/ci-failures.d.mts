import type { RepeatOutcome } from './e2e-repeat.mjs'

export type CiReason = 'missing-target' | 'invalid-target' | 'gh-missing' | 'not-logged-in' | 'not-found' | 'gh-failed'
export interface Target {
  kind: 'pr' | 'run'
  id: number
}
export interface RunEntry {
  databaseId: number
  workflowName?: string
  status?: string
  conclusion?: string
  createdAt?: string
  url?: string
}
export interface JobEntry {
  name: string
  databaseId: number
  conclusion?: string
}
export interface FailedCase {
  file: string
  line: number | undefined
  title: string
  message: string
  contexts: string[]
  traces: string[]
}
export interface UnfinishedCase {
  kind: 'missing' | 'notRun' | 'skipped'
  path: string
}
export interface RepeatedSection {
  path: string
  outcome: RepeatOutcome
  contexts: string[]
  traces: string[]
}
export interface JobSection {
  job: JobEntry
  artifacts: string[]
  cases: FailedCase[]
  unfinished?: UnfinishedCase[]
  repeats?: RepeatedSection[]
}
export declare function parseJson(text: string): unknown
export declare function parseTarget(text: string | undefined): Target | { reason: CiReason }
export declare function chooseRuns(runs: unknown): RunEntry[]
export declare function isRed(conclusion: unknown): boolean
export declare function failedJobs(jobs: unknown): JobEntry[]
export declare function runView(json: unknown): (RunEntry & { jobs: JobEntry[] }) | undefined
export declare function headCommit(json: unknown): string | undefined
export declare function diagnosticsArtifact(name: string): string | undefined
export declare function artifactsFor(
  jobs: readonly JobEntry[],
  available: readonly string[]
): { downloads: { job: JobEntry; artifacts: string[] }[]; withoutArtifact: JobEntry[] }
export declare function localPath(ciPath: unknown, root: string): string | undefined
export declare function failedCases(report: unknown, root: string): FailedCase[]
export declare function unfinishedCases(verdict: unknown): UnfinishedCase[]
export declare function repeatedCases(summary: unknown, dir: string, files: readonly string[]): RepeatedSection[]
export declare function formatRun(section: { run: RunEntry; jobs: JobSection[] }): string
export declare function ghFailure(outcome: {
  code?: string | undefined
  status: number | null
  stderr: string
}): CiReason
export declare function reasonText(reason: CiReason): string
