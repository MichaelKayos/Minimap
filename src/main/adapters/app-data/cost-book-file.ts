/**
 * Die Datei des Kostenbuchs einer Umgebung (kosten/05) im Benutzerdatenordner,
 * `cost-book-<Schlüssel>.json`. Format, ohne die `version` des Ports:
 *
 * ```json
 * { "format": 3, "environment": "<Pfad>", "sessions": { "<Session-ID>": SessionRead },
 *   "links": { "<Session-ID>": { "tickets": [], "features": [], "epics": [] } },
 *   "rebuiltAt": "<ISO 8601>" }
 * ```
 *
 * `sessions` ist der Stand des Lesens aus kosten/02 (`UsageState`): je Datei die
 * Stelle des Lesens, die Summen, die gezählten `message.id`s, gemeldete Kosten,
 * Herkunft einer Abzweigung und die Kennzahlen aus kosten/12 samt den absoluten
 * Pfaden geänderter Dateien (nur lokal). `links` sind die zuletzt bekannten
 * Tickets, Features und Epics je Session. `rebuiltAt`: wann die Datei zuletzt
 * kaputt war und neu aufgebaut wurde (für den Hinweis der Ansicht, kosten/06).
 *
 * Geprüft wird je Session: Ein ungültiger Eintrag fällt weg und wird aus dem
 * Transkript neu gelesen, soweit es noch da ist; `dropped` sagt es dem Aufrufer.
 *
 * `format` ist die Form des Inhalts (nicht die `version` der App): Seit Form 2
 * stehen abweichende Stufen in den Summen (kosten/03) und die Stände von
 * `cost-state` für Abzweigungen (kosten/02); seit Form 3 zählt eine Abzweigung
 * auch kopierte user- und system-Zeilen nicht mehr (`copiesEnded`, kosten/12).
 * Einträge einer anderen Form (ohne `format`: Form 1) gelten, werden aber beim
 * nächsten Lesen aus ihrem Transkript neu gelesen; ist es gelöscht, bleibt der
 * Eintrag, wie er ist.
 */
import { createHash } from 'node:crypto'
import * as v from 'valibot'
import { sessionIdSchema } from '../../../shared/brands'
import type { FileRead, SessionRead } from '../../../shared/claude-data/usage-session'
import { folderKey, type PathPlatform } from '../../../shared/path-containment'
import { isRecord } from '../../../shared/util/as-object'
import type { AppFile } from '../../ports/app-data'
import type { CostBookContent, SessionLinks } from '../../ports/cost-profile'

/** Die Form des Inhalts, die diese Fassung schreibt. */
const COST_BOOK_FORMAT = 3

const count = v.pipe(v.number(), v.finite())
const counts = v.record(v.string(), count)
const strings = v.array(v.string())
const optionalCount = v.exactOptional(count)
const optionalString = v.exactOptional(v.string())

const tokensSchema = v.object({
  input: count,
  output: count,
  cacheWrite5m: count,
  cacheWrite1h: count,
  cacheRead: count,
  webSearch: count,
  webFetch: count,
  answers: count
})

const bucketSchema = v.object({
  model: v.string(),
  requestedModel: optionalString,
  effort: v.string(),
  day: v.string(),
  serviceTier: optionalString,
  speed: optionalString,
  inferenceGeo: optionalString,
  tokens: tokensSchema
})

const costSchema = v.object({
  totalCostUSD: count,
  byModel: counts,
  totalDuration: optionalCount,
  totalAPIDuration: optionalCount,
  hasUnknownModelCost: v.boolean()
})

const reportedMetricsSchema = v.object({
  linesAdded: optionalCount,
  linesRemoved: optionalCount,
  toolMs: optionalCount,
  apiMsWithoutRetries: optionalCount
})

const costMarkSchema = v.object({
  at: optionalString,
  cost: costSchema,
  reported: v.exactOptional(reportedMetricsSchema)
})

const metricsSchema = v.object({
  tools: counts,
  failedTools: counts,
  changedPaths: strings,
  prompts: count,
  turns: count,
  turnMs: count,
  compactions: counts,
  skills: counts,
  prs: v.array(v.object({ number: count, url: v.string(), repository: optionalString })),
  worktree: v.boolean(),
  worktreePaths: strings,
  reported: v.exactOptional(reportedMetricsSchema),
  pending: v.record(v.string(), v.object({ name: v.string(), path: optionalString })),
  current: v.exactOptional(v.object({ messageId: v.string(), toolUseIds: strings }))
})

