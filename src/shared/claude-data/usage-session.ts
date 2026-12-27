/**
 * Der Verbrauch je Session aus dem Stand des Lesens (kosten/02): Session und
 * Subagenten zusammen und einzeln, Beginn und Ende, gemeldete Kosten mit der
 * Regel für Abzweigungen, Laufzeit und Modellzeit, Provider. Summe der Antworten
 * und gemeldete Kosten bleiben getrennt: `cost-state` enthält auch Verdichtungen
 * und Hintergrundaufrufe und liegt darum höher; hier wird nichts ausgeglichen.
 */
import type { SessionId } from '../brands'
import { inEnvironment } from '../git/worktrees'
import type { PathPlatform } from '../path-containment'
import {
  sessionMetrics,
  type PathScope,
  type SessionMetrics,
  type SubagentMetrics,
  type TranscriptMetrics
} from './session-metrics'
import { originAtFork, type FileUsage } from './usage-file'
import type { CostState, Route } from './usage-line'
import type { SubagentMeta } from './usage-metrics'
import { mergeBuckets, UNKNOWN, type UsageBuckets } from './usage-sums'

/** Wie weit eine Datei gelesen ist. Ändert sich `identity`, oder ist die Datei kürzer als `offset`, wird sie neu gelesen. */
interface FileMark {
  path: string
  /** Gerät und Inode; eine ersetzte Datei hat andere. */
  identity: string
  size: number
  /** Bis hierher gelesen, immer bis hinter eine ganze Zeile. */
  offset: number
  /** Prüfsumme der ersten `headBytes` Bytes: Weicht sie ab, ist die Datei an Ort und Stelle neu geschrieben. */
  head: string
  headBytes: number
}

export interface FileRead {
  mark: FileMark
  usage: FileUsage
  /** Nur bei Subagenten: was `agent-<ID>.meta.json` sagt (kosten/12); fehlt, solange die Datei nicht lesbar war. */
  meta?: SubagentMeta
}

/** Was von einer Session gelesen ist, nach Session-ID: Transkripte ziehen zwischen Projektordnern um. */
export interface SessionRead {
  sessionId: SessionId
  /** Das Transkript der Session; fehlt, wenn nur Subagenten gefunden wurden. */
  main?: FileRead
  /** Die Subagenten nach ihrer ID aus `subagents/agent-<ID>.jsonl`. */
  subagents: Record<string, FileRead>
  /** Beim letzten Lesen lag das Transkript in keinem Projektordner der Umgebung. Die Summen bleiben. */
  missing: boolean
}

/** Der Stand des Lesens für eine Umgebung, nach Session-ID. */
export interface UsageState {
  sessions: Record<string, SessionRead>
}

/** Welche Sessions zur Umgebung gehören und wie Tage gezählt werden. */
export interface UsageScope {
  environment: string
  /** Die Pfade der Git-Worktrees der Umgebung. */
  worktrees: readonly string[]
  platform: PathPlatform
  /** IANA-Zeitzone für die Kalendertage, etwa `Europe/Berlin`. */
  timeZone: string
}

/**
 * Gemeldete Kosten der Session. `missing`: noch keine `cost-state` (die Session
 * läuft oder brach ab; erscheint sie später, gilt sie). Bei einer Abzweigung
 * `without-origin`, wenn der Stand des Ursprungs abgezogen ist, als sie
 * entstand (`originAtFork`), sonst `includes-origin`.
 */
export type ReportedUsage =
  | { kind: 'missing' }
  | { kind: 'own'; cost: CostState }
  | { kind: 'without-origin'; cost: CostState; origin: SessionId }
  | { kind: 'includes-origin'; cost: CostState; origin: SessionId }

/** Laufzeit in ms: gemeldet (`totalDuration`) oder, ohne `cost-state`, die Spanne der Zeitstempel. */
export interface Runtime {
  ms: number
  source: 'reported' | 'timestamps'
}

export interface SessionUsage {
  sessionId: SessionId
  /** Session und Subagenten zusammen. */
  buckets: UsageBuckets
  /** Nur das Transkript der Session. */
  own: UsageBuckets
  subagents: Record<string, UsageBuckets>
  startedAt?: string
  endedAt?: string
  reported: ReportedUsage
  runtime?: Runtime
  /** `totalAPIDuration` in ms, nur gemeldet. */
  modelTime?: number
  /** Provider und Anmeldung der Session, `UNKNOWN` ohne `api-request-route`. */
  route: Route
  forkOf?: SessionId
  transcriptMissing: boolean
  /** Die Kennzahlen von Session und Subagenten zusammen (kosten/12). */
  metrics: SessionMetrics
  /** Die Kennzahlen nur aus dem Transkript der Session. */
  ownMetrics: TranscriptMetrics
  subagentMetrics: Record<string, SubagentMetrics>
}

/**
 * Der Name des Projektordners unter `~/.claude/projects/` für einen Pfad: Jedes
 * Zeichen außer A–Z, a–z und 0–9 wird `-`. Nicht umkehrbar.
 */
export function projectFolderName(path: string): string {
  return path.replace(/[^A-Za-z0-9]/g, '-')
}

/**
 * Ein Projektordner zum Vergleich: unter Windows und macOS ohne Groß und klein, weil deren Dateisysteme
 * `C:\Work` und `c:\work` als denselben Ordner nehmen und Claude Code den Namen aus der Schreibung des Aufrufs bildet.
 */
