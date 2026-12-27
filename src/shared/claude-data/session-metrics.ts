/**
 * Die Kennzahlen je Session (kosten/12): Session und Subagenten zusammen und
 * einzeln, geänderte Dateien relativ zur Umgebung oder zum Worktree, gemeldete
 * Zeilen und Zeiten mit der Regel für Abzweigungen aus kosten/02, und die
 * Summe über mehrere Sessions, in der jede Session und jeder Pfad einmal zählt
 * (für Ticket, Feature, Epic und Ordner, kosten/04).
 */
import { entryInside, type PathPlatform } from '../path-containment'
import { originAtFork, type FileUsage } from './usage-file'
import {
  addCount,
  mergeCounts,
  type Counts,
  type FileMetrics,
  type PrLink,
  type ReportedMetrics,
  type SubagentMeta
} from './usage-metrics'
import { UNKNOWN, type UsageBucket } from './usage-sums'

/** Was aus den Zeilen eines Transkripts oder mehrerer kommt. */
export interface TranscriptMetrics {
  tools: Counts
  failedTools: Counts
  /** Geänderte Dateien relativ zur Umgebung oder zu ihrem Worktree, mit `/`, jede einmal. Nur lokal (kosten/05), nie in der Momentaufnahme (kosten/09). */
  changedFiles: string[]
  /** Geänderte Dateien außerhalb der Umgebung und ihrer Worktrees, nur als Zahl. */
  outsideFiles: number
  prompts: number
  turns: number
  turnMs: number
  compactions: Counts
  skills: Counts
  /** Aus den Tokens (`webSearch`, `webFetch` von kosten/02), nicht noch einmal gezählt. */
  webSearches: number
  webFetches: number
  prs: PrLink[]
  worktree: boolean
}

export interface SubagentMetrics extends TranscriptMetrics {
  /** `agentType` aus `agent-<ID>.meta.json`, sonst `UNKNOWN`. */
  agentType: string
}

/**
 * Zeilen und Zeiten aus `cost-state`, wie die gemeldeten Kosten in kosten/02:
 * `missing` ohne `cost-state`; bei einer Abzweigung `without-origin` mit
 * abgezogenem Ursprung, sonst `includes-origin`.
 */
type ReportedMetricsState =
  | { kind: 'missing' }
  | { kind: 'own' | 'without-origin' | 'includes-origin'; metrics: ReportedMetrics }

export interface SessionMetrics extends TranscriptMetrics {
  subagents: number
  subagentTypes: Counts
  reported: ReportedMetricsState
  /**
   * Nur bei einer Session aus der Momentaufnahme eines anderen Rechners (kosten/09): Geänderte Dateien und Pull
   * Requests kennt sie nur als Zahl; `changedFiles` und `prs` sind dann leer. Gezählt wird beides dazu.
   */
  unlisted?: { changedFiles: number; prs: number }
}

/** Die Summe über mehrere Sessions. */
export interface MetricsSum extends Omit<SessionMetrics, 'worktree' | 'reported'> {
  sessions: number
  /** Sessions, die in einem Worktree liefen. */
  worktreeSessions: number
  /** Über die Sessions mit `cost-state`; ein Feld fehlt, wenn keine es meldet. */
  reported: ReportedMetrics
  reportedSessions: number
  /** Sessions ohne `cost-state`: Ihre Zeilen und Zeiten fehlen in `reported`. */
  missingReported: number
  /** Abzweigungen, deren Werte den unbekannten Ursprung enthalten. */
  includesOrigin: number
}

/** Wo geänderte Pfade liegen dürfen. */
export interface PathScope {
  environment: string
  worktrees: readonly string[]
  platform: PathPlatform
}

/** Eine gelesene Datei mit dem, was `meta.json` über ihren Subagenten sagt. */
interface MetricsFile {
  usage: FileUsage
  meta?: SubagentMeta
}

interface MetricsInput {
  main?: FileUsage
  subagents: Record<string, MetricsFile>
  /** Bei einer Abzweigung das Transkript des Ursprungs, wenn es bekannt ist. */
  origin?: FileUsage
}

/** Die Kennzahlen einer Session: zusammen, nur ihr Transkript und je Subagent. */
export function sessionMetrics(
  { main, subagents, origin }: MetricsInput,
  scope: PathScope
): { metrics: SessionMetrics; own: TranscriptMetrics; subagents: Record<string, SubagentMetrics> } {
  const agents = Object.values(subagents)
  const all = [...(main ? [main] : []), ...agents.map((file) => file.usage)]
  const roots = [
    ...scope.worktrees,
    ...all.flatMap((usage) => usage.metrics.worktreePaths),
    ...agents.flatMap((file) => (file.meta?.worktreePath ? [file.meta.worktreePath] : []))
  ]
  const transcript = (files: FileUsage[]) => transcriptMetrics(files, { ...scope, worktrees: roots })
  const perAgent: Record<string, SubagentMetrics> = {}
  const subagentTypes: Counts = {}
  for (const [id, file] of Object.entries(subagents)) {
    const agentType = file.meta?.agentType ?? UNKNOWN
    perAgent[id] = { ...transcript([file.usage]), agentType }
    addCount(subagentTypes, agentType)
  }
  return {
    metrics: { ...transcript(all), subagents: agents.length, subagentTypes, reported: reportedOf(main, origin) },
    own: transcript(main ? [main] : []),
    subagents: perAgent
  }
}

