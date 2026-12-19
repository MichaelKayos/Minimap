/**
 * Die Datei des Kostenbuchs einer Umgebung (kosten/05) im Benutzerdatenordner,
 * `cost-book-<Schlüssel>.json`. Format, ohne die `version` des Ports:
 *
 *   { "environment": "<Pfad>", "sessions": { "<Session-ID>": SessionRead },
 *     "links": { "<Session-ID>": { "tickets": [], "features": [], "epics": [] } },
 *     "rebuiltAt": "<ISO 8601>" }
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
 */
import { createHash } from 'node:crypto'
import * as v from 'valibot'
import { sessionIdSchema } from '../../shared/brands'
import type { SessionRead } from '../../shared/claude-data/usage-session'
import { folderKey, type PathPlatform } from '../../shared/path-containment'
import { isRecord } from '../../shared/util/as-object'
import type { AppFile } from '../ports/app-data'

/** Die zuletzt bekannte Zuordnung einer Session (kosten/04 rechnet sie, das Kostenbuch merkt sie sich). */
export interface SessionLinks {
  tickets: string[]
  features: string[]
  epics: string[]
}

/** Der gelesene Inhalt der Datei. */
interface CostBookContent {
  sessions: Record<string, SessionRead>
  links: Record<string, SessionLinks>
  rebuiltAt?: string
}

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
  tokens: tokensSchema
})

const costSchema = v.object({
  totalCostUSD: count,
  byModel: counts,
  totalDuration: optionalCount,
  totalAPIDuration: optionalCount,
  hasUnknownModelCost: v.boolean()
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
  reported: v.exactOptional(
    v.object({
      linesAdded: optionalCount,
      linesRemoved: optionalCount,
      toolMs: optionalCount,
      apiMsWithoutRetries: optionalCount
    })
  ),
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

/**
 * Liest den Inhalt der Datei (`undefined`: keine Datei). `dropped`: Die Datei
 * gehört zu einer anderen Umgebung, hat keine Sessions als Objekt, oder
 * Einträge waren ungültig und fielen weg.
 */
export function readCostBookFile(
  stored: Record<string, unknown> | undefined,
  environment: string
): { content: CostBookContent; dropped: boolean } {
  const content: CostBookContent = { sessions: {}, links: {} }
  if (stored === undefined) return { content, dropped: false }
  const sessions = stored['sessions']
  if (stored['environment'] !== environment || !isRecord(sessions)) return { content, dropped: true }
  let dropped = false
  for (const [id, raw] of Object.entries(sessions)) {
    const read = sessionReadOf(raw)
    if (read && read.sessionId === id) content.sessions[id] = read
    else dropped = true
  }
  content.links = linksOf(stored['links'])
  const rebuiltAt = v.safeParse(v.pipe(v.string(), v.isoTimestamp()), stored['rebuiltAt'])
  if (rebuiltAt.success) content.rebuiltAt = rebuiltAt.output
  return { content, dropped }
}

/** Der Inhalt zum Schreiben. */
export function costBookValue(environment: string, content: CostBookContent): Record<string, unknown> {
  return { environment, ...content }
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
