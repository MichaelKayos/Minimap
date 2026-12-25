export interface PrRef {
  head: string
  number?: number | undefined
  also?: string[] | undefined
}
export interface Limits {
  slowToolMs?: number | undefined
  idleMs?: number | undefined
  since?: number | undefined
  until?: number | undefined
  wholeSession?: boolean | undefined
}
export interface SessionSummary {
  prLinked: boolean
  matchedLines: number
  humanMessages: number
  corrections: number
  assistantMessages: number
  toolCalls: number
  toolErrors: number
  rejections: number
  interruptions: number
  compactions: number
  slowTools: number
  ciChecks: number
  ciFailuresSeen: number
  start: string | null
  end: string | null
  activeMinutes: number
  idleGaps: number
  otherBranches: string[]
  failingCommands: Record<string, number>
  errorTimes: string[]
  skills: Record<string, number>
  tools: Record<string, number>
}
export interface SessionEntry {
  id: string
  file: string
  summary: SessionSummary
  subagents: { type: string; summary: SessionSummary }[]
}
export interface CommitSummary {
  commits: number
  merges: number
  mainMerges: number
  partMerges: number
  reverts: number
  fixups: number
  first: string | null
  last: string | null
}
export interface RunSummary {
  runs: number
  byConclusion: Record<string, number>
  failedByWorkflow: Record<string, number>
}

export function encodeProjectDir(path: string): string
export function parseLines(text: string): { lines: Record<string, unknown>[]; bad: number }
export function branchOfPr(branch: string, pr: PrRef): boolean
export function humanText(line: Record<string, unknown>): string | undefined
export function isCorrection(text: string): boolean
export function commandKey(command: string): string
export function summarizeSession(lines: Record<string, unknown>[], pr: PrRef, limits?: Limits): SessionSummary
export function belongsToPr(summary: SessionSummary): boolean
export function totalsOf(sessions: Omit<SessionEntry, 'file'>[]): {
  totals: Record<string, number>
  repeatedFailures: Record<string, number>
  skills: Record<string, number>
  subagentTypes: Record<string, number>
}
export function commitRange(pr: {
  base: string
  head: string
  remote?: { headRefOid?: string; mergeCommit?: { oid?: string } | null } | undefined
}): string
export function summarizeCommits(log: string, number?: number): CommitSummary
export function summarizeRuns(runs: unknown): RunSummary
export function searchFrom(dates: (string | null | undefined)[]): number | undefined
export function formatReport(report: {
  pr: { head: string; number?: number | undefined }
  sessions: SessionEntry[]
  scanned: { dirs: number; files: number; badLines: number }
  commits?: CommitSummary | undefined
  runs?: RunSummary | undefined
  reviews?: { reviews: number; reviewComments: number; comments: number } | undefined
}): string
export interface Args {
  codex?: boolean
  target: string | undefined
  also: string[]
  projects: string | undefined
  since: number | undefined
  all: boolean
  json: boolean
  gh: boolean
}
export interface ResolvedPr {
  head: string | undefined
  number: number | undefined
  createdAt: string | null
  base: string
  worktree: string | null
  also: string[]
}
export function parseArgs(argv: string[]): Args
export function findPrRecord<T extends { branch?: unknown; github?: { number?: unknown } | null }>(
  records: (T | null | undefined)[],
  target: string
): T | null | undefined
export function prRefOf(sources: { target: string; record?: unknown; remote?: unknown; also?: string[] }): ResolvedPr
export function prWorktrees(porcelain: string, pr: PrRef): string[]
export function projectDirs(
  names: string[],
  scope: { prefix: string; wanted: string[]; number?: number | undefined; all?: boolean }
): string[]
export function needlesOf(pr: PrRef): string[]
export function joinedSubagents<T extends { summary: { end: string | null } }>(
  session: { start: string | null },
  subagents: T[]
): T[]
export function subagentType(meta: unknown): string
export function reviewCounts(
  view: unknown,
  inlineIds: string
): { reviews: number; comments: number; reviewComments: number }