function transcriptMetrics(files: FileUsage[], scope: PathScope): TranscriptMetrics {
  const metrics = files.map((usage) => usage.metrics)
  const buckets = files.flatMap((usage) => Object.values(usage.buckets))
  const tokens = (pick: (bucket: UsageBucket) => number) => buckets.reduce((total, one) => total + pick(one), 0)
  const { changedFiles, outsideFiles } = placePaths(
    metrics.flatMap((one) => one.changedPaths),
    scope
  )
  return {
    ...activityOf(metrics),
    changedFiles,
    outsideFiles,
    webSearches: tokens((bucket) => bucket.tokens.webSearch),
    webFetches: tokens((bucket) => bucket.tokens.webFetch),
    prs: uniquePrs(metrics.flatMap((one) => one.prs)),
    worktree: metrics.some((one) => one.worktree)
  }
}

type Activity = Pick<FileMetrics, 'tools' | 'failedTools' | 'prompts' | 'turns' | 'turnMs' | 'compactions' | 'skills'>

/** Was Transkript und Summe über Sessions gleich zusammenzählen: Werkzeuge, Prompts, Turns und ihre Zeit, Verdichtungen, Skills. */
function activityOf(items: readonly Activity[]): Activity {
  const sum = (pick: (one: Activity) => number) => items.reduce((total, one) => total + pick(one), 0)
  const merge = (pick: (one: Activity) => Counts) => mergeCounts(...items.map(pick))
  return {
    tools: merge((one) => one.tools),
    failedTools: merge((one) => one.failedTools),
    prompts: sum((one) => one.prompts),
    turns: sum((one) => one.turns),
    turnMs: sum((one) => one.turnMs),
    compactions: merge((one) => one.compactions),
    skills: merge((one) => one.skills)
  }
}

/** Die geänderten Pfade relativ zur innersten Wurzel (Umgebung oder Worktree); was außerhalb liegt, nur gezählt. */
function placePaths(paths: string[], { environment, worktrees, platform }: PathScope) {
  const inside = new Set<string>()
  const outside = new Set<string>()
  for (const path of paths) {
    let best: string | undefined
    for (const root of [environment, ...worktrees]) {
      const entry = entryInside(root, path, platform)
      if (entry && (best === undefined || entry.split('/').length < best.split('/').length)) best = entry
    }
    if (best === undefined) outside.add(path)
    else inside.add(best)
  }
  return { changedFiles: [...inside].sort(), outsideFiles: outside.size }
}

function uniquePrs(prs: PrLink[]): PrLink[] {
  const byUrl = new Map<string, PrLink>()
  for (const pr of prs) if (!byUrl.has(pr.url)) byUrl.set(pr.url, pr)
  return [...byUrl.values()]
}

const REPORTED_FIELDS = ['linesAdded', 'linesRemoved', 'toolMs', 'apiMsWithoutRetries'] as const

function reportedOf(main: FileUsage | undefined, origin: FileUsage | undefined): ReportedMetricsState {
  const reported = main?.metrics.reported
  if (!reported) return { kind: 'missing' }
  if (!main.forkOf) return { kind: 'own', metrics: reported }
  const before = originAtFork(main, origin)?.reported
  if (!before) return { kind: 'includes-origin', metrics: reported }
  const metrics: ReportedMetrics = {}
  // Wie bei den Kosten in kosten/02: der Ursprung abgezogen, nie unter 0.
  for (const field of REPORTED_FIELDS) {
    const value = reported[field]
    if (value !== undefined) metrics[field] = Math.max(0, value - (before[field] ?? 0))
  }
  return { kind: 'without-origin', metrics }
}

/**
 * Die Summe über Sessions: jede Session einmal (nach `sessionId`), jede
 * geänderte Datei einmal (nach ihrem Pfad relativ zur Umgebung), jeder Pull
 * Request einmal. Dateien außerhalb sind nur als Zahl bekannt und werden
 * addiert, auch wenn zwei Sessions dieselbe ändern.
 */
export function sumMetrics(sessions: readonly { sessionId: string; metrics: SessionMetrics }[]): MetricsSum {
  const unique = [...new Map(sessions.map((session) => [session.sessionId, session.metrics])).values()]
  const sum = (pick: (one: SessionMetrics) => number) => unique.reduce((total, one) => total + pick(one), 0)
  const merge = (pick: (one: SessionMetrics) => Counts) => mergeCounts(...unique.map(pick))
  const withValues = unique.flatMap((one) => (one.reported.kind === 'missing' ? [] : [one.reported.metrics]))
  const unlisted = unique.flatMap((one) => (one.unlisted ? [one.unlisted] : []))
  const reported: ReportedMetrics = {}
  for (const field of REPORTED_FIELDS) {
    const values = withValues.flatMap((metrics) => (metrics[field] === undefined ? [] : [metrics[field]]))
    if (values.length) reported[field] = values.reduce((total, value) => total + value, 0)
  }
  return {
    sessions: unique.length,
    ...activityOf(unique),
    changedFiles: [...new Set(unique.flatMap((one) => one.changedFiles))].sort(),
    outsideFiles: sum((one) => one.outsideFiles),
    webSearches: sum((one) => one.webSearches),
    webFetches: sum((one) => one.webFetches),
    prs: uniquePrs(unique.flatMap((one) => one.prs)),
    subagents: sum((one) => one.subagents),
    subagentTypes: merge((one) => one.subagentTypes),
    worktreeSessions: unique.filter((one) => one.worktree).length,
    reported,
    reportedSessions: withValues.length,
    missingReported: unique.length - withValues.length,
    includesOrigin: unique.filter((one) => one.reported.kind === 'includes-origin').length,
    ...(unlisted.length
      ? {
          unlisted: {
            changedFiles: unlisted.reduce((total, one) => total + one.changedFiles, 0),
            prs: unlisted.reduce((total, one) => total + one.prs, 0)
          }
        }
      : {})
  }
}