const fileReadSchema = v.object({
  mark: v.object({
    path: v.string(),
    identity: v.string(),
    size: count,
    offset: count,
    head: v.string(),
    headBytes: count
  }),
  usage: v.object({
    buckets: v.record(v.string(), bucketSchema),
    messageIds: strings,
    firstAt: optionalString,
    lastAt: optionalString,
    cwds: strings,
    originalCwds: strings,
    cost: v.exactOptional(costSchema),
    route: v.exactOptional(v.object({ provider: v.string(), credential: v.string() })),
    forkOf: v.exactOptional(sessionIdSchema),
    answeredAt: optionalString,
    copiedUntil: optionalString,
    copiesEnded: v.exactOptional(v.boolean()),
    costMarks: v.exactOptional(v.array(costMarkSchema)),
    metrics: metricsSchema
  }),
  meta: v.exactOptional(v.object({ agentType: v.string(), worktreePath: optionalString }))
})

const sessionReadSchema = v.object({
  sessionId: sessionIdSchema,
  main: v.exactOptional(fileReadSchema),
  subagents: v.record(v.string(), fileReadSchema),
  missing: v.boolean()
})

const linksSchema = v.object({ tickets: strings, features: strings, epics: strings })

/** Der Name der Datei für eine Umgebung: ein Hash ihres Ordners, unter Windows ohne Groß und klein. */
export function costBookFile(environment: string, platform: PathPlatform): AppFile {
  const key = createHash('sha256').update(folderKey(environment, platform)).digest('hex').slice(0, 32)
  return `cost-book-${key}.json`
}

/** Dieselbe Umgebung nach der Regel des Dateinamens: unter Windows ohne Groß und klein (`folderKey`). */
function sameBookFolder(stored: string, environment: string, platform: PathPlatform): boolean {
  return folderKey(stored, platform) === folderKey(environment, platform)
}

/**
 * Liest den Inhalt der Datei (`undefined`: keine Datei). `dropped`: Die Datei
 * gehört zu einer anderen Umgebung (unter Windows ohne Groß und klein), hat keine Sessions als Objekt, oder
 * Einträge waren ungültig und fielen weg.
 */
export function readCostBookFile(
  stored: Record<string, unknown> | undefined,
  environment: string,
  platform: PathPlatform
): { content: CostBookContent; dropped: boolean } {
  const content: CostBookContent = { sessions: {}, links: {} }
  if (stored === undefined) return { content, dropped: false }
  const sessions = stored['sessions']
  const same = typeof stored['environment'] === 'string' && sameBookFolder(stored['environment'], environment, platform)
  if (!same || !isRecord(sessions)) return { content, dropped: true }
  let dropped = false
  const older = stored['format'] !== COST_BOOK_FORMAT
  for (const [id, raw] of Object.entries(sessions)) {
    const read = sessionReadOf(raw)
    if (read && read.sessionId === id) content.sessions[id] = older ? toReread(read) : read
    else dropped = true
  }
  content.links = linksOf(stored['links'])
  const rebuiltAt = v.safeParse(v.pipe(v.string(), v.isoTimestamp()), stored['rebuiltAt'])
  if (rebuiltAt.success) content.rebuiltAt = rebuiltAt.output
  return { content, dropped }
}

/** Der Inhalt zum Schreiben. */
export function costBookValue(environment: string, content: CostBookContent): Record<string, unknown> {
  return { format: COST_BOOK_FORMAT, environment, ...content }
}

/** Eine fremde Kennung lässt den Leser jede noch vorhandene Datei der Session von vorn lesen. */
function toReread(read: SessionRead): SessionRead {
  const stale = (file: FileRead): FileRead => ({ ...file, mark: { ...file.mark, identity: '' } })
  const subagents = Object.fromEntries(Object.entries(read.subagents).map(([id, file]) => [id, stale(file)]))
  return { ...read, ...(read.main ? { main: stale(read.main) } : {}), subagents }
}

function sessionReadOf(raw: unknown): SessionRead | undefined {
  const read = v.safeParse(sessionReadSchema, raw)
  return read.success ? read.output : undefined
}

/** Ungültige Zuordnungen fallen ohne Hinweis weg: Die Ansicht rechnet sie beim nächsten Lesen neu. */
function linksOf(raw: unknown): Record<string, SessionLinks> {
  const links: Record<string, SessionLinks> = {}
  if (!isRecord(raw)) return links
  for (const [id, entry] of Object.entries(raw)) {
    const read = v.safeParse(linksSchema, entry)
    if (read.success) links[id] = read.output
  }
  return links
}
