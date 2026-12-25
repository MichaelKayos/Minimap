export interface Finding {
  key: string
  label: string
  short: string
  workflow: string
  system: string
  detail: string
  message: string
  intervention?: boolean
}
export interface RunInfo {
  id: string
  attempt: string
  url: string
  workflow: string
  date: string
}
export interface OpenIssue {
  number: number
  body: string
  comments: readonly { body: string }[]
}
export type IssueAction =
  | { action: 'create'; key: string; title: string; body: string }
  | { action: 'comment'; key: string; number: number; body: string }
export interface Job {
  name: string
  conclusion: string | null
  steps?: readonly { name: string; conclusion: string | null }[]
}
export declare const LABEL: string
export declare function caseKey(file: string, title: string): string
export declare function systemOf(name: string): string
export declare function stageOf(name: string): string
export declare function findingsFromE2E(
  reports: { result?: unknown; verdict?: unknown },
  meta: { workflow: string; system: string; stage: string }
): Finding[]
export declare function findingsFromFlakes(list: unknown, workflow: string): Finding[]
export declare function findingsFromReports(
  reports: readonly { path: string; data: unknown }[],
  workflow: string
): { findings: Finding[]; covered: Set<string> }
export declare function findingsFromJobs(
  jobs: readonly Job[],
  workflow: string,
  covered: ReadonlySet<string>
): Finding[]
export declare function issueTitle(finding: Finding): string
export declare const GROUP_MIN: number
export declare function messageSignature(message: string): string
export declare function issueBody(findings: readonly Finding[], run: RunInfo): string
export declare function commentBody(findings: readonly Finding[], run: RunInfo): string
export declare function issueKey(body: string): string | undefined
export declare function planIssues(
  findings: readonly Finding[],
  open: readonly OpenIssue[],
  run: RunInfo
): IssueAction[]
export declare function jsonLines<S extends import('valibot').GenericSchema>(
  text: string,
  schema: S
): import('valibot').InferOutput<S>[]
export declare function runInfoFrom(json: unknown, id: string, requested: string | undefined): RunInfo | undefined
export declare function jobsFrom(text: string): Job[]
export declare function openIssuesFrom(text: string): { number: number; body: string }[]
export declare function commentsFrom(text: string): { body: string }[]
