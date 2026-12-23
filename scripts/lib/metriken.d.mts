export interface Period {
  from: string
  to: string
}
export interface Pull {
  number: number
  createdAt: string
  mergedAt: string
  firstCommitAt: string | null
  readyAt: string | null
  /** `null`: Der Verlauf ist unvollständig gelesen, die Stufen zählen nicht. */
  labels: { at: string; label: string; added: boolean }[] | null
}
export interface PullNode {
  number: number
  createdAt: string
  mergedAt: string
  commits: { nodes: { commit: { authoredDate: string } }[] }
  timelineItems: {
    pageInfo: { hasNextPage: boolean }
    nodes: { __typename: string; createdAt: string; label?: { name: string } | undefined }[]
  }
}
export interface Run {
  createdAt: string
  startedAt: string
  endedAt: string
  conclusion: string | null
}
export interface Coverage {
  at: string
  statements: number | null
  branches: number | null
}
export interface Sources {
  pulls: Pull[]
  mainRuns: Run[]
  pullRuns: Run[]
  releases: string[]
  /** `null`: ohne vollständigen Git-Verlauf nicht bestimmbar. */
  defects: string[] | null
  coverage: Coverage[]
}
export interface Spread {
  median: number
  p85: number
  count: number
}
export interface FailureRate {
  failed: number
  total: number
  rate: number
}
export interface Metrics {
  throughput: number
  cycleHours: Spread | null
  pullHours: Spread | null
  reviewHours: Spread | null
  flow: { active: number; waiting: number; share: number; count: number } | null
  buildMinutes: Spread | null
  pullBuildMinutes: Spread | null
  pullBuildFailures: FailureRate | null
  changeFailures: FailureRate | null
  recoveryHours: Spread | null
  greenShare: number | null
  deployments: number
  defects: number | null
  coverage: Coverage | null
}
export interface Report {
  schemaVersion: 1
  repo: string
  generatedAt: string
  total: Period & { metrics: Metrics }
  weeks: (Period & { metrics: Metrics })[]
  notMeasured: { metric: string; reason: string }[]
}
export declare const NOT_MEASURED: { metric: string; reason: string }[]
export declare function weeksUntil(count: number, now: Date): Period[]
export declare function spread(values: number[]): Spread | null
export declare function pullOf(node: PullNode): Pull
export declare function stageHours(pull: Pull): { active: number; waiting: number }
export declare function outages(runs: Run[]): { from: string; to: string | null }[]
export declare function metricsOf(sources: Sources, period: Period): Metrics
export declare function coverageSummary(
  files: Record<string, { s: Record<string, number>; b: Record<string, number[]> }>
): Omit<Coverage, 'at'>
export declare function createdDates(log: string): Map<string, string>
export declare function metricsMarkdown(report: Report): string