export function projectFolderKey(name: string, platform: UsageScope['platform']): string {
  return platform === 'posix' ? name : name.toLowerCase()
}

/**
 * Gehört die Session zur Umgebung? Ja, wenn ein `cwd` ihrer Zeilen oder ein
 * `originalCwd` aus `worktree-state` in der Umgebung oder einem ihrer
 * Worktrees liegt. Ohne beides entscheidet der Projektordner, in dem sie liegt.
 */
export function belongsTo(read: SessionRead, { environment, worktrees, platform }: UsageScope): boolean {
  const files = filesOfSession(read)
  const places = files.flatMap(({ usage }) => [...usage.cwds, ...usage.originalCwds])
  if (places.length) return places.some((cwd) => inEnvironment(environment, cwd, worktrees, platform))
  const folder = read.main?.mark.path.split(/[\\/]/).at(-2)
  if (folder === undefined) return false
  const key = projectFolderKey(folder, platform)
  return [environment, ...worktrees].some((path) => projectFolderKey(projectFolderName(path), platform) === key)
}

/** Die Sessions der Umgebung. */
export function environmentUsage(state: UsageState, scope: UsageScope): SessionUsage[] {
  return Object.values(state.sessions)
    .filter((read) => belongsTo(read, scope))
    .map((read) => sessionUsage(state, read, scope))
}

/** `scope` legt fest, wozu geänderte Pfade relativ stehen (kosten/12). */
export function sessionUsage(state: UsageState, read: SessionRead, scope: PathScope): SessionUsage {
  const main = read.main?.usage
  const subagents: Record<string, UsageBuckets> = {}
  for (const [id, file] of Object.entries(read.subagents)) subagents[id] = file.usage.buckets
  const own = main?.buckets ?? {}
  const times = filesOfSession(read)
    .flatMap(({ usage }) => [usage.firstAt, usage.lastAt])
    .filter((at) => at !== undefined)
  times.sort((a, b) => Date.parse(a) - Date.parse(b))
  const startedAt = times[0]
  const endedAt = times.at(-1)
  const reported = reportedOf(state, main)
  const cost = reported.kind === 'missing' ? undefined : reported.cost
  const origin = main?.forkOf ? state.sessions[main.forkOf]?.main?.usage : undefined
  const metrics = sessionMetrics(
    { ...(main ? { main } : {}), subagents: read.subagents, ...(origin ? { origin } : {}) },
    scope
  )
  const usage: SessionUsage = {
    sessionId: read.sessionId,
    buckets: mergeBuckets(own, ...Object.values(subagents)),
    own,
    subagents,
    reported,
    route: main?.route ?? { provider: UNKNOWN, credential: UNKNOWN },
    transcriptMissing: read.missing,
    metrics: metrics.metrics,
    ownMetrics: metrics.own,
    subagentMetrics: metrics.subagents
  }
  if (startedAt !== undefined) usage.startedAt = startedAt
  if (endedAt !== undefined) usage.endedAt = endedAt
  const runtime = runtimeOf(cost, startedAt, endedAt)
  if (runtime) usage.runtime = runtime
  if (cost?.totalAPIDuration !== undefined) usage.modelTime = cost.totalAPIDuration
  if (main?.forkOf) usage.forkOf = main.forkOf
  return usage
}

/** Das Transkript der Session und die ihrer Subagenten. */
function filesOfSession(read: SessionRead): FileRead[] {
  return [...(read.main ? [read.main] : []), ...Object.values(read.subagents)]
}

function reportedOf(state: UsageState, main: FileUsage | undefined): ReportedUsage {
  const cost = main?.cost
  if (!cost) return { kind: 'missing' }
  const origin = main.forkOf
  if (!origin) return { kind: 'own', cost }
  const originCost = originAtFork(main, state.sessions[origin]?.main?.usage)?.cost
  return originCost
    ? { kind: 'without-origin', cost: subtract(cost, originCost), origin }
    : { kind: 'includes-origin', cost, origin }
}

/** Die Abzweigung ohne den Ursprung; nie unter 0. */
function subtract(cost: CostState, origin: CostState): CostState {
  const minus = (a: number, b: number | undefined) => Math.max(0, a - (b ?? 0))
  const byModel: Record<string, number> = {}
  for (const [model, value] of Object.entries(cost.byModel)) {
    const left = minus(value, origin.byModel[model])
    if (left > 0) byModel[model] = left
  }
  const result: CostState = {
    totalCostUSD: minus(cost.totalCostUSD, origin.totalCostUSD),
    byModel,
    hasUnknownModelCost: cost.hasUnknownModelCost
  }
  if (cost.totalDuration !== undefined) result.totalDuration = minus(cost.totalDuration, origin.totalDuration)
  if (cost.totalAPIDuration !== undefined)
    result.totalAPIDuration = minus(cost.totalAPIDuration, origin.totalAPIDuration)
  return result
}

function runtimeOf(cost: CostState | undefined, startedAt?: string, endedAt?: string): Runtime | undefined {
  if (cost?.totalDuration !== undefined) return { ms: cost.totalDuration, source: 'reported' }
  if (startedAt === undefined || endedAt === undefined) return undefined
  return { ms: Date.parse(endedAt) - Date.parse(startedAt), source: 'timestamps' }
}
